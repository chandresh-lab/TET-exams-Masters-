#!/usr/bin/env bash
# ==============================================================================
# TET MASTER - Android APK & AAB Build Automation Script
# Generates self-contained offline+online Android APK & Play Store AAB
# ==============================================================================

set -e

echo "🚀 Step 1: Building production web PWA assets..."
npm run build

echo "📲 Step 2: Building standalone offline WebView bundle for Android APK..."
node scripts/build-apk-bundle.mjs

echo "📦 Step 3: Compiling & signing Android APK & AAB release packages..."
python3 scripts/generate_android_packages.py

DIST_DIR="./dist"
if [ ! -d "$DIST_DIR" ]; then
  echo "Error: dist directory not found!"
  exit 1
fi

mkdir -p "$DIST_DIR/downloads"
cp -r public/downloads/* "$DIST_DIR/downloads/"

echo "✅ Production web + PWA build compiled to /dist."
echo "📦 Self-contained Android APK release generated: /dist/downloads/tet-master-release.apk"
echo "📦 Play Store AAB bundle generated: /dist/downloads/tet-master-release.aab"
