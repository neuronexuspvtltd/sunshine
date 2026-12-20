#!/usr/bin/env bash
# Helper script to configure the production domain and recipient email before Hostinger upload.
# Usage: ./configure-site.sh example.com info@example.com
set -euo pipefail

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 <domain-without-https> <recipient-email>"
  exit 1
fi

DOMAIN="$1"
EMAIL="$2"

find . -maxdepth 2 \( -name "*.html" -o -name "sitemap.xml" -o -name "robots.txt" -o -name ".htaccess" \) -print0 | \
  xargs -0 sed -i '' "s|YOUR-DOMAIN\.COM|${DOMAIN}|g"

sed -i '' "s|CONFIGURE_BUSINESS_EMAIL@YOUR-DOMAIN\.COM|${EMAIL}|g" includes/config.php
sed -i '' "s|YOUR-DOMAIN\.COM|${DOMAIN}|g" includes/config.php

echo "Configured domain=${DOMAIN} and recipient=${EMAIL}."
