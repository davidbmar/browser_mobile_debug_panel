#!/usr/bin/env bash
#
# deploy.sh — Build and deploy the demo app to S3 + CloudFront.
#
# Prerequisites:
#   - AWS CLI v2 configured
#   - Node.js 18+ and npm
#
# Usage:
#   ./deploy.sh --setup          # Create S3 bucket + CloudFront distribution
#   ./deploy.sh                  # Build and deploy
#
# Environment variables:
#   DEMO_PROXY_URL   — Debug report Lambda endpoint URL
#   DEMO_BUCKET      — S3 bucket name (default: debug-report-demo-{account_id})
#

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REGION="${AWS_REGION:-us-east-1}"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

log()  { echo -e "${GREEN}[demo]${NC} $*"; }
warn() { echo -e "${YELLOW}[warn]${NC} $*"; }
err()  { echo -e "${RED}[error]${NC} $*" >&2; }

MODE="deploy"
for arg in "$@"; do
  case "$arg" in
    --setup) MODE="setup" ;;
  esac
done

build() {
  log "Installing dependencies..."
  cd "$SCRIPT_DIR"
  npm install

  log "Building demo app..."
  DEMO_PROXY_URL="${DEMO_PROXY_URL:-}" npx vite build

  log "Build complete: dist/"
}

setup() {
  local account_id
  account_id=$(aws sts get-caller-identity --query Account --output text)

  local bucket="${DEMO_BUCKET:-debug-report-demo-$account_id}"
  log "Account: $account_id, Bucket: $bucket"

  # Create S3 bucket
  if aws s3api head-bucket --bucket "$bucket" --region "$REGION" 2>/dev/null; then
    log "Bucket already exists"
  else
    if [ "$REGION" = "us-east-1" ]; then
      aws s3api create-bucket --bucket "$bucket" --region "$REGION"
    else
      aws s3api create-bucket --bucket "$bucket" --region "$REGION" \
        --create-bucket-configuration "LocationConstraint=$REGION"
    fi
    log "Bucket created"
  fi

  # Block public access
  aws s3api put-public-access-block --bucket "$bucket" \
    --public-access-block-configuration \
    "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"

  # Create CloudFront OAC
  local oac_name="demo-debug-report-oac"
  local oac_id
  oac_id=$(aws cloudfront list-origin-access-controls --query \
    "OriginAccessControlList.Items[?Name=='$oac_name'].Id" --output text 2>/dev/null || true)

  if [ -z "$oac_id" ] || [ "$oac_id" = "None" ]; then
    oac_id=$(aws cloudfront create-origin-access-control \
      --origin-access-control-config "{
        \"Name\": \"$oac_name\",
        \"SigningProtocol\": \"sigv4\",
        \"SigningBehavior\": \"always\",
        \"OriginAccessControlOriginType\": \"s3\"
      }" --query 'OriginAccessControl.Id' --output text)
    log "OAC created: $oac_id"
  else
    log "OAC already exists: $oac_id"
  fi

  # Create CloudFront distribution
  local dist_id
  dist_id=$(aws cloudfront list-distributions --query \
    "DistributionList.Items[?Origins.Items[0].DomainName=='$bucket.s3.amazonaws.com'].Id" \
    --output text 2>/dev/null || true)

  if [ -z "$dist_id" ] || [ "$dist_id" = "None" ]; then
    dist_id=$(aws cloudfront create-distribution \
      --distribution-config "{
        \"CallerReference\": \"demo-$(date +%s)\",
        \"Origins\": {
          \"Quantity\": 1,
          \"Items\": [{
            \"Id\": \"S3-$bucket\",
            \"DomainName\": \"$bucket.s3.amazonaws.com\",
            \"OriginAccessControlId\": \"$oac_id\",
            \"S3OriginConfig\": { \"OriginAccessIdentity\": \"\" }
          }]
        },
        \"DefaultCacheBehavior\": {
          \"TargetOriginId\": \"S3-$bucket\",
          \"ViewerProtocolPolicy\": \"redirect-to-https\",
          \"AllowedMethods\": { \"Quantity\": 2, \"Items\": [\"GET\", \"HEAD\"] },
          \"CachePolicyId\": \"658327ea-f89d-4fab-a63d-7e88639e58f6\",
          \"Compress\": true
        },
        \"DefaultRootObject\": \"index.html\",
        \"Enabled\": true,
        \"Comment\": \"Debug Report Demo\",
        \"CustomErrorResponses\": {
          \"Quantity\": 1,
          \"Items\": [{
            \"ErrorCode\": 403,
            \"ResponsePagePath\": \"/index.html\",
            \"ResponseCode\": \"200\",
            \"ErrorCachingMinTTL\": 60
          }]
        }
      }" --query 'Distribution.Id' --output text)
    log "CloudFront distribution created: $dist_id"

    # Add bucket policy for CloudFront
    aws s3api put-bucket-policy --bucket "$bucket" --policy "{
      \"Version\": \"2012-10-17\",
      \"Statement\": [{
        \"Sid\": \"AllowCloudFrontServicePrincipal\",
        \"Effect\": \"Allow\",
        \"Principal\": { \"Service\": \"cloudfront.amazonaws.com\" },
        \"Action\": \"s3:GetObject\",
        \"Resource\": \"arn:aws:s3:::$bucket/*\",
        \"Condition\": {
          \"StringEquals\": { \"AWS:SourceArn\": \"arn:aws:cloudfront::$account_id:distribution/$dist_id\" }
        }
      }]
    }"
    log "Bucket policy added"
  else
    log "CloudFront distribution already exists: $dist_id"
  fi

  local domain
  domain=$(aws cloudfront get-distribution --id "$dist_id" \
    --query 'Distribution.DomainName' --output text)

  echo ""
  log "Setup complete!"
  log "CloudFront: ${CYAN}https://$domain${NC}"
  log "Deploy with: ${CYAN}DEMO_BUCKET=$bucket ./deploy.sh${NC}"
}

deploy() {
  local account_id
  account_id=$(aws sts get-caller-identity --query Account --output text)
  local bucket="${DEMO_BUCKET:-debug-report-demo-$account_id}"

  log "Syncing to s3://$bucket/ ..."
  aws s3 sync "$SCRIPT_DIR/dist/" "s3://$bucket/" \
    --delete \
    --cache-control "public, max-age=60, must-revalidate"

  # Set long cache for hashed assets
  aws s3 sync "$SCRIPT_DIR/dist/assets/" "s3://$bucket/assets/" \
    --cache-control "public, max-age=31536000, immutable" 2>/dev/null || true

  # Invalidate CloudFront
  local dist_id
  dist_id=$(aws cloudfront list-distributions --query \
    "DistributionList.Items[?Origins.Items[0].DomainName=='$bucket.s3.amazonaws.com'].Id" \
    --output text 2>/dev/null || true)

  if [ -n "$dist_id" ] && [ "$dist_id" != "None" ]; then
    aws cloudfront create-invalidation --distribution-id "$dist_id" \
      --paths "/*" --output text --query 'Invalidation.Id' >/dev/null
    log "CloudFront cache invalidated"
  fi

  log "Deploy complete!"
}

main() {
  echo ""
  echo -e "${CYAN}Debug Report Demo — Deploy${NC}"
  echo ""

  build

  case "$MODE" in
    setup) setup ;;
    deploy) deploy ;;
  esac

  echo ""
}

main "$@"
