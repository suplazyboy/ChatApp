# ChatApp - 完整聊天应用

一个基于 Node.js + React + Electron 的全栈聊天应用，支持私聊、群聊、多媒体消息和大文件传输。

## 功能特性

- **用户认证**: 注册、登录、JWT Token 认证
- **私聊**: 一对一实时聊天
- **群聊**: 创建群组、邀请成员、群管理
- **消息类型**: 文字、图片、语音、视频、文件
- **文件传输**: 支持最大 500MB，分片上传、断点续传
- **多端支持**: Web 端 + 桌面端 (Windows/Mac/Linux)
- **实时通信**: WebSocket 双向通信

## 技术栈

### 后端
- Node.js + Express + TypeScript
- WebSocket (ws)
- MySQL
- JWT 认证
- Sharp (图片处理)

### Web 前端
- React 18 + TypeScript
- Vite
- Zustand (状态管理)
- TailwindCSS
- React Router

### 桌面应用
- Electron 28
- electron-vite
- electron-builder

## 项目结构

```
ChatApp/
├── packages/
│   ├── server/        # 后端服务
│   ├── web/           # React Web 前端
│   ├── desktop/       # Electron 桌面应用
│   └── shared/        # 共享代码 (类型定义)
├── database/
│   └── migrations/    # 数据库迁移脚本
├── package.json
└── pnpm-workspace.yaml
```

## 快速开始

### 环境要求

- Node.js >= 18
- pnpm >= 8
- MySQL >= 8.0

### 安装依赖

```bash
pnpm install
```

### 配置数据库

1. 创建 MySQL 数据库:
```sql
CREATE DATABASE chatapp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

2. 运行数据库迁移:
```bash
# 按顺序执行 database/migrations/ 下的所有 SQL 文件
mysql -u root -p chatapp < database/migrations/001_create_users.sql
mysql -u root -p chatapp < database/migrations/002_create_groups.sql
# ... 以此类推
```

3. 配置环境变量:
```bash
cd packages/server
cp .env.example .env
# 编辑 .env 文件，填入数据库配置
```

### 启动开发服务器

```bash
# 启动后端
pnpm dev:server

# 启动 Web 前端 (新终端)
pnpm dev:web

# 启动桌面应用 (新终端)
pnpm dev:desktop
```

### 访问应用

- Web: http://localhost:5173
- API: http://localhost:3000/api
- WebSocket: ws://localhost:3000/ws

## API 文档

### 认证 API

| 方法 | 端点 | 描述 |
|------|------|------|
| POST | `/api/auth/register` | 用户注册 |
| POST | `/api/auth/login` | 用户登录 |
| POST | `/api/auth/refresh` | 刷新 Token |
| POST | `/api/auth/logout` | 用户登出 |
| GET | `/api/auth/me` | 获取当前用户 |

### 会话 API

| 方法 | 端点 | 描述 |
|------|------|------|
| GET | `/api/conversations` | 获取会话列表 |
| POST | `/api/conversations` | 创建私聊会话 |
| GET | `/api/conversations/:id/messages` | 获取消息历史 |

### 群组 API

| 方法 | 端点 | 描述 |
|------|------|------|
| POST | `/api/groups` | 创建群组 |
| GET | `/api/groups/:id` | 获取群组信息 |
| POST | `/api/groups/:id/members` | 添加成员 |
| POST | `/api/groups/join/:inviteCode` | 通过邀请码加入 |

### 文件 API

| 方法 | 端点 | 描述 |
|------|------|------|
| POST | `/api/files/init` | 初始化文件上传 |
| POST | `/api/files/:id/chunk` | 上传文件分片 |
| POST | `/api/files/:id/complete` | 完成文件上传 |

## WebSocket 消息

### 发送消息
```json
{
  "type": "message:send",
  "requestId": "uuid",
  "payload": {
    "conversationId": 1,
    "type": "text",
    "content": "Hello!"
  }
}
```

### 接收消息
```json
{
  "type": "message:new",
  "payload": {
    "id": 100,
    "conversationId": 1,
    "sender": { "id": 2, "username": "user2" },
    "type": "text",
    "content": "Hello!",
    "createdAt": "2024-01-28T10:00:00Z"
  }
}
```

## 部署

### 后端部署 (Linux)

1. 构建:
```bash
cd packages/server
pnpm build
```

2. 使用 PM2 运行:
```bash
pm2 start dist/index.js --name chatapp-server
```

### Web 前端部署

```bash
cd packages/web
pnpm build
# 将 dist/ 目录部署到 Nginx 或其他静态服务器
```

### 桌面应用打包

```bash
cd packages/desktop
pnpm build
pnpm package:win   # Windows
pnpm package:mac   # macOS
pnpm package:linux # Linux
```

## 许可证

MIT
