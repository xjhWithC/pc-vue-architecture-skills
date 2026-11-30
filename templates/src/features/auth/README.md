# 业务域：auth（登录）

> 业务域规格：路由 / 权限 / 验收。`check_meta.mjs` 的 M5 会检查这三段。

## 职责

登录页与令牌获取。**不做**注册、找回密码（那些是独立流程，别塞进登录页）。

## 路由

| path | name | 组件 | 说明 |
|------|------|------|------|
| `/login` | `Login` | `pages/LoginPage.vue` | 白名单路由（`meta.public`），未登录唯一可达页 |

## 权限

| 权限码 | 控制什么 | 后端必须校验 |
|--------|---------|-------------|
| 无 | 登录页对所有未登录用户开放 | 账号密码由后端校验 + 限流 |

登录成功后按 `redirect` 参数回跳；**不要**固定跳首页（否则用户丢了上下文）。

## 数据契约

- `POST /auth/login` → `LoginResult { token, refreshToken, user }`
- `POST /auth/refresh` → 同上（401 单飞续期）
- `GET /auth/profile` → `UserInfo { id, account, nickname, perms }`

## 验收

- [ ] 错误账号密码提示明确，且不泄露"账号是否存在"
- [ ] 回车可提交，双击只发一次请求
- [ ] 登录后回到 `redirect` 指向的页面
- [ ] 密码框不可复制粘贴？——**不要求**（那会伤害可用性，靠 HTTPS 即可）
- [ ] 令牌不落 localStorage、不进 URL、不打日志
