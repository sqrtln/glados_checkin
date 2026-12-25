# GLaDOS 每日签到

使用 GitHub Actions 为一个或多个 GLaDOS 账号定时签到。脚本通过 Playwright 打开签到页，等待网页验证完成，点击一次签到按钮，再确认页面显示 `Done for today`。

## 在本机通过代理运行

如果 Chrome 通过 FlClash 访问 GLaDOS，而 Playwright 连接超时，可以用 `GLADOS_PROXY_SERVER` 指定本机代理。先配置 `GLADOS_COOKIES` 环境变量，格式见下一节。只有一个账号时也可以使用 `GLADOS_COOKIE`。以下 PowerShell 命令以 FlClash 的 7890 端口为例。

```powershell
npm ci
npx playwright install chromium --only-shell
$env:GLADOS_PROXY_SERVER = 'http://127.0.0.1:7890'
npm run checkin
```

`127.0.0.1:7890` 只适用于代理与脚本在同一台电脑上的情况。GitHub 托管的运行器使用自己的网络。

## 配置 GitHub Actions

1. 将 `checkin.mjs`、`package.json`、`package-lock.json`、`.gitignore`、`README.md` 和 `.github/workflows/checkin.yml` 提交到仓库的默认分支，保留工作流路径。Git 会忽略本机的 `node_modules/`。
2. 打开仓库的 **Settings → Secrets and variables → Actions → New repository secret**，新建名为 `GLADOS_COOKIES` 的 Secret。每行粘贴一个账号的完整 Cookie。如果旧 Cookie 曾出现在聊天或工具记录里，先让旧会话失效，重新登录后使用新 Cookie。
3. 打开 **Actions → GLaDOS daily check-in → Run workflow**，手动运行一次。在日志中，`Check-in completed.` 表示脚本提交并确认了签到，`Already checked in today.` 表示该账号当天已经签到。

下面是两个账号的配置示例，值均为占位符。Cookie 的字段名以浏览器请求头为准，保留每个账号 Cookie 内的分号。

```text
koa:sess=SESSION_1; koa:sess.sig=SIGNATURE_1; gld:sess=GLADOS_SESSION_1; gld:sess.sig=GLADOS_SIGNATURE_1
koa:sess=SESSION_2; koa:sess.sig=SIGNATURE_2; gld:sess=GLADOS_SESSION_2; gld:sess.sig=GLADOS_SIGNATURE_2
```

脚本按行依次处理账号，每个账号使用独立的浏览器会话。日志显示账号序号和结果。个别账号失败时，脚本继续处理其余账号，最后将本次运行标记为失败。

已有的单账号配置可以继续使用 `GLADOS_COOKIE`。当 `GLADOS_COOKIES` 至少有一行有效内容时，脚本优先使用该列表。

每次运行时，GitHub Actions 会在 Ubuntu 24.04 上用 `npm ci` 根据 `package-lock.json` 安装依赖，再安装 Playwright 所需的无头 Chromium 和 Linux 系统依赖。定时任务每天在 UTC 22:30 触发，对应北京时间次日 06:30。

## 验证与限制

签到页会获取短期有效的验证请求，加载 Cloudflare Turnstile，并在提交时发送 `proof`。验证由网页完成。如果 GitHub 运行器未能通过验证，脚本会记录该账号失败。签到请求只提交一次。

网站可能将 GitHub 托管运行器的流量识别为自动化访问。积分记录中包含 `system:bot_penalty` 类型，实际积分以 GLaDOS 页面为准。

原来的单账号版本已在 Windows 上通过 FlClash 实测签到成功。配置完成后，请先在 GitHub Actions 中手动运行一次，确认各账号在托管运行器上的结果。
