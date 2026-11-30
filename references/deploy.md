# 部署（构建产物 / Nginx / 缓存 / 子路径 / 安全头）

> 本文件是「PC 后台 · Vue3 架构设计」技能的分册，**不引用任何具体项目**。
> 何时读：要上线、要上内网、遇到"部署后刷新 404 / 白屏 / 用户还是旧版本"。
> **范围**：PC 后台 = 一个浏览器端应用。没有多端、没有桌面壳 —— 那些不属于本技能。

## 目录

- **1. 只有一个端：浏览器**
- **2. 浏览器内核矩阵与降级**
- **3. 构建产物与 base（子路径部署）**
- **4. Nginx：四段配置决定成败**
- **5. 缓存与发版（旧 chunk 404 的真正原因）**
- **6. 反向代理与同源（顺便解决 CORS）**
- **7. 安全响应头（CSP / 点击劫持 / Referrer）**
- **8. 容器化与离线包**
- **9. 灰度、回滚与发布检查**
- **10. 失败处置表**
- **11. 判据清单**

---

## 1. 只有一个端：浏览器

```
用户浏览器 ──HTTPS──> 静态托管（Nginx / CDN / 容器）
                        │
                        └──/api──> 后端（同源反代，避免 CORS 与 Cookie 跨域）
```

**这个模型带来的三个必然结论**：

1. **刷新就是重新加载**：没有"应用进程"，所有状态都要能从 URL 与后端恢复。
   → 深链必须可打开（history fallback），筛选条件必须进 URL。
2. **页面代码是公开的**：任何人都能看、能改。
   → 权限必须在后端校验；前端只做体验。
3. **发版是"替换静态文件"**：用户可能正在用旧版本。
   → 必须处理"旧 chunk 没了"与"index.html 被缓存"这两件事（§5）。

**明确不做**：打包成桌面客户端、做移动端适配、做小程序端。要做那些是另一个立项，
不要在本技能里"顺手加个 if"。

---

## 2. 浏览器内核矩阵与降级

| 浏览器 | 最低版本 | 依据 |
|--------|---------|------|
| Chrome / Edge（Chromium） | 100+ | Vite `build.target: chrome100` |
| Firefox | ESR 115+ | 企业内网常见 ESR 通道 |
| Safari（macOS） | 15.4+ | `:has()`、`structuredClone` 等 |
| 国产双核浏览器 | 以 Chromium 内核为准 | **必须在真机验一次**：兼容模式会退回旧内核 |

**三条纪律**：

1. **内核底线写进构建配置**（`build.target`）与 README，不要只写在某个人的记忆里。
2. **新 API 要么 polyfill 要么不用**：`crypto.randomUUID` / `Array.prototype.at` / `structuredClone` / `ResizeObserver`。
3. **按特性检测，不按 UA**：UA 会被改，`'randomUUID' in crypto` 不会骗人。

**已知差异（PC 上真实会遇到）**：

| 差异 | 影响 | 处置 |
|------|------|------|
| Safari 滚动条是 overlay（不占位） | 与 Chromium 布局差 ~15px | 不依赖滚动条宽度做布局；`scrollbar-gutter` 在 Safari 无效，需要时留固定 padding |
| Safari `100vh` 含地址栏 | 底部按钮被裁 | 外壳用 `height: 100%`（html/body/#app 都 100%） |
| 字重渲染更粗 | 500 看起来像 600 | 只用 400 / 600 两档，避免中间档 |
| Firefox 的 `backdrop-filter` 性能差 | 毛玻璃弹层卡顿 | PC 中后台别用毛玻璃做大面积背景 |

---

## 3. 构建产物与 base（子路径部署）

```
dist/
  index.html            ← 入口，禁止长缓存
  assets/index-<hash>.js
  assets/vendor-vue-<hash>.js
  assets/vendor-element-<hash>.js
  assets/index-<hash>.css
```

**base 只写一处**：

| 位置 | 写法 |
|------|------|
| `.env.production` | `VITE_BASE=/console/`（部署在子路径时） |
| `vite.config.ts` | `base: env.VITE_BASE \|\| '/'` |
| 路由 | `createWebHistory(import.meta.env.VITE_BASE)` |
| Nginx | `location /console/ { try_files $uri $uri/ /console/index.html; }` |

**禁止**：在构建命令行再传 `--base`（两处会打架，症状是"本地正常、线上资源 404"）。

**产物自检（每次发版 2 分钟）**：

- [ ] `dist/index.html` 中的资源引用带 base 前缀或为相对路径
- [ ] `dist` 里没有 `.map`（或 map 已上传到错误监控，不随包发布）
- [ ] 资源文件名带 content hash
- [ ] 首屏请求数 ≤30
- [ ] 体积在预算内（`check_bundle.mjs`）

---

## 4. Nginx：四段配置决定成败

```nginx
server {
  listen 80;
  server_name _;
  root /usr/share/nginx/html;
  index index.html;

  # ① history 路由 fallback：没有它，刷新任何深链都是 404
  location / {
    try_files $uri $uri/ /index.html;
  }

  # ② 带 hash 的静态资源：长缓存 + immutable
  location /assets/ {
    expires 1y;
    add_header Cache-Control "public, max-age=31536000, immutable";
  }

  # ③ 入口 HTML：绝对不许缓存（否则发版后用户还在跑旧版本）
  location = /index.html {
    add_header Cache-Control "no-store, must-revalidate";
  }

  # ④ 接口同源反代：避免 CORS、Cookie 跨域、以及"生产 /api 指到了别处"
  location /api/ {
    proxy_pass http://backend:8080/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_read_timeout 60s;
  }
}
```

**为什么这四段"缺一不可"**：

| 缺哪段 | 症状 |
|--------|------|
| ① fallback | 首页正常，刷新子页 / 直接打开深链 404 |
| ② 资源长缓存 | 每次发版用户都重下 1MB 框架代码 |
| ③ HTML 不缓存 | 发版后部分用户仍是旧页面（要强刷才行） |
| ④ 同源反代 | CORS 报错、Cookie 带不上、开发/生产两套行为 |

**子路径部署时**，把 ①②③ 里的 `/` 换成 `/console/`，且 `root` 指向包含 `console/` 的父目录
（或直接把产物解压到 `html/console/`）。

---

## 5. 缓存与发版（旧 chunk 404 的真正原因）

用户打开页面后，浏览器已经加载了 `index-abc123.js`。你发版后旧文件被删，
用户再点一个路由（懒加载 `chunk-xyz.js`）→ 404 → 白屏，控制台报
`Failed to fetch dynamically imported module`。

**三条处置（按优先级）**：

1. **发版保留上一代产物**（至少 1–2 代），旧 chunk 不会 404；
2. 路由懒加载失败时**捕获并提示**，提供"刷新"按钮（不要静默白屏）：

```ts
router.onError((error) => {
  if (/Failed to fetch dynamically imported module/.test(String(error))) {
    // 只在用户点确认后刷新，避免打断正在填的表单
    Modal.confirm('页面已更新，需要刷新后继续', () => window.location.reload());
  }
});
```

3. `index.html` 用 `no-store`，让用户下次进来拿到新版本。

**CDN 的额外注意**：CDN 的 HTML 缓存要单独配（默认可能缓存 `index.html`）；
回源路径要与 base 一致；发布后必须**主动刷新 CDN 的 HTML**。

---

## 6. 反向代理与同源（顺便解决 CORS）

| 方案 | 优点 | 代价 |
|------|------|------|
| **同源反代**（推荐） | 无 CORS、Cookie 天然同域、开发/生产行为一致 | 需要运维配一条 `location /api/` |
| 独立 API 域名 + CORS | 前后端独立部署 | 要处理预检、`credentials`、Allow-Origin 不能为 `*` |
| 开发用 Vite proxy | 本地零配置 | 只解决本地，不解决生产 |

**`VITE_API_BASE` 的写法**：

- 生产：`/api`（同源反代）
- 开发：`/api` + Vite `server.proxy` 指向本地后端
- **不要**在前端写死后端域名（换环境就要重新构建）

**Cookie 会话的三个前提**：`withCredentials: true`、后端 `SameSite=Lax + Secure`、
反代透传 `Cookie` 与 `Set-Cookie` 头（有些反代会丢，症状是"登录成功但刷新就掉"）。

---

## 7. 安全响应头（CSP / 点击劫持 / Referrer）

```nginx
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
# 只在 HTTPS 站点加，且确认没有 http 子资源
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header Content-Security-Policy "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'" always;
```

| 头 | 不配的后果 |
|----|-----------|
| `X-Frame-Options` | 页面可被第三方站点用 iframe 套住（点击劫持） |
| `X-Content-Type-Options` | 浏览器猜类型，可能把上传文件当脚本执行 |
| `Referrer-Policy` | URL（含查询参数里的敏感值）被带到第三方 |
| CSP | XSS 一旦发生即可执行任意脚本；CSP 能显著收窄爆炸半径 |

**CSP 的落地顺序**：先用 `Content-Security-Policy-Report-Only` 观察一周（收集违规报告），
再切到强制模式。中后台常见阻碍是"内联脚本"与"第三方地图/字体"，
所以**新工程从第一天就别写内联脚本**（`index.html` 里的主题预置脚本要么外链，要么用 nonce）。

**生成的 token / 敏感信息**：生产包不得包含任何密钥；`VITE_` 前缀的变量会**被打进产物**，
所以只能放公开配置（标题、接口前缀、base）。

---

## 8. 容器化与离线包

**容器（推荐）**：

```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY pnpm-lock.yaml package.json ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
RUN pnpm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist/ /usr/share/nginx/html/
COPY nginx.conf /etc/nginx/conf.d/default.conf
```

三条纪律：镜像里不带源码与 `node_modules`；tag 用 commit sha（不要 `latest`）；
构建在 CI 里做，本地只验配置。

**离线包（内网隔离环境）**：产物里不能有 CDN 引用（字体、图标、地图、SDK 必须本地化）；
交付物 = `dist/` + `nginx.conf` + 版本号/commit + sha256 校验和 + 一页"怎么部署/怎么回滚"。

---

## 9. 灰度、回滚与发布检查

```
① 门禁全绿（pnpm run check）→ ② 构建 → ③ 产物自检 → ④ 部署预发
→ ⑤ 深链刷新 + 关键流程走一遍 → ⑥ 灰度 5%–10% → ⑦ 全量 → ⑧ 观察错误率
```

**回滚必须能一键**：保留上一代目录（`/releases/2026-10-31-a`），符号链接切换；
回滚时间 <1 分钟。**没演练过的回滚等于没有回滚。**

**发布检查（贴到发布单里）**：

- [ ] 体积在预算内、门禁全绿
- [ ] `index.html` 的缓存头是 `no-store`（`curl -I` 验证）
- [ ] 带 hash 资源是 `immutable`
- [ ] 深链直接打开正常（不经过首页点进去）
- [ ] 上一代产物还在（旧 chunk 不 404）
- [ ] 子路径部署时 base 与 location 一致
- [ ] 安全头齐（CSP / XFO / nosniff / Referrer）
- [ ] 1366×768 实机打开过一遍

---

## 10. 失败处置表

| 现象 | 先查什么 | 处置 |
|------|---------|------|
| 首页正常，刷新子页 404 | Nginx 有没有 `try_files ... /index.html` | 补 fallback |
| 子路径部署白屏、资源 404 | `base` 是否与 `location` 一致 | 只改 `.env` 的 `VITE_BASE` |
| 发版后部分用户仍是旧版 | `index.html` 缓存头 | 改 `no-store`；刷新 CDN 的 HTML |
| 控制台 `Failed to fetch dynamically imported module` | 旧 chunk 被删 | 保留上一代产物 + 路由错误兜底 |
| 接口 CORS / Cookie 带不上 | 是否同源反代 | 配 `location /api/` + 透传 Cookie 头 |
| 登录成功但刷新就掉 | Cookie 的 `SameSite`/`Secure`/域 | 按 §6 三个前提逐条查 |
| 首屏 5 秒以上 | 体积 / 请求瀑布 | 拆包 + 并行请求 + 骨架屏 |
| 内网偶发白屏 | 是否有 CDN/外网资源 | 全量本地化；查 CSP 违规报告 |
| 上传/下载失败但接口 200 | 反代体积上限 / 超时 | 调 `client_max_body_size`、`proxy_read_timeout` |

---

## 11. 判据清单

- [ ] 任意深链刷新都能打开
- [ ] `index.html` 不被缓存、带 hash 资源长缓存（`curl -I` 验证）
- [ ] 子路径部署的 `base` 只出现在一处
- [ ] 生产包无 sourcemap；`VITE_` 变量里没有密钥
- [ ] 安全头齐（CSP / XFO / nosniff / Referrer）
- [ ] 旧 chunk 不 404（保留上一代），懒加载失败有提示
- [ ] 回滚演练过一次，且 <1 分钟
- [ ] 离线包不含任何外网引用
- [ ] 1366×768 实机打开过一遍
- [ ] 发布检查清单已进发布单（不是"我记得做过"）

## 12. 单机部署：systemd + release + vendor（中小项目够用）

> 只有一个端、一台机、要"不影响服务器上已有的服务"时，这套布局比容器编排更省心：
> 独立目录 + 独立 systemd 单元 + 独立端口，不动 nginx 也能先跑起来。

```
/opt/<app>/
  releases/<ts>/   server/  dist/  sql/      # 每次发版一个新目录
  current -> releases/<ts>                    # 回滚只改软链
  vendor/node_modules                         # 与版本解耦的运行期依赖
  data/  logs/
```

**unit 要点**：

```ini
[Service]
User=<app>
WorkingDirectory=/opt/<app>/current/server
Environment=NODE_PATH=/opt/<app>/vendor/node_modules
Environment=TP_DATA_DIR=/opt/<app>/data
ExecStart=/usr/local/bin/node /opt/<app>/current/server/server.js
NoNewPrivileges=true
ProtectSystem=full
ReadWritePaths=/opt/<app>/data
```

**安装脚本必须做的 5 件事**（少一件都会在下次发版时咬你）：

1. 解压到 `releases/<ts>`，切 `current` 软链（**回滚就是切回上一个软链**）；
2. `ln -sfn $BASE/vendor/node_modules releases/<ts>/server/node_modules`（见 pitfalls 51）；
3. `chown -R <app>:<app> $BASE`，否则 CHDIR/permission 报错；
4. `systemctl daemon-reload && restart`，然后 **curl 健康检查**，失败打印 journal 并非 0 退出；
5. 只保留最近 3 个版本。

**发版后自证**（写进脚本，不靠人记）：

```bash
curl -fsS http://127.0.0.1:<port>/api/health            # 服务活着
curl -fsS https://<域名>/<path>/api/health              # 反代通
readlink -f /opt/<app>/current                          # 指向本次版本
grep WorkingDirectory /etc/systemd/system/<app>.service # 与 current 一致（pitfalls 50）
```

**子路径反代的最小正确写法**（pitfalls 49）：

```nginx
location = /console { return 301 /console/; }
location ^~ /console/api/ { proxy_pass http://127.0.0.1:3000/api/; proxy_set_header Host $host; }
location ^~ /console/     { proxy_pass http://127.0.0.1:3000/;     proxy_set_header Host $host; }
```

改 nginx 前先 `cp conf conf.bak.$(date +%s)`，改完 `nginx -t` 通过才 `reload`（不要 restart），失败立即回滚备份。
