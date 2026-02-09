#!/usr/bin/env bash
# Copy this file to config.sh and fill in your values.
# config.sh is gitignored.

# S3 bucket name for debug reports (will be created if it doesn't exist)
export BUCKET_NAME="debug-reports-YOUR_ACCOUNT_ID"

# AWS region
export AWS_REGION="us-east-1"

# Allowed CORS origin (your app's domain)
export ALLOWED_ORIGIN="https://your-app.cloudfront.net"
