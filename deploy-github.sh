#!/usr/bin/env bash
# 一键将本目录（Day09-黑客松现场互动页）同步推送到 GitHub Pages 线上仓库
set -euo pipefail
cd "$(dirname "$0")"

REPO_URL="https://github.com/CrazyGoudanli/jlcg-day09-hackathon.git"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

rsync -a --exclude='.DS_Store' --exclude='.git' ./ "$TMP_DIR/"
cd "$TMP_DIR"
git init -q -b main
git add -A
git commit -q -m "Deploy Day 09 Hackathon dual-end portal ($(date '+%Y-%m-%d %H:%M:%S'))"
git remote add origin "$REPO_URL"
git push -f origin main
echo "✅ 已推送至 GitHub Pages: https://crazygoudanli.github.io/jlcg-day09-hackathon/"
