# 服务器部署指南

本指南帮助你在 Linux 服务器上部署 ChatApp，通过服务器 IP 直接访问。

## 一、服务器环境准备

### 1.1 安装 Node.js 18+

```bash
# 使用 NodeSource 安装 Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# 验证安装
node -v  # 应显示 v18.x.x
npm -v
```

### 1.2 安装 pnpm

```bash
npm install -g pnpm

# 验证安装
pnpm -v
```

### 1.3 安装 MySQL 8

```bash
sudo apt update
sudo apt install mysql-server -y

# 启动 MySQL
sudo systemctl start mysql
sudo systemctl enable mysql

# 安全配置
sudo mysql_secure_installation
```

### 1.4 安装 PM2 (进程管理)

```bash
npm install -g pm2
```

### 1.5 安装 Nginx (反向代理)

```bash
sudo apt install nginx -y
sudo systemctl start nginx
sudo systemctl enable nginx
```

## 二、上传代码到服务器

### 方式一：使用 Git

```bash
# 在服务器上
cd /home
sudo mkdir -p /home/chatapp
cd /home/chatapp

# 如果你有 Git 仓库
git clone <your-repo-url> .

# 或者直接在服务器上创建项目
```

### 方式二：使用 SCP/SFTP 上传

```bash
# 在本地 Windows 执行，上传整个项目
scp -r F:\ChatApp\* user@your-server-ip:/home/chatapp/
```

## 三、配置数据库

### 3.1 创建数据库和用户

```bash
# 登录 MySQL
sudo mysql -u root -p

# 在 MySQL 中执行
CREATE DATABASE chatapp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'chatapp'@'localhost' IDENTIFIED BY 'your_secure_password';
GRANT ALL PRIVILEGES ON chatapp.* TO 'chatapp'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

### 3.2 运行数据库迁移

```bash
cd /home/chatapp

# 按顺序执行迁移脚本
mysql -u chatapp -p chatapp < database/migrations/001_create_users.sql
mysql -u chatapp -p chatapp < database/migrations/002_create_groups.sql
mysql -u chatapp -p chatapp < database/migrations/003_create_group_members.sql
mysql -u chatapp -p chatapp < database/migrations/004_create_conversations.sql
mysql -u chatapp -p chatapp < database/migrations/005_create_files.sql
mysql -u chatapp -p chatapp < database/migrations/006_create_file_chunks.sql
mysql -u chatapp -p chatapp < database/migrations/007_create_messages.sql
mysql -u chatapp -p chatapp < database/migrations/008_create_message_read_status.sql
```

## 四、配置后端

### 4.1 创建环境配置文件

```bash
cd /home/chatapp/packages/server
cp .env.example .env
nano .env
```

编辑 `.env` 文件：

```env
# Server Configuration
PORT=3000
NODE_ENV=production

# Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_USER=chatapp
DB_PASSWORD=your_secure_password
DB_NAME=chatapp

# JWT Configuration (请更换为随机字符串)
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production-1234567890
JWT_REFRESH_SECRET=your-super-secret-refresh-key-change-this-in-production-0987654321
JWT_EXPIRES_IN=1h
JWT_REFRESH_EXPIRES_IN=7d

# File Upload Configuration
MAX_FILE_SIZE=524288000
CHUNK_SIZE=5242880
UPLOAD_DIR=./uploads

# CORS - 填入你的服务器IP或域名
CORS_ORIGIN=http://YOUR_SERVER_IP
```

**重要**: 将 `YOUR_SERVER_IP` 替换为你的实际服务器 IP 地址。

### 4.2 安装依赖并构建

```bash
cd /home/chatapp

# 安装所有依赖
pnpm install

# 构建后端
cd packages/server
pnpm build

# 创建上传目录
mkdir -p uploads/chunks uploads/images/thumbnails uploads/videos/thumbnails uploads/audio uploads/files
```

## 五、配置前端

### 5.1 修改 API 地址

编辑 `packages/web/src/services/api.ts`：

```bash
nano /home/chatapp/packages/web/src/services/api.ts
```

修改 baseURL：

```typescript
const api = axios.create({
  baseURL: '/api',  // 保持不变，Nginx 会代理
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});
```

### 5.2 构建前端

```bash
cd /home/chatapp/packages/web
pnpm build
```

构建完成后，静态文件在 `packages/web/dist` 目录。

## 六、配置 Nginx

### 6.1 创建 Nginx 配置

```bash
sudo nano /etc/nginx/sites-available/chatapp
```

填入以下内容（将 `YOUR_SERVER_IP` 替换为你的服务器 IP）：

```nginx
server {
    listen 80;
    server_name YOUR_SERVER_IP;

    # 前端静态文件
    root /home/chatapp/packages/web/dist;
    index index.html;

    # 上传文件大小限制 (500MB)
    client_max_body_size 512M;

    # 前端路由
    location / {
        try_files $uri $uri/ /index.html;
    }

    # API 代理
    location /api {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # WebSocket 代理
    location /ws {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 86400;
    }

    # 文件上传代理
    location /uploads {
        alias /home/chatapp/packages/server/uploads;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
}
```

### 6.2 启用配置

```bash
# 创建软链接
sudo ln -s /etc/nginx/sites-available/chatapp /etc/nginx/sites-enabled/

# 删除默认配置（可选）
sudo rm /etc/nginx/sites-enabled/default

# 测试配置
sudo nginx -t

# 重载 Nginx
sudo systemctl reload nginx
```

## 七、启动后端服务

### 7.1 使用 PM2 启动

```bash
cd /home/chatapp/packages/server

# 启动服务
pm2 start dist/index.js --name chatapp-server

# 保存 PM2 配置（开机自启）
pm2 save
pm2 startup
# 按照提示执行生成的命令
```

### 7.2 常用 PM2 命令

```bash
pm2 status              # 查看状态
pm2 logs chatapp-server # 查看日志
pm2 restart chatapp-server # 重启
pm2 stop chatapp-server    # 停止
```

## 八、配置防火墙

```bash
# 开放 80 端口 (HTTP)
sudo ufw allow 80/tcp

# 开放 443 端口 (HTTPS，如果需要)
sudo ufw allow 443/tcp

# 如果直接访问后端（不推荐），开放 3000 端口
# sudo ufw allow 3000/tcp

# 启用防火墙
sudo ufw enable
sudo ufw status
```

## 九、访问应用

在浏览器中访问：

```
http://YOUR_SERVER_IP
```

## 十、故障排查

### 10.1 检查服务状态

```bash
# 检查 Nginx
sudo systemctl status nginx

# 检查 MySQL
sudo systemctl status mysql

# 检查 PM2 应用
pm2 status
pm2 logs chatapp-server --lines 50
```

### 10.2 常见问题

**问题：无法连接数据库**
```bash
# 检查 MySQL 是否运行
sudo systemctl status mysql

# 测试数据库连接
mysql -u chatapp -p -e "SELECT 1"
```

**问题：WebSocket 连接失败**
```bash
# 检查 Nginx 配置中的 WebSocket 代理
# 确保包含 Upgrade 和 Connection 头
```

**问题：文件上传失败**
```bash
# 检查上传目录权限
sudo chown -R $USER:$USER /home/chatapp/packages/server/uploads
chmod -R 755 /home/chatapp/packages/server/uploads

# 检查 Nginx client_max_body_size 配置
```

**问题：CORS 错误**
```bash
# 检查 .env 中的 CORS_ORIGIN 配置
# 确保与访问的 URL 匹配
```

## 十一、可选：配置 HTTPS

使用 Let's Encrypt 免费证书：

```bash
# 安装 Certbot
sudo apt install certbot python3-certbot-nginx -y

# 申请证书（需要域名，不能用 IP）
sudo certbot --nginx -d your-domain.com

# 自动续期
sudo certbot renew --dry-run
```

## 十二、更新部署

当代码更新后：

```bash
cd /home/chatapp

# 拉取最新代码
git pull

# 安装依赖
pnpm install

# 重新构建
cd packages/server && pnpm build
cd ../web && pnpm build

# 重启后端
pm2 restart chatapp-server
```
