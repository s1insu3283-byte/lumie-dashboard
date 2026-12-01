#!/bin/bash
PROJECT_DIR="/Users/insooshin/.gemini/antigravity/scratch/clothing-cost-dashboard"
cd "$PROJECT_DIR" || exit 1

# Node.js 및 npm 경로 설정 (macOS 호환성 확보)
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.nvm/versions/node/$(ls "$HOME/.nvm/versions/node" 2>/dev/null | tail -n 1)/bin:$PATH"

# 5173 포트가 구동 중인지 확인 후, 꺼져있으면 백그라운드로 실행
if ! lsof -i :5173 > /dev/null 2>&1; then
  nohup npm run dev > "$PROJECT_DIR/server.log" 2>&1 &
  # 서버 뜰 때까지 최대 4초 대기
  for i in {1..8}; do
    if lsof -i :5173 > /dev/null 2>&1; then
      break
    fi
    sleep 0.5
  done
fi

# 브라우저에서 대시보드 오픈
open "http://localhost:5173/"
