# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目架构

这是一个**双应用架构**的安全培训系统，包含两个独立的前端应用：

- **admin-side** - 管理后台，用于管理员管理公司、员工、视频、考试等内容
- **user-side** - 用户端，用于普通员工学习课程和参加考试

两个应用技术栈一致：React 19 + Ant Design + Vite + React Router 7

## 常用命令

所有命令需要在对应的应用目录下执行：

```bash
# 管理后台
cd admin-side

# 用户端
cd user-side

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 代码检查
npm run lint

# 预览构建结果
npm run preview
```

## 核心架构模式

### 请求层架构

项目使用自定义的 Request 类（[utils/request.js](admin-side/src/utils/request.js)）封装 fetch API：

- 支持请求/响应拦截器
- 15秒超时
- 自动处理数组参数（`key[]=value1&key[]=value2`）
- GET/HEAD 请求自动拒绝 body
- 支持路径参数替换（`{param}`）

### 认证机制

使用 **OAuth2 授权码模式** + JWT Token 认证：

- **授权流程**：[services/auth.js](admin-side/src/services/auth.js)
  - 企业标识（client_id）作为组织唯一标识
  - State 参数验证防止 CSRF 攻击
  - 授权码换取 access_token
- **Token 管理**：[services/api.js](admin-side/src/services/api.js)
  - 自动添加 `Authorization: Bearer {token}` 请求头
  - **自动 Token 刷新**：检测 Token 过期时自动调用 `/auth/token` 刷新
  - **请求队列**：防止并发刷新导致的多个请求
  - **401 处理**：Token 刷新失败时自动跳转登录页
- API base URL：`http://10.1.2.237:17890/api/v1`

关键代码位置：
- [services/api.js:19-136](admin-side/src/services/api.js#L19-L136) - Token 刷新逻辑和请求队列
- [services/api.js:207-377](admin-side/src/services/api.js#L207-L377) - 401 错误处理

### 路由架构

使用路由保护组件控制访问：

- **ProtectedRoute** - 需要登录才能访问
- **PublicRoute** - 已登录用户访问时重定向
- **Layout 嵌套** - AdminLayout/MainLayout 包裹子路由

**注意**：user-side 使用非 BrowserRouter 的根路由结构（使用 `<div>`），实际路由在 MainLayout 内部

示例：[App.jsx](admin-side/src/App.jsx#L16-L54)

## 代码规范

- 每个页面有对应的 `.jsx` 和 `.less` 文件
- 使用 Less 预处理器处理样式
- 组件放置在 `components/` 目录
- 页面放置在 `pages/` 目录
- API 调用统一使用 `services/api.js` 导出的 `api` 实例

### 常用模式

#### 防重复加载
在组件中使用 `useRef` 标记防止重复加载数据：

```javascript
const loadingRef = useRef(false);
useEffect(() => {
  if (loadingRef.current) return;
  loadingRef.current = true;
  // 加载数据...
}, []);
```

#### API 数据格式转换
后端返回多种数据格式，需要统一处理：
- `response.data.rows` - 列表数据
- `response.data.data` - 数据对象
- `response.data.items` - 项目数组

部分字段需要转换，如 `is_admin` 字符串转布尔值
