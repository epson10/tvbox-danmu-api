# tvbox-danmu-api · 电视弹幕云端接口

给 **电视端 TVBox（弹幕版）/ LibreTV** 用的弹幕中转服务。部署在 Netlify Functions 上，**电脑不用开机、路由器不用改任何配置**，电视自己联网就能拉到 B 站风格的弹幕。

> 只看一眼记住这一句：**电视设置里的「弹幕地址」填本项目部署后的根地址，且必须以 `/` 结尾。**

---

## 一、这套东西解决什么问题

- TVBox 弹幕版 / LibreTV 的「自定义弹幕地址」需要的是一个 **HTTP 接口**，而电视（Android 5.0.2，API 21）跑不了 Node.js（Termux 早已不支持这么低的安卓版本），所以必须放到云端。
- 国内常见免费平台大多踩雷：`*.vercel.app`、`*.workers.dev` 被 DNS 污染，EdgeOne Makers 默认域名 401，腾讯云 SCF 试用 3 个月后可能计费。
- 最终方案：**Netlify Functions（免费计划长期有效）**，域名 `*.netlify.app` 国内可直连。

## 二、当前线上状态（2026-12-31 已跑通）

| 项目 | 值 |
| --- | --- |
| 源码仓库 | `https://github.com/epson10/tvbox-danmu-api`（私有） |
| 站点 | `https://danmu-tv-api.netlify.app` |
| 函数入口 | `https://danmu-tv-api.netlify.app/.netlify/functions/danmu` |
| **电视「弹幕地址」应填** | `https://danmu-tv-api.netlify.app/.netlify/functions/danmu/libretv-local/` |
| 令牌（路径里的那段） | `libretv-local` |
| Netlify 站点 Project ID | `c9216ff8-a5f1-4d08-aca7-225ef70f7266` |

实际请求形如：

```
<上址>/api/v2/search/episodes?anime=云初令&episode=1     → 返回 episodeId
<上址>/api/v2/comment/10002?format=json                  → 返回 count + comments[]
<上址>/api/logs                                          → 查最近请求日志（排障神器）
```

## 三、GitHub 与 Netlify 的分工（重要）

- **GitHub 只存代码**：它不能跑 Node 服务（Pages 只能托管静态文件），所以电视不能直接指向 GitHub。
- **Netlify 跑服务**：实际对外提供接口，电视里填的是 Netlify 域名。
- **联动方式**：仓库里带了 GitHub Actions 工作流（`.github/workflows/deploy.yml`），推到 `main` 分支就自动重新部署，电视端地址始终不变。详见 `自动部署说明.md`。

## 四、目录结构

```
tvbox-danmu-api/
├── netlify.toml                 # Netlify 构建配置（functions 目录 + esbuild 打包）
├── package.json                 # 运行依赖
├── public/index.html            # 访问根路径时显示的自检页
├── netlify/functions/danmu.mjs  # 适配层：裁前缀 / 补 charset / 规范 p 字段 / 缓存
├── .github/workflows/deploy.yml # 推送到 main 自动部署到 Netlify
└── danmu_api/                   # 弹幕核心（上游 danmu_api 工程，worker.js 为入口）
```

`danmu_api/` 是核心逻辑（搜索番剧、匹配剧集、抓取并格式化弹幕），**不要随意改动**；
所有平台适配都在 `netlify/functions/danmu.mjs` 里做，换平台只改这一层。

## 五、部署方法

### 方式 A：改完代码直接推仓库（日常就用这个）

```bash
git add -A
git commit -m "改了什么"
git push
```

GitHub Actions 会自动跑 `npm install` + `netlify deploy`，1～2 分钟后线上生效。
也可以在仓库页 `Actions` → 「部署到 Netlify」→ `Run workflow` 手动触发。

### 方式 B：命令行（最快，改完立刻上线）

```powershell
# 一次性准备：node 与 netlify-cli
npm install          # 必须装在本项目目录，否则打包时找不到包
netlify login        # 浏览器授权一次

netlify deploy --prod --dir public   # 以后每次改完代码
```

### 方式 C：Netlify 后台关联仓库（可选）

`Site configuration → Build & deploy → Link repository` 选本仓库，发布目录 `public`、函数目录 `netlify/functions`。
这条路需要浏览器里完成 GitHub App 授权，网络不好时容易卡住，所以默认用方式 A 的 Actions 方案。

## 六、环境变量

| 变量 | 说明 | 当前值 |
| --- | --- | --- |
| `TOKEN` | 接口路径里的令牌段，防止被别人白用 | `libretv-local` |

代码里做了兜底：即使没配 `TOKEN`，也会按 `libretv-local` 走。

## 七、踩过的坑（重要，别再踩）

1. **电视端地址必须带结尾斜杠**，且是完整绝对地址。
   少一个 `/`，App 里 `getDanmuUrl danmu:` 会是空，根本不发请求。写入后建议用 `uiautomator dump` 读一遍确认。
2. **响应头必须带 `charset=UTF-8`**，并去掉 `content-disposition`，否则电视读到 0 字节。
3. **弹幕 `p` 字段必须全是数字**：格式 `时间,模式,颜色,uid`。
   上游偶尔混入 `[youku]` 这类标签，电视解析会直接中断（表现为 `parsed count: 0`），这里做了规范化。
4. **Netlify 站点默认开 SSO 保护**，函数会返回 401 Login Redirect。
   需要把 `sso_login` / `account_sso_login` 关掉：
   ```powershell
   PATCH https://api.netlify.com/api/v1/sites/c9216ff8-a5f1-4d08-aca7-225ef70f7266
   Authorization: Bearer <netlify config.json 里的 token>
   Body: {"sso_login": false}
   ```
5. **`npm install` 会 prune 依赖**：如果目录里只有 `package.json` 没有 deps，装完会把已有 `node_modules` 清空。
   CLI 工具（netlify-cli / wrangler）请装在**另一个目录**，别和本项目混在一起。
6. **`danmu_api/utils/local-redis-util.js` 里 `await import('redis')`** 会把 node 内置模块（net/dns/events）拉进 esbuild，导致打包失败。
   已改成 `await import([].concat('redis').join(''))` 绕过（该分支只在 node 平台执行，云函数不会触发）。
7. **单集弹幕约 1.4 MB、冷启动十几秒**，电视 App 有时等不及会读到 0 字节，然后自动退回它内置的弹幕源（仍然能显示弹幕）。
   函数里加了 10 分钟内存缓存，重复拉取同一集会快很多。
8. **不能用电视上的 `curl` 判断平台通不通**：该机 CA 库异常，`curl https://www.baidu.com` 也返回 `000`，
   但 App（OkHttp/Java 栈）能正常走 HTTPS。判断要以 App 实际日志为准。
9. **`.gitignore` 里不要写裸的 `functions/`**：它会连带排除 `netlify/functions`，导致函数代码上不了仓库。
10. 已确认不可用的免费平台：Vercel（DNS 污染到 Facebook IP）、Cloudflare Workers（污染）、
    Cloudflare Pages 注册时 GitHub OAuth 反复报 `OAuth credentials` 错误、腾讯云 EdgeOne Makers 默认域名 401。

## 八、电视端配置与排障

网络环境：光猫 `192.168.1.1` → 有线中继路由器（网段 `10.0.0.x`）→ 电视 `10.0.0.113`；
ADB 入口 `192.168.1.2:5555`（微鲸 WTV55K1，Android 5.0.2 / API 21 / arm64-v8a）。
App 包名 `com.github.tvbox.osc.jun`。

```powershell
adb='C:\Users\Administrator\adb-tools\adb.exe'

# 1) 写入弹幕地址（App 内置控制接口，返回 ok 即成功；写完记得补结尾斜杠）
adb -s 192.168.1.2:5555 shell "curl -s -X POST 'http://127.0.0.1:9978/action' -d 'do=danmuApi&url=https://danmu-tv-api.netlify.app/.netlify/functions/danmu/libretv-local/'"

# 2) 核对电视里到底存了什么（uiautomator 输出是 GBK，用 936 解码）
adb -s 192.168.1.2:5555 shell "uiautomator dump /data/local/tmp/ui2.xml"
adb -s 192.168.1.2:5555 exec-out cat /data/local/tmp/ui2.xml > E:\ui2.xml

# 3) 看 App 侧取弹幕的日志（先清缓冲，再播放）
adb -s 192.168.1.2:5555 logcat -c
adb -s 192.168.1.2:5555 logcat -b all -d | Select-String 'echo-danmu|getDanmuUrl'
```

日志含义速查：

| 日志 | 含义 |
| --- | --- |
| `getDanmuUrl danmu:` 为空 | 地址没生效（多半缺结尾 `/`） |
| `echo-danmu http code: 200, length: 0` | 接口通了但没读到内容（大包超时），会退回内置源 |
| `parsed count: 3926 / rendered initial 500` | 自定义接口正常，弹幕已渲染 |
| `parsed count: 0` 且从片头播放 | 真的解析失败（检查 `charset` 与 `p` 字段） |
| `parsed count: 0` 但从中途续播 | 正常现象，片头弹幕已过时间轴被过滤 |
| `source: inline xml length=...` | 已退回 App 内置弹幕源（仍能显示弹幕） |

设置项坐标（1920×1080）：设置按钮 `(1410,255)`、弹幕地址行 `(1250,505)`、地址对话框确定 `(1360,635)`、
详情页「全屏」`(900,460)`、集数「1」`(210,710)`；`keyevent 21` 每按一次约快退 10 秒，`keyevent 23` 暂停/播放。

## 九、免费额度（Netlify Free）

- 函数调用：12.5 万次 / 月
- 带宽：100 GB / 月
- 构建：300 分钟 / 月
- 无试用期，长期有效。日常看剧的调用量远低于额度。

## 十、变更记录

- `2026-12-31` 迁移到 Netlify 并跑通电视端；关闭站点 SSO 保护；加入 10 分钟响应缓存；源码整理成独立 GitHub 仓库，并配置推送即自动部署。

## 十一、致谢

弹幕能力来自开源工程 `danmu_api`，本项目只做云端适配与电视端接入。
