# 衣橱小象 · ClosetEllie

宝宝的线上衣橱：把每件小衣服录进来，按天气、温度和场合，每天早上推荐一套刚刚好的穿搭。

> 一个 Go + PostgreSQL + React + TypeScript 的全栈小项目，Docker 里所有自有容器统一使用 `closetEllie-` 前缀。

---

## 功能

**家庭与账号**
- 邮箱 + 密码注册 / 登录，HttpOnly Session Cookie
- 邮箱找回密码：一次性 30 分钟链接，重置后旧会话失效
- 一个家庭共享一个衣橱：邀请码加入、成员角色（拥有者 / 编辑者 / 只读）
- 所有家庭成员都能查看大宝和二宝的衣物；当前宝宝只是查看上下文
- 操作日志：谁录入、谁修改、谁删除，家庭协作可追溯
- 平台管理员可以配置找回密码邮件的 SMTP 发送邮箱
- 每件衣物必须归属一个宝宝，不再有共用衣物

**宝宝档案**
- 多个宝宝独立建档：名字、生日、性别、头像、身高、体重、备注
- 自动计算月龄 / 岁数，每件衣物必须归属一个宝宝

**衣橱管理**
- 录入 / 编辑 / 删除衣服：分类、颜色、品牌、尺码、季节、材质、保暖等级、状态、备注
- 支持 jpg / png / webp / gif 图片上传；没有照片时按分类和颜色生成柔和占位图
- 状态区分「在衣橱 / 待洗 / 已退役」，最爱单品可一键标记
- 搜索名称、品牌、颜色、备注；按分类、季节、状态、最爱筛选
- 记录每件衣服最近一次上身时间

**每日穿搭推荐**
- 根据日期、天气、温度和场合生成推荐；支持浏览器定位后自动获取当前天气，定位失败时可以手动覆盖
- 评分考虑：季节匹配、保暖度与体感温度的差值、是否最爱、最近是否穿过
- 自动补齐上装 / 下装 / 外套 / 鞋袜 / 配饰，暖天有机会选一件式连衣裙或连体衣
- 「换一套」会避开当前单品重新搭配；「就穿这套」写入穿搭日记
- 给出保暖度、穿搭提示（温差、下雨、睡觉、聚会试穿等）

**穿搭记录**
- 按日期分组查看历史穿搭，显示单品缩略图、天气、温度、场合与来源
- 近 7 天 / 近 30 天 / 全部筛选，可删除记录（不影响衣服本身）

**首页速览**
- 衣橱总数、待洗、近 30 天穿搭、最爱单品统计
- 分类占比、待洗提醒、最近穿过的搭配

首次启动会通过数据库迁移插入一位演示宝宝和 18 件衣服，方便直接体验；第一个注册的用户会自动成为这个默认家庭的拥有者，之后可以通过邀请码把家人加进来。

---

## 技术栈

| 层 | 选型 |
| --- | --- |
| 后端 | Go 1.23、chi v5、pgx v5、标准库 `net/http` |
| 数据库 | PostgreSQL 16（迁移在 API 启动时自动执行） |
| 前端 | React 18、TypeScript 5、Vite 6、React Router 6 |
| 样式 | Tailwind CSS v4（无组件库，手写设计系统） |
| 编排 | Docker Compose、Makefile、`scripts/dev.sh` |

---

## 端口约定

端口刻意避开 anvil 仓库默认的 `5432 / 8090 / 5173`：

| 服务 | 本地开发 | Docker 完整栈 |
| --- | --- | --- |
| PostgreSQL | `localhost:5443` | `localhost:5443` → 容器 `5432` |
| Go API | `localhost:8130` | `localhost:8130` |
| Vite 前端 | `localhost:5193` | — |
| Nginx 前端 | — | `localhost:8131` |

全部端口都可以在 `.env` 里覆盖（`POSTGRES_PORT / API_PORT / WEB_PORT`）。

---

## 快速开始

### 环境要求

- Go 1.23+
- Node.js 20+（推荐 22）
- Docker Desktop（数据库跑在容器里）
- GNU Make

### 一条命令启动

```bash
make dev
```

它会：

1. 检查 Docker 是否运行，缺失时按 `.env.example` 生成 `.env`
2. 启动 PostgreSQL 容器 `closetEllie-db` 并等待健康检查
3. 首次运行时安装前端依赖
4. 启动 Go API（自动建表 + 演示数据）
5. 启动 Vite

打开 **http://localhost:5193** 即可。

首次打开会看到登录 / 注册页：没有邀请码时，第一个注册用户会自动认领默认家庭并成为拥有者。设置 `PLATFORM_ADMIN_EMAIL` 后，使用该邮箱注册或重启 API，即可进入「平台设置」配置 SMTP。之后在「家庭」页生成邀请码，家人注册时填写邀请码即可加入同一个衣橱。

`Ctrl+C` 会同时停止前后端，数据库默认保留；要停止数据库执行 `make db-down`。

### 完整 Docker 栈

```bash
make docker-up     # 构建并启动 db + backend + frontend
open http://localhost:8131
make docker-logs   # 看日志
make docker-down   # 停止
```

---

## 常用命令

```bash
make dev          # 数据库 + 后端 + 前端
make db-up        # 只启动 PostgreSQL
make db-down      # 停止 PostgreSQL
make db-logs      # 数据库日志
make db-reset     # 清空数据库卷并重建（会删数据）
make db-psql      # 进入 psql
make backend      # 只启动 Go API（:8130）
make frontend     # 只启动 Vite（:5193）
make build        # 构建前端 + 编译后端二进制
make typecheck    # 前端 tsc 检查
make test         # 后端 go test
make fmt          # gofmt
make docker-up    # 完整 Docker 栈
make docker-down
make docker-logs
make docker-ps
```

---

## 项目结构

```text
ClosetEllie/
├── backend/
│   ├── main.go                     # 启动、迁移、优雅退出
│   ├── internal/
│   │   ├── api/                    # 路由、handlers、auth、family、上传、校验、CORS
│   │   ├── config/                 # 环境变量与 .env 读取
│   │   ├── db/                     # pgx 连接 + 内嵌 SQL 迁移
│   │   ├── models/                 # API / 存储模型
│   │   ├── recommend/              # 每日穿搭打分与推荐
│   │   └── store/                  # PostgreSQL 查询
│   └── Dockerfile                  # 静态二进制 → Alpine，进程名 closetEllie-api
├── frontend/
│   ├── src/
│   │   ├── pages/                  # 今日穿搭 / 衣橱 / 穿搭记录 / 宝宝档案 / 家庭 / 登录
│   │   ├── components/             # 布局、卡片、表单、Modal、图标
│   │   ├── AppContext.tsx          # 当前宝宝、全局提示
│   │   ├── api.ts                  # fetch 封装
│   │   ├── types.ts / utils.ts
│   │   └── index.css               # Tailwind v4 主题与动效
│   ├── Dockerfile                  # Vite 构建 → Nginx
│   └── nginx.conf                  # SPA fallback + /api、/uploads 反向代理
├── docker/postgres/Dockerfile      # 让镜像名也带项目前缀
├── scripts/dev.sh                  # make dev 的编排脚本
├── docker-compose.yml
├── Makefile
└── .env.example
```

---

## API

Base URL：`http://localhost:8130`（Vite / Nginx 都会代理 `/api` 与 `/uploads`）。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/auth/register` | 注册；不带邀请码时创建 / 认领家庭 |
| POST | `/api/auth/login` | 登录 |
| POST | `/api/auth/password/forgot` | 发送找回密码邮件（邮箱不存在时也返回通用成功提示） |
| POST | `/api/auth/password/reset` | 使用一次性 token 设置新密码 |
| POST | `/api/auth/logout` | 退出登录 |
| GET | `/api/auth/session` | 当前会话（未登录返回 `{ user: null, family: null }`） |
| GET | `/api/auth/me` | 当前用户与家庭（需登录） |
| GET / PUT | `/api/admin/settings` | 平台管理员读取 / 保存 SMTP 邮件设置 |
| GET | `/api/family` | 家庭信息与成员列表 |
| GET | `/api/family/logs?limit=&offset=` | 家庭操作日志 |
| POST | `/api/family/invites` | 生成邀请码（拥有者） |
| PATCH / DELETE | `/api/family/members/{userId}` | 修改角色 / 移除成员（拥有者） |
| GET | `/api/healthz` | 存活检查 |
| GET | `/api/readyz` | 数据库就绪检查 |
| GET | `/api/meta` | 分类 / 季节 / 状态 / 场合 / 天气字典 |
| GET | `/api/babies` | 宝宝列表（含衣服数量） |
| POST | `/api/babies` | 新增宝宝 |
| GET / PUT / DELETE | `/api/babies/{id}` | 单个宝宝 |
| GET | `/api/garments?baby_id=&category=&season=&status=&q=&favorite=1` | 衣服列表 |
| POST | `/api/garments` | 新增衣服 |
| GET / PUT / DELETE | `/api/garments/{id}` | 单件衣服 |
| GET | `/api/weather/current?latitude=&longitude=&location=` | 获取当前位置天气（Open-Meteo，服务端 10 分钟缓存） |
| GET | `/api/weather/search?q=` | 搜索城市并手动选择天气地点 |
| GET | `/api/yuanbao/account` | 获取当前用户元宝余额 |
| GET | `/api/yuanbao/ledger` | 获取当前用户最近元宝流水 |
| GET | `/api/wardrobe/capacity` | 获取当前用户衣橱容量与占用格数 |
| POST | `/api/wardrobe/capacity/expand` | 使用元宝扩展衣橱容量 |
| GET | `/api/suggest?baby_id=&date=&occasion=&weather=&temperature=&exclude=&refresh=` | 生成一套推荐（不落库） |
| GET | `/api/outfits?baby_id=&from=&to=&limit=` | 穿搭记录（含单品） |
| POST | `/api/outfits` | 保存一套穿搭 |
| GET / DELETE | `/api/outfits/{id}` | 单条记录 |
| GET | `/api/stats?baby_id=` | 衣橱与穿搭统计 |
| POST | `/api/uploads` | multipart 图片上传，字段名 `file` |

请求 / 响应均为 JSON，字段名使用 camelCase。除健康检查、`/api/meta`、注册 / 登录 / 会话、找回密码接口外，所有接口都需要登录。平台设置 API 还要求用户的 `isPlatformAdmin` 权限；通过 `PLATFORM_ADMIN_EMAIL` 引导首个管理员。
`POST /api/garments`、`POST /api/outfits`、`GET /api/suggest` 都要求 `babyId` / `baby_id`，且衣物必须和穿搭属于同一个宝宝。
`POST /api/outfits` 需要 `itemIds: string[]`。

### 推荐是怎么打的

```text
基础分 50
+ 季节匹配（当季 +34 / 四季 +18 / 反季 -14）
- 保暖度与目标温度的差值 × 30
+ 最爱 +14
+ 从未穿过 +12
- 最近 3 天穿过 -60 / 7 天 -40 / 14 天 -18
+ 随机扰动（让「换一套」有变化）
```

目标保暖度由温度决定（≥30° → 1 级，≤3° → 5 级），再按场合决定槽位：
睡觉只要睡衣，外出要上装 + 下装（或一件式）+ 外套 / 鞋袜 / 配饰。

---

## 数据库

迁移文件在 `backend/internal/db/migrations/`，通过 `//go:embed` 打进二进制，API 启动时按文件名顺序执行并在 `schema_migrations` 表记录版本。

| 表 | 说明 |
| --- | --- |
| `users` | 账号（邮箱、密码哈希、昵称、头像） |
| `families` | 家庭（数据隔离边界） |
| `family_members` | 家庭成员与角色（owner / editor / viewer） |
| `family_invites` | 邀请码（角色、有效期、使用次数） |
| `sessions` | 登录会话（只存 token 哈希） |
| `password_reset_tokens` | 一次性密码找回 token |
| `platform_settings` | 平台 SMTP 邮件设置 |
| `operation_logs` | 家庭操作日志 |
| `babies` | 宝宝档案，归属家庭；删除为归档 |
| `garments` | 衣服，`baby_id` 必填，必须归属一个宝宝 |
| `outfits` | 一套穿搭（宝宝、日期、场合、天气、温度、来源、记录人） |
| `outfit_items` | 穿搭 ↔ 衣服多对多，带展示顺序 |

新增迁移时直接添加 `0005_xxx.sql` 即可，不要修改已经执行过的文件。

---

## 环境变量

参考 `.env.example`：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `POSTGRES_PORT` | `5443` | 数据库宿主机端口 |
| `ADDR` | `:8130` | API 监听地址 |
| `DATABASE_URL` | `postgres://closetellie:closetellie@localhost:5443/closetellie?sslmode=disable` | 数据库连接串 |
| `UPLOAD_DIR` | `./data/uploads` | 图片存储目录（Docker 内为 `/data/uploads`） |
| `MAX_UPLOAD_MB` | `8` | 单张图片大小上限 |
| `ALLOWED_ORIGINS` | `http://localhost:5193,http://127.0.0.1:5193` | CORS 白名单，逗号分隔 |
| `VITE_PROXY_TARGET` | `http://127.0.0.1:8130` | Vite 代理目标 |
| `API_PORT` / `WEB_PORT` | `8130` / `8131` | Docker 完整栈的宿主机端口 |
| `COOKIE_SECURE` | `0` | 生产 HTTPS 设为 `1` |
| `SESSION_TTL_HOURS` | `720` | 登录会话有效期（小时） |
| `WECHAT_APP_ID` | 空 | 微信小程序 AppID，配置后启用微信登录 |
| `WECHAT_APP_SECRET` | 空 | 微信小程序 AppSecret |
| `PLATFORM_ADMIN_EMAIL` | 空 | 启动时提升该邮箱为平台管理员 |
| `PUBLIC_APP_URL` | `http://localhost:5193` | 找回密码邮件中的前端链接地址 |

---

## Docker 命名约定

| 资源 | 名称 |
| --- | --- |
| 容器 | `closetEllie-db` / `closetEllie-backend` / `closetEllie-frontend` |
| 卷 | `closetEllie-pgdata` / `closetEllie-uploads` |
| 网络 | `closetEllie-net` |
| 后端进程 | `closetEllie-api`（编译出的二进制名） |
| 镜像 | `closetellie-postgres:16-alpine` / `closetellie-backend:latest` / `closetellie-frontend:latest` |

> Docker 镜像仓库名只允许小写，因此镜像使用 `closetellie-`；容器、卷、网络保持 `closetEllie-` 驼峰前缀。

---

## License

个人项目，欢迎拿去改成自家宝宝的衣橱。
