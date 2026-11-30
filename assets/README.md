# assets · 样例产物（不进上下文，供分享 / 对照用）

本目录放**真实采集的运行输出**，用途两个：

1. **分享 / 演示**：不用现场跑命令，直接贴出来（现场网络与权限不可控，输出可复现）；
2. **对照基线**：别人跑出不一样的结果时，先比对"预期长什么样"。

| 文件 | 内容 | 怎么重新采集 |
|------|------|-------------|
| `samples/doctor.txt` | `doctor.mjs` 的真实输出（必需/建议/可选 三分级 + 结论 + 静态边界） | `node scripts/doctor.mjs` |
| `samples/scaffold-tree.txt` | `scaffold.mjs --dry` 的清单 + 真生成后的目录树与"下一步" | `node scripts/scaffold.mjs --dir <目标> --name demo --dry`，再不加 `--dry` 跑一次 |
| `samples/selftest.txt` | 生成工程里 `scripts/gates/selftest.mjs` 的输出（8 条门禁各有阴性/阳性对照 + 空目录检查） | 在生成工程里 `node scripts/gates/selftest.mjs` |
| `samples/new-feature.txt` | `new-feature.mjs` 的真实输出（生成 6 个文件 + 可直接粘贴的路由/权限片段 + 验收命令） | `node scripts/new-feature.mjs --dir <工程> --name billing --title 账单` |

> 采集环境：Windows（win32/x64）、Node 22、pnpm 11。
> macOS / Linux 上 `doctor` 的浏览器路径会不同，属正常差异；
> 内网机上 `nginx` / `docker` 行也可能不同。

**约定**：`assets/` 里的文件**只作产出物/对照**，不需要被读进模型上下文（这也是官方对 `assets/` 的定位：不进上下文）。
采集时注意**脱敏**：不要把本机用户名、内网域名、令牌带进样例
（本包自检会扫盘符路径与占位符，但不扫这些）。
