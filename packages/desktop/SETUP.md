# Electron 桌面应用设置说明

桌面应用复用 Web 端的 React 代码。有两种方式设置:

## 方式一: 复制 Web 代码 (推荐用于开发)

将 `packages/web/src` 下的以下文件复制到 `packages/desktop/src/renderer/src`:

```
src/
├── types/           # 复制整个目录
├── store/           # 复制整个目录
├── services/        # 复制整个目录
├── hooks/           # 复制整个目录
├── pages/           # 复制整个目录
└── components/      # 复制整个目录
```

复制后修改 `services/api.ts` 中的 baseURL:

```typescript
const api = axios.create({
  baseURL: 'http://localhost:3000/api',  // 使用完整URL
  // ...
});
```

## 方式二: 使用符号链接

```bash
cd packages/desktop/src/renderer/src
ln -s ../../../../web/src/types types
ln -s ../../../../web/src/store store
ln -s ../../../../web/src/services services
ln -s ../../../../web/src/hooks hooks
ln -s ../../../../web/src/pages pages
ln -s ../../../../web/src/components components
```

## 方式三: 共享包 (推荐用于生产)

将共享代码移动到 `packages/shared` 包中，然后在 Web 和 Desktop 中引用:

```json
// packages/web/package.json 和 packages/desktop/package.json
{
  "dependencies": {
    "@chatapp/shared": "workspace:*"
  }
}
```

## 注意事项

1. Electron 使用 HashRouter 而不是 BrowserRouter
2. API 请求需要使用完整的 URL (包含 host)
3. WebSocket 连接 URL 也需要是完整地址
