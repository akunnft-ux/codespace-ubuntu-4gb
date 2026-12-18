#!/usr/bin/env bash
set -e

echo "==> Installing Tauri system dependencies..."
sudo apt-get update
sudo apt-get install -y \
  build-essential \
  pkg-config \
  libssl-dev \
  curl \
  wget \
  file \
  libgtk-3-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev \
  libwebkit2gtk-4.1-dev \
  patchelf \
  libjavascriptcoregtk-4.1-dev \
  libsoup-3.0-dev

echo "==> Installing Tauri CLI (may take a few minutes)..."
if ! command -v cargo-tauri >/dev/null 2>&1; then
  cargo install tauri-cli --version '^2.0.0' --locked || echo "Tauri CLI install failed, retry manually: cargo install tauri-cli --version '^2.0.0' --locked"
fi

echo "==> Done. Build with: cargo tauri build"
