#!/usr/bin/env bash
# make dev —— 一条命令启动 PostgreSQL + Go API + Vite。
# Ctrl+C 会同时停止前后端；数据库默认保留，下次启动更快（make db-down 可停止）。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

BACKEND_PID=""
FRONTEND_PID=""
SHUTTING_DOWN=0

log() { printf '\033[36m[dev]\033[0m %s\n' "$*"; }
warn() { printf '\033[33m[dev]\033[0m %s\n' "$*"; }
die() { printf '\033[31m[dev]\033[0m %s\n' "$*" >&2; exit 1; }

cleanup() {
  [[ "$SHUTTING_DOWN" == 1 ]] && return
  SHUTTING_DOWN=1
  trap - INT TERM EXIT
  log "正在停止前后端进程…"
  for pid in "$BACKEND_PID" "$FRONTEND_PID"; do
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
    fi
  done
  [[ -n "$BACKEND_PID" ]] && wait "$BACKEND_PID" 2>/dev/null || true
  [[ -n "$FRONTEND_PID" ]] && wait "$FRONTEND_PID" 2>/dev/null || true
  log "数据库仍在运行，需要停止请执行：make db-down"
}

trap 'cleanup; exit 130' INT TERM
trap cleanup EXIT

command -v docker >/dev/null 2>&1 || die "没有找到 docker，请先安装 Docker Desktop。"
docker info >/dev/null 2>&1 || die "Docker 没有运行，请先启动 Docker Desktop 再执行 make dev。"

if [[ ! -f .env ]]; then
  cp .env.example .env
  log "已根据 .env.example 生成 .env"
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

POSTGRES_PORT="${POSTGRES_PORT:-5443}"
API_PORT="${API_PORT:-}"
if [[ -z "$API_PORT" && -n "${ADDR:-}" ]]; then
  API_PORT="${ADDR##*:}"
fi
API_PORT="${API_PORT:-8130}"
WEB_PORT=5193

port_busy() {
  lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1
}

if port_busy "$API_PORT"; then
  die "端口 $API_PORT 已被占用，先停止占用的进程（可能是上一次的 make dev）。"
fi
if port_busy "$WEB_PORT"; then
  die "端口 $WEB_PORT 已被占用，先停止占用的进程（可能是上一次的 make dev）。"
fi

log "启动 PostgreSQL（宿主机端口 ${POSTGRES_PORT}）…"
docker compose up -d db >/dev/null

log "等待数据库健康检查…"
status=""
for _ in $(seq 1 60); do
  status="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}starting{{end}}' closetEllie-db 2>/dev/null || true)"
  [[ "$status" == "healthy" ]] && break
  sleep 1
done
[[ "$status" == "healthy" ]] || die "PostgreSQL 启动超时，请查看：make db-logs"

if [[ ! -d frontend/node_modules ]]; then
  log "首次运行，安装前端依赖（npm install）…"
  (cd frontend && npm install --no-audit --no-fund)
fi

log "编译 Go API…"
log "启动 Go API  → http://localhost:${API_PORT}"
(cd backend && go build -o closetEllie-dev-api . && exec ./closetEllie-dev-api) &
BACKEND_PID=$!

log "启动 Vite    → http://localhost:${WEB_PORT}"
(cd frontend && exec ./node_modules/.bin/vite --port "$WEB_PORT") &
FRONTEND_PID=$!

log "全部启动完成：打开 http://localhost:${WEB_PORT} （Ctrl+C 停止）"
log "API 健康检查：http://localhost:${API_PORT}/api/healthz"

while kill -0 "$BACKEND_PID" 2>/dev/null && kill -0 "$FRONTEND_PID" 2>/dev/null; do
  sleep 1
done

if [[ "$SHUTTING_DOWN" == 0 ]]; then
  warn "其中一个服务已退出，正在停止其余服务。"
  cleanup
  exit 1
fi
