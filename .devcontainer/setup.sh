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
  libsoup-3.0-dev \
  libjavascriptcoregtk-4.1-dev \
  patchelf \
  libxdo-dev

echo "==> Installing Tauri CLI..."
cargo install tauri-cli --version '^2.0.0' --locked || true

echo "==> Done. You can build with: cargo tauri build"
