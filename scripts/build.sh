#!/usr/bin/env bash
set -euo pipefail

# Build main blog
if [[ "${CF_PAGES:-}" == "1" ]]; then
  if [[ "${CF_PAGES_BRANCH:-}" == "main" ]]; then
    MAIN_BASE_URL="https://progress-website.pages.dev/"
    GALLERY_BASE_URL="https://progress-website.pages.dev/gallery/"
  elif [[ -n "${CF_PAGES_URL:-}" ]]; then
    MAIN_BASE_URL="${CF_PAGES_URL%/}/"
    GALLERY_BASE_URL="${CF_PAGES_URL%/}/gallery/"
  else
    MAIN_BASE_URL=""
    GALLERY_BASE_URL=""
  fi
else
  MAIN_BASE_URL=""
  GALLERY_BASE_URL=""
fi

if [[ -n "$MAIN_BASE_URL" ]]; then
  hugo --minify -b "$MAIN_BASE_URL"
else
  hugo --minify
fi

# Ensure standalone Dart Sass is first in PATH (Cloudflare Pages v2 has an incompatible preinstalled sass)
if [[ "${CF_PAGES:-}" == "1" ]] || ! command -v sass >/dev/null 2>&1; then
  DART_SASS_VERSION="1.108.2"
  DART_SASS_ARCHIVE="/tmp/dart-sass-${DART_SASS_VERSION}.tar.gz"
  mkdir -p "${HOME}/.local"
  curl -fsSL "https://github.com/sass/dart-sass/releases/download/${DART_SASS_VERSION}/dart-sass-${DART_SASS_VERSION}-linux-x64.tar.gz" -o "$DART_SASS_ARCHIVE"
  rm -rf "${HOME}/.local/dart-sass"
  tar -xzf "$DART_SASS_ARCHIVE" -C "${HOME}/.local"
  rm -f "$DART_SASS_ARCHIVE"
  chmod -R a+rX "${HOME}/.local/dart-sass"
  export PATH="${HOME}/.local/dart-sass:$PATH"
fi
echo "Using sass: $(command -v sass) ($(sass --version))"

# Build gallery sub-site into public/gallery
if [[ -n "$GALLERY_BASE_URL" ]]; then
  (cd gallery && hugo --minify -d ../public/gallery -b "$GALLERY_BASE_URL")
else
  (cd gallery && hugo --minify -d ../public/gallery)
fi
