#!/usr/bin/env bash
#
# deploy.sh — Deploy the debug report presign Lambda + S3 bucket + API Gateway.
#
# Prerequisites:
#   - AWS CLI v2 configured with Lambda, S3, API Gateway, IAM permissions
#   - Node.js 18+ and npm
#
# Usage:
#   ./deploy.sh --setup          # Create all AWS resources from scratch
#   ./deploy.sh                  # Update Lambda code only
#
# Configuration:
#   Copy config.example.sh to config.sh and fill in your values, or
#   set these environment variables:
#     BUCKET_NAME      — S3 bucket for debug reports
#     AWS_REGION       — AWS region (default: us-east-1)
#     ALLOWED_ORIGIN   — CORS origin (default: *)
#

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# Load config.sh if it exists
if [ -f "$SCRIPT_DIR/config.sh" ]; then
  source "$SCRIPT_DIR/config.sh"
fi

# --- Configuration ---
REGION="${AWS_REGION:-us-east-1}"
FUNCTION_NAME="debug-report-presign"
ROLE_NAME="debug-report-presign-role"
API_NAME="debug-report-api"
ALLOWED_ORIGIN="${ALLOWED_ORIGIN:-*}"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

log()  { echo -e "${GREEN}[debug-report]${NC} $*"; }
warn() { echo -e "${YELLOW}[warn]${NC} $*"; }
err()  { echo -e "${RED}[error]${NC} $*" >&2; }

# --- Parse args ---
MODE="update"
for arg in "$@"; do
  case "$arg" in
    --setup) MODE="setup" ;;
  esac
done

# --- Build ---
build_lambda() {
  log "Installing dependencies..."
  cd "$SCRIPT_DIR/presign-lambda"
  npm install

  log "Compiling TypeScript..."
  npx tsc

  log "Re-installing production-only deps for packaging..."
  rm -rf node_modules
  npm install --omit=dev

  log "Packaging Lambda..."
  cd dist
  cp -r ../node_modules .
  zip -rq ../presign-lambda.zip .
  cd "$SCRIPT_DIR/presign-lambda"

  local size
  size=$(du -sh presign-lambda.zip | cut -f1)
  log "Package ready: presign-lambda.zip ($size)"
}

# --- Setup: create all resources ---
setup() {
  local account_id
  account_id=$(aws sts get-caller-identity --query Account --output text)
  log "Account: $account_id, Region: $REGION"

  # Derive bucket name if not set
  if [ -z "${BUCKET_NAME:-}" ]; then
    BUCKET_NAME="debug-reports-$account_id"
    warn "BUCKET_NAME not set, using: $BUCKET_NAME"
  fi

  # 1. S3 bucket
  log "Creating S3 bucket: $BUCKET_NAME"
  if aws s3api head-bucket --bucket "$BUCKET_NAME" --region "$REGION" 2>/dev/null; then
    log "Bucket already exists"
  else
    if [ "$REGION" = "us-east-1" ]; then
      aws s3api create-bucket --bucket "$BUCKET_NAME" --region "$REGION"
    else
      aws s3api create-bucket --bucket "$BUCKET_NAME" --region "$REGION" \
        --create-bucket-configuration "LocationConstraint=$REGION"
    fi
    log "Bucket created"
  fi

  # Block public access
  aws s3api put-public-access-block --bucket "$BUCKET_NAME" \
    --public-access-block-configuration \
    "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"

  # CORS for PUT from browser
  log "Setting CORS policy..."
  aws s3api put-bucket-cors --bucket "$BUCKET_NAME" --cors-configuration "{
    \"CORSRules\": [{
      \"AllowedOrigins\": [\"$ALLOWED_ORIGIN\"],
      \"AllowedMethods\": [\"PUT\"],
      \"AllowedHeaders\": [\"Content-Type\"],
      \"MaxAgeSeconds\": 3600
    }]
  }"

  # 30-day lifecycle policy
  log "Setting 30-day lifecycle policy..."
  aws s3api put-bucket-lifecycle-configuration --bucket "$BUCKET_NAME" \
    --lifecycle-configuration '{
      "Rules": [{
        "ID": "ExpireDebugReports",
        "Status": "Enabled",
        "Filter": { "Prefix": "reports/" },
        "Expiration": { "Days": 30 }
      }]
    }'

  # 2. IAM role
  log "Creating IAM role: $ROLE_NAME"
  if aws iam get-role --role-name "$ROLE_NAME" &>/dev/null; then
    log "Role already exists"
  else
    aws iam create-role \
      --role-name "$ROLE_NAME" \
      --assume-role-policy-document '{
        "Version": "2012-10-17",
        "Statement": [{
          "Effect": "Allow",
          "Principal": { "Service": "lambda.amazonaws.com" },
          "Action": "sts:AssumeRole"
        }]
      }' \
      --output text --query 'Role.Arn'

    aws iam attach-role-policy --role-name "$ROLE_NAME" \
      --policy-arn "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"

    # S3 PutObject access
    aws iam put-role-policy --role-name "$ROLE_NAME" \
      --policy-name "S3DebugReportPut" \
      --policy-document "{
        \"Version\": \"2012-10-17\",
        \"Statement\": [{
          \"Effect\": \"Allow\",
          \"Action\": [\"s3:PutObject\"],
          \"Resource\": \"arn:aws:s3:::$BUCKET_NAME/reports/*\"
        }]
      }"

    log "Role created with Lambda + S3 PutObject permissions"
    # Wait for role propagation
    sleep 10
  fi

  local role_arn
  role_arn=$(aws iam get-role --role-name "$ROLE_NAME" --query 'Role.Arn' --output text)

  # 3. Lambda function
  log "Creating Lambda function: $FUNCTION_NAME"
  local env_vars
  env_vars=$(cat <<EOF
{
  "Variables": {
    "BUCKET_NAME": "$BUCKET_NAME",
    "ALLOWED_ORIGIN": "$ALLOWED_ORIGIN"
  }
}
EOF
  )

  if aws lambda get-function --function-name "$FUNCTION_NAME" --region "$REGION" &>/dev/null; then
    log "Function already exists, updating code..."
    aws lambda update-function-code \
      --function-name "$FUNCTION_NAME" \
      --zip-file "fileb://$SCRIPT_DIR/presign-lambda/presign-lambda.zip" \
      --region "$REGION" \
      --output text --query 'FunctionArn'
  else
    aws lambda create-function \
      --function-name "$FUNCTION_NAME" \
      --runtime "nodejs20.x" \
      --handler "handler.handler" \
      --role "$role_arn" \
      --zip-file "fileb://$SCRIPT_DIR/presign-lambda/presign-lambda.zip" \
      --timeout 15 \
      --memory-size 256 \
      --environment "$env_vars" \
      --region "$REGION" \
      --output text --query 'FunctionArn'
    log "Lambda created"
  fi

  # Update env vars
  aws lambda update-function-configuration \
    --function-name "$FUNCTION_NAME" \
    --environment "$env_vars" \
    --region "$REGION" \
    --output text --query 'FunctionArn' >/dev/null
  log "Environment variables updated"

  # 4. API Gateway
  log "Creating API Gateway: $API_NAME"
  local api_id
  api_id=$(aws apigateway get-rest-apis --region "$REGION" --query \
    "items[?name=='$API_NAME'].id" --output text 2>/dev/null || true)

  if [ -n "$api_id" ] && [ "$api_id" != "None" ]; then
    log "API already exists: $api_id"
  else
    api_id=$(aws apigateway create-rest-api \
      --name "$API_NAME" \
      --description "Debug report presigned URL API" \
      --endpoint-configuration '{"types":["REGIONAL"]}' \
      --region "$REGION" \
      --query 'id' --output text)
    log "API created: $api_id"
  fi

  local root_id
  root_id=$(aws apigateway get-resources --rest-api-id "$api_id" --region "$REGION" \
    --query 'items[?path==`/`].id' --output text)

  # /debug-report-url resource
  local resource_id
  resource_id=$(aws apigateway get-resources --rest-api-id "$api_id" --region "$REGION" \
    --query "items[?path=='/debug-report-url'].id" --output text 2>/dev/null || true)

  if [ -z "$resource_id" ] || [ "$resource_id" = "None" ]; then
    resource_id=$(aws apigateway create-resource \
      --rest-api-id "$api_id" \
      --parent-id "$root_id" \
      --path-part "debug-report-url" \
      --region "$REGION" \
      --query 'id' --output text)
    log "Created /debug-report-url resource"
  fi

  local lambda_arn
  lambda_arn=$(aws lambda get-function --function-name "$FUNCTION_NAME" --region "$REGION" \
    --query 'Configuration.FunctionArn' --output text)
  local lambda_uri="arn:aws:apigateway:$REGION:lambda:path/2015-03-31/functions/$lambda_arn/invocations"

  # Add POST method + integration
  add_method() {
    local res_id="$1" method="$2"
    aws apigateway put-method \
      --rest-api-id "$api_id" \
      --resource-id "$res_id" \
      --http-method "$method" \
      --authorization-type "NONE" \
      --region "$REGION" 2>/dev/null || true

    aws apigateway put-integration \
      --rest-api-id "$api_id" \
      --resource-id "$res_id" \
      --http-method "$method" \
      --type "AWS_PROXY" \
      --integration-http-method "POST" \
      --uri "$lambda_uri" \
      --region "$REGION" 2>/dev/null || true
  }

  add_method "$resource_id" "POST"
  add_method "$resource_id" "OPTIONS"
  log "Methods configured"

  # Deploy API
  aws apigateway create-deployment \
    --rest-api-id "$api_id" \
    --stage-name "prod" \
    --region "$REGION" \
    --output text --query 'id' >/dev/null
  log "API deployed to prod stage"

  # Grant API Gateway permission to invoke Lambda
  aws lambda add-permission \
    --function-name "$FUNCTION_NAME" \
    --statement-id "apigateway-invoke-$(date +%s)" \
    --action "lambda:InvokeFunction" \
    --principal "apigateway.amazonaws.com" \
    --source-arn "arn:aws:execute-api:$REGION:$account_id:$api_id/*" \
    --region "$REGION" 2>/dev/null || true

  local endpoint="https://$api_id.execute-api.$REGION.amazonaws.com/prod"
  echo ""
  log "Setup complete!"
  log "Endpoint: ${CYAN}$endpoint${NC}"
  log "S3 Bucket: ${CYAN}$BUCKET_NAME${NC}"
  echo ""
  log "Test with:"
  log "  curl -X POST $endpoint/debug-report-url \\"
  log "    -H 'Content-Type: application/json' \\"
  log "    -d '{\"projectName\":\"test\",\"platform\":\"desktop\",\"reportId\":\"abc123\"}'"
  echo ""
  log "To use in your app:"
  log "  proxyUrl: '$endpoint/debug-report-url'"
  echo ""
  log "To view reports:"
  log "  aws s3 ls s3://$BUCKET_NAME/reports/ --recursive"
}

# --- Update: just redeploy code ---
update_code() {
  log "Updating Lambda code..."
  aws lambda update-function-code \
    --function-name "$FUNCTION_NAME" \
    --zip-file "fileb://$SCRIPT_DIR/presign-lambda/presign-lambda.zip" \
    --region "$REGION" \
    --output text --query 'FunctionArn'
  log "Lambda code updated"
}

# --- Main ---
main() {
  echo ""
  echo -e "${CYAN}Debug Report Presign — Deploy${NC}"
  echo ""

  # Check prerequisites
  for cmd in aws npm node zip; do
    if ! command -v "$cmd" &>/dev/null; then
      err "$cmd is required but not found. Please install it."
      exit 1
    fi
  done

  build_lambda

  case "$MODE" in
    setup)  setup ;;
    update) update_code ;;
  esac

  echo ""
}

main "$@"
