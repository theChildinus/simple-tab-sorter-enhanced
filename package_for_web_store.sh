#!/bin/sh
# Build a local source archive. Load the extracted src/ directory in Chrome.
set -eu
cd "$(dirname "$0")"
version=$(node -p 'require("./src/manifest.json").version')
archive="simple-tab-sorter-enhanced-v$version.zip"
zip -q -r "$archive" src README.md README.en.md LICENSE tests package_for_web_store.sh -x '*/.DS_Store' '*.bak'
printf '%s\n' "$archive"
