# CF-Inkwell

基于 Cloudflare Workers + D1 的个人私有写作工具，打开浏览器就能写作、管理章节和预览成书效果。

**简体中文** | [English](README.en.md)

[部署](#部署) · [账号配置](#账号配置) · [更新与备份](#更新与备份) · [本地运行](#本地运行) · [常见问题](#常见问题)

## 功能

- **作品书架**：管理封面、书名、作者和简介，支持卡片／列表视图。
- **章节写作**：桌面三栏校样、手机编辑、自动保存、稿件状态和版本历史。
- **历史版本**：保存章节快照，支持对比与恢复。
- **翻书预览**：桌面双页校样、拖动翻页，手机单页阅读。
- **私有书库**：单账号密码登录，稿件存储在 Cloudflare D1。
- **界面偏好**：中英文切换；Material You tonal theme 默认跟随系统，也可手动切换明暗主题。

## 部署

前三种方式只需 Cloudflare 和 GitHub 账号，**不需要在电脑上安装 Node.js 或 npm**。选择其中一种即可。

### 方式一：一键部署

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/codeLikeO/CF-Inkwell)

1. 点击按钮，授权 Cloudflare，在自己的 GitHub 账号下创建仓库。
2. 按页面提示设置 Worker、D1 数据库和三个[登录 Secret](#账号配置)。
3. 确认构建命令为 `npm run build`、部署命令为 `npm run deploy`，点击部署。

Cloudflare 自动创建并绑定 D1，部署命令自动初始化数据库表。部署完成后，打开 Worker 地址登录。此按钮需要上述公开仓库中包含本项目代码。

### 方式二：Cloudflare 控制台连接 GitHub

1. [Fork 本仓库](https://github.com/codeLikeO/CF-Inkwell/fork)。
2. 在 Cloudflare 的 **Storage & databases → D1** 创建数据库，名称可用 `cf-inkwell`。复制数据库 ID，在 GitHub 网页编辑 `wrangler.jsonc`，替换 `d1_databases[0].database_id` 的全零占位值，保留绑定名称 `DB`。
3. 进入 **Workers & Pages → 创建应用 → 导入 Git 仓库**，选择自己的仓库，填写：

| 项目 | 设置 |
| --- | --- |
| Worker 名称 | `cf-inkwell`，与 `wrangler.jsonc` 中的 `name` 一致 |
| 根目录 | 项目根目录 |
| 构建命令 | `npm run build` |
| 部署命令 | `npm run deploy` |

4. 构建使用的 API Token 需要 D1 编辑权限；可在 **My Profile → API Tokens** 编辑对应的 Workers Builds Token，添加 **Account → D1 → Edit**。
5. 点击部署，完成后按[账号配置](#账号配置)在 Worker 中添加三个 Secret。

Cloudflare 自动安装依赖、构建和执行数据库迁移。以后更新仓库即可自动部署。构建配置参考 [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)。

### 方式三：GitHub Actions 自动部署

1. Fork 本仓库，在 Cloudflare 创建 D1 数据库。
2. 创建 Cloudflare API Token：使用 **Edit Cloudflare Workers** 模板，并添加 **Account → D1 → Edit** 权限，范围选自己的账号。
3. 在 GitHub 仓库的 **Settings → Secrets and variables → Actions** 添加：

| Secret | 内容 |
| --- | --- |
| `CF_API_TOKEN` | 上一步创建的部署 Token |
| `CF_ACCOUNT_ID` | Cloudflare 账号 ID |
| `D1_DATABASE_ID` | D1 数据库 ID |

4. 在 **Actions** 中启用工作流，选择 **Deploy to Cloudflare Workers → Run workflow**，选择仓库默认分支（通常为 `main`）。
5. 首次部署完成后，在 Cloudflare Worker 中设置[登录 Secret](#账号配置)。

工作流会自动填入数据库 ID、构建、迁移并发布。以后推送代码到默认分支自动部署；仅修改 Markdown 时跳过。GitHub 中的三个 Secret 用于部署，登录账号和密码仍配置在 CF Worker 中。

### 方式四：本地命令行部署

<details>
<summary>适合习惯终端操作的用户，点击展开</summary>

仅此方式需要本机安装 Node.js 22+ 和 npm。下载源码后，在项目目录运行：

```bash
npm ci
npx wrangler login
npx wrangler d1 create cf-inkwell
```

将数据库 ID 填入 `wrangler.jsonc` 的 `d1_databases[0].database_id`，然后运行：

```bash
npm run cf:deploy
```

此命令自动构建、初始化数据库并发布。完成后在 Cloudflare 控制台配置下方的登录 Secret。

</details>

## 账号配置

进入 **Workers & Pages → cf-inkwell → Settings → Variables and Secrets**，添加以下变量，类型均选 **Secret（私密）**，保存并部署：

| 变量名 | 填写内容 |
| --- | --- |
| `ADMIN_USERNAME` | 自己设置的登录账号，最多 200 字符 |
| `ADMIN_PASSWORD` | 自己设置的登录密码，16–1024 字符 |
| `SESSION_SECRET` | 至少 32 字符的随机会话密钥，可用密码管理器生成 |

这些是 **Worker 运行时私密变量**，由服务端读取。不要填在构建变量中，也不要写进源码。没有默认账号密码。

设置完成后打开 Worker 的 `workers.dev` 地址即可登录，自定义域名可在 **Domains & Routes** 中添加。修改任一登录 Secret 后，已有会话失效，需要重新登录。

使用终端时，也可通过 `npx wrangler secret put 变量名` 逐项设置，使用 `openssl rand -hex 32` 生成随机会话密钥。

## 开始写作

1. 在书架点击“新建作品”，填写书名等信息。
2. 打开作品，添加章节并开始写作，修改会自动保存。
3. 通过校样查看排版和翻页效果，通过历史版本对比或恢复内容。

编辑器会适配手机屏幕。其他设备登录后，重新进入书库或刷新即可加载云端稿件。

## 更新与备份

更新前先备份 D1。使用 CF 控制台或 GitHub Actions 部署时，更新自己的仓库即可触发部署；本地部署运行 `npm ci` 和 `npm run cf:deploy`。部署会自动执行尚未应用的数据库迁移，保留已有作品。一个实例选择一种自动部署方式即可。

<details>
<summary>备份与恢复步骤</summary>

已安装 Wrangler 并登录的用户可导出数据库，每次备份使用不同文件名：

```bash
npx wrangler d1 export DB --remote --output=cf-inkwell-backup.sql
```

备份包含私人稿件和会话记录，请保存在私有位置。恢复时先创建新库并导入：

```bash
npx wrangler d1 create cf-inkwell-restored
npx wrangler d1 execute cf-inkwell-restored --remote --file=cf-inkwell-backup.sql
```

将 `wrangler.jsonc` 中的数据库名称和 ID 改为恢复后的数据库；GitHub Actions 部署还需更新 `D1_DATABASE_ID`。重新部署并修改 `SESSION_SECRET`，使旧会话失效。

也可在 Cloudflare D1 控制台使用 [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) 恢复；回滚前先备份当前数据。

</details>

## 数据与访问

本地浏览器稿件和云端 D1 相互独立，目前没有自动迁移或导入功能。保存冲突或失败时，可下载当前稿件 JSON，保留尚未同步的内容。

| 项目 | 当前限制 |
| --- | --- |
| 书库 | 受 D1 数据库容量限制（免费套餐 500 MB） |
| 单章正文 | 最多 256 KB |
| 单章快照 | 最多 20 个、合计不超过 1 MB |
| 单部作品 | 正文与快照合计最多 20 MB |
| 单次保存 | 最多 1 MB |
| 新建作品 | 请求体最多 2 MB、最多 50 章 |

<details>
<summary>登录保护与 Cloudflare 免费额度</summary>

- 登录和数据访问由 Worker 校验；D1 保存会话令牌摘要，账号密码保存在 Worker Secrets。静态页面不包含私人稿件。
- 会话最长七天，HTTPS Cookie 使用 HttpOnly、Secure、SameSite=Strict；退出立即撤销当前会话。写入校验同源，API 数据禁止缓存。
- 登录限速为每 IP 每 15 分钟 10 次、全局每 15 分钟 300 次；只统计失败尝试，最近一次成功登录的设备不受全局限速影响，避免恶意刷量把本人锁在门外。账号私有访问不等同于端到端加密，Cloudflare 账号管理者仍能访问数据库。
- 保存使用版本检查，避免旧窗口覆盖新稿；跨设备通过刷新或重新进入书库获取更新，不提供实时协作。语言切换只修改界面，字数按非空白字符统计。

| 资源 | 免费额度（2026-12-03 核对） |
| --- | --- |
| Workers | 每天 100,000 次请求，单请求 CPU 10 ms |
| D1 读／写 | 每天读取 5,000,000 行、写入 100,000 行 |
| D1 存储 | 每账号 5 GB，单库 500 MB，最多 10 个库 |
| D1 Time Travel | 7 天 |

最新额度见 [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)、[D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) 和 [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)。实际用量与性能可在部署后查看 Cloudflare 控制台。

</details>

## 本地运行

<details>
<summary>开发或本地体验（需要 Node.js 22+ 和 npm）</summary>

只体验界面和写作：

```bash
npm ci
npm run dev
```

访问 `http://localhost:5173`，无需登录，稿件保存在当前浏览器。

测试完整登录和 D1：

```bash
cp .dev.vars.example .dev.vars
```

在 `.dev.vars` 填入[账号配置](#账号配置)中的三个值，再运行：

```bash
npm run cf:migrate:local
npm run cf:dev
```

访问终端显示的地址，通常为 `http://localhost:8787`。`.dev.vars` 已被 Git 忽略，本地数据库与线上独立。

需要局域网访问时，先停止占用 5173 端口的进程，再运行 `npm run cf:lan`，通过本机局域网 IP 的 5173 端口访问。此模式使用本地账号和 D1。`npm run preview` 仅提供静态预览。

通过自定义域名访问开发服务器时，先设置 `VITE_ALLOWED_HOSTS=你的域名`（多个域名用逗号分隔），否则 Vite 会拒绝该 Host。

开发检查：

```bash
npm run lint
npm run build
npm run test:e2e
npm run test:cloud
npx wrangler deploy --dry-run
```

`tests/` 为本地书房模式用例，`cloud-tests/` 为云端模式与 Worker API 用例。浏览器测试默认使用系统 Chrome，也可设置 `CHROME_PATH` 或安装 Playwright Chromium。云端测试使用临时本地 D1 和测试凭据（默认 `testuser` / `test-password-1234567890`，可用 `ADMIN_USERNAME`、`ADMIN_PASSWORD` 环境变量覆盖），不访问线上数据库。线上可用无痕窗口核对未登录 `/api/books` 返回 401、登录后跨浏览器保存可读、退出后恢复 401。

</details>

## 常见问题

| 问题 | 处理方法 |
| --- | --- |
| 提示“尚未配置登录凭据”／503 | 检查三个 Worker Secrets 是否保存部署，以及密码和密钥长度 |
| D1 迁移权限不足 | 给部署 Token 添加 Account → D1 → Edit 权限，再重试 |
| 提示数据库不存在 | 检查数据库 ID 和账号是否对应；控制台导入需替换配置中的全零 ID |
| 提示 `no such table` | 使用 `npm run deploy` 作为部署命令；本地执行 `npm run cf:migrate:local` |
| 页面可见，登录或保存失败 | 确认部署了完整 Worker 并绑定 `DB`；只上传 `dist` 不提供 API |
| 401／429 | 401 重新登录；429 等待当前 15 分钟限速窗口结束 |
| 保存冲突／409 | 先下载当前稿件，再刷新查看云端版本 |
| 作品大小超限／413 | 单章正文超过 256 KB 时请拆分章节；单部作品含快照超过 20 MB 需精简快照 |
| 本地稿件没有出现在云端 | 本地与云端独立，目前没有导入功能 |
| 切换语言后正文不变 | 语言切换只翻译界面；正文内容不变 |

## 许可证

[MIT](LICENSE)，可自由使用、修改和分发，请保留版权声明。
