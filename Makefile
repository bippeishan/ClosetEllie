SHELL := /bin/bash

.PHONY: help dev db-up db-down db-logs db-reset db-psql backend frontend build typecheck fmt test docker-up docker-down docker-logs docker-ps

help:
	@echo "ClosetEllie 常用命令："
	@echo "  make dev          启动数据库 + 后端 + 前端 (Ctrl+C 一起停止)"
	@echo "  make db-up        只启动 PostgreSQL (docker compose, localhost:5443)"
	@echo "  make db-down      停止 PostgreSQL"
	@echo "  make db-logs      查看数据库日志"
	@echo "  make db-reset     清空数据库卷并重建（会删除数据）"
	@echo "  make db-psql      进入数据库 psql"
	@echo "  make backend      只启动 Go API (localhost:8130)"
	@echo "  make frontend     只启动 Vite (localhost:5193)"
	@echo "  make build        构建前端 + 编译后端"
	@echo "  make typecheck    前端 TypeScript 检查"
	@echo "  make test         后端 go test"
	@echo "  make fmt          gofmt 格式化后端"
	@echo "  make docker-up    构建并运行完整 Docker 栈 (db + api + web)"
	@echo "  make docker-down  停止完整 Docker 栈"
	@echo "  make docker-logs  查看完整栈日志"
	@echo "  make docker-ps    查看完整栈容器"

# Ctrl+C 是停止 dev 的正常方式，把 130 视为成功，避免 make 打印 Error 130。
dev:
	@bash scripts/dev.sh; status=$$?; if [ $$status -eq 130 ]; then exit 0; else exit $$status; fi

db-up:
	docker compose up -d db

db-down:
	docker compose stop db

db-logs:
	docker compose logs -f db

db-reset:
	docker compose --profile app down -v
	docker compose up -d db

db-psql:
	docker compose exec db psql -U closetellie -d closetellie

backend:
	cd backend && go run .

frontend:
	cd frontend && npm run dev

build:
	cd frontend && npm run build
	cd backend && go build -o closetEllie-api .

typecheck:
	cd frontend && npm run typecheck

test:
	cd backend && go test ./...

fmt:
	cd backend && gofmt -w .

docker-up:
	docker compose --profile app up -d --build

docker-down:
	docker compose --profile app down

docker-logs:
	docker compose --profile app logs -f

docker-ps:
	docker compose --profile app ps
