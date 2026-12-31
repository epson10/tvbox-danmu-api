# tvbox-danmu-api · 给电视用的弹幕云端接口

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/epson10/tvbox-danmu-api)

给 **电视端 TVBox（弹幕版）/ LibreTV** 用的弹幕中转服务。部署在 Netlify Functions 上，**电脑不用开机、路由器不用改任何配置**，电视自己联网就能拉到 B 站风格的弹幕。

> 只看一眼记住这一句：**电视设置里的「弹幕地址」填你自己部署后的根地址，且必须以 `/` 结尾。**

---

## 一、这套东西解决什么问题

- TVBox 弹幕版 / LibreTV 的「自定义弹幕地址」需要的是一个 **HTTP 接口**，而低版本安卓电视（如 Android 5.0.2 / API 21）跑不了 Node.js，所以必须放到云端。
- 国内常见免费平台大多踩雷：`*.vercel.app`、`*.workers.dev` 被 DNS 污染，EdgeOne Makers 默认域名 401，腾讯云 SCF 试用后可能计费。
- 本方案：**Netlify Functions（免费计划长期有效）**，域名 `*.netlify.app` 国内可直连。

## 二、一键部署（最快）

点上面那个 **Deploy to Netlify** 按钮，登录 Netlify 后确认即可，几分钟就能得到一个自己的站点，比如：

```
https://<你的站点名>.netlify.app
```

然后把这个地址拼上函数路径，填进电视：

```
https://<你的站点名>.netlify.app/.netlify/functions/danmu/libretv-local/
```

> 注意：一定要带最后的 `/`，少一个斜杠 App 就不发请求。

如果你已经有一个 Netlify 站点，记得在 `Site configuration → Access & security` 里把 **站点保护 / SSO** 关掉，否则会返回 401。

## 三、接口长什么样

```
<上址>/api/v2/search/episodes?anime=云初令&episode=1     → 返回 episodeId
<上址>/api/v2/comment/10002?format=json                  → 返回 count + comments[]
<上址>/api/logs                                          → 查最近请求日志（排障神器）
```

路径里的 `libretv-local` 就是令牌段，自己部署时可以改成任意字符串（环境变量 `TOKEN`，不配就默认 `libretv-local`）。

## 四、目录结构

```
tvbox-danmu-api/
├── netlify.toml                 # Netlify 构建配置（functions 目录 + esbuild 打包）
├── package.json                 # 运行依赖
├── public/index.html            # 访问根路径时的自检页
├── netlify/functions/danmu.mjs  # 适配层：裁前缀 / 补 charset / 规范 p 字段 / 缓存
├── .github/workflows/deploy.yml # 可选：配置密钥后推送即自动部署
└── danmu_api/                   # 弹幕核心（上游 danmu_api 工程，worker.js 为入口）
```

`danmu_api/` 是核心逻辑（搜索番剧、匹配剧集、抓取并格式化弹幕）；
所有平台适配都在 `netlify/functions/danmu.mjs` 里做，换平台只改这一层。

## 五、命令行部署

```powershell
npm install                             # 依赖要装在本目录，否则打包找不到包
netlify login                           # 浏览器授权一次
netlify sites:create --name my-danmu    # 首次建站
netlify deploy --prod --dir public       # 以后每次改完代码
```

## 六、自动部署（可选）

仓库带了 `.github/workflows/deploy.yml`，默认不会跑，因为没有密钥。要用的话：

1. 仓库 `Settings → Secrets and variables → Actions` 新建两个 Secret
   - `NETLIFY_AUTH_TOKEN`：Netlify 个人访问令牌（`User settings → Applications → Personal access tokens`）
   - `NETLIFY_SITE_ID`：Netlify 站点设置里的 Project ID
2. 之后推到 `main` 就自动部署，也可在 `Actions` 页手动触发

公开仓库里**不内置任何密钥**，所以你需要用自己的。

## 七、踩过的坑（重要，别再踩）

1. **电视端地址必须带结尾斜杠**，且是完整绝对地址。少一个 `/`，App 里 `getDanmuUrl danmu:` 会是空，根本不发请求。
2. **响应头必须带 `charset=UTF-8`**，并去掉 `content-disposition`，否则电视读到 0 字节。
3. **弹幕 `p` 字段必须全是数字**：格式 `时间,模式,颜色,uid`。上游偶尔混入 `[youku]` 这类标签，电视解析会直接中断（表现为 `parsed count: 0`）。
4. **站点默认开 SSO 保护**时接口会 401 Login Redirect，需要在站点设置里关掉。
5. **`npm install` 会 prune 依赖**：目录里只有 `package.json` 没有 deps 时，装完会把已有 `node_modules` 清空；CLI 工具请装在另一个目录。
6. **`danmu_api/utils/local-redis-util.js` 的 `await import('redis')`** 会把 node 内置模块拉进 esbuild 导致打包失败，已改成动态拼接的写法绕过。
7. **单集弹幕约 1.4 MB、冷启动十几秒**，电视 App 可能等不及而读到 0 字节，此时会自动退回 App 内置的弹幕源（仍能显示弹幕）；函数里加了 10 分钟内存缓存。
8. **不能用设备上的 `curl` 判断平台通不通**：部分电视 CA 库异常，`curl https://www.baidu.com` 也返回 `000`，但 App 的 Java 网络栈能正常走 HTTPS。
9. **`.gitignore` 里不要写裸的 `functions/`**，它会连带排除 `netlify/functions`。
10. 已知不可用的免费平台：Vercel（DNS 污染）、Cloudflare Workers（污染）、腾讯云 EdgeOne Makers 默认域名 401、腾讯云 SCF（试用后可能计费）。

## 八、电视端怎么填、怎么排障

TVBox 弹幕版（如 `com.github.tvbox.osc.jun` 类二开）里的路径：
`设置 → 弹幕 开启 → 弹幕地址 自定义`，填入完整地址（带结尾 `/`），点确定。

日志速查（`adb logcat` 里搜 `echo-danmu`）：

| 日志 | 含义 |
| --- | --- |
| `getDanmuUrl danmu:` 为空 | 地址没生效（多半缺结尾 `/`） |
| `echo-danmu http code: 200, length: 0` | 接口通了但没读到内容（大包超时），会退回内置源 |
| `parsed count: 3926 / rendered initial 500` | 自定义接口正常，弹幕已渲染 |
| `parsed count: 0` 且从片头播放 | 真的解析失败（检查 `charset` 与 `p` 字段） |
| `parsed count: 0` 但从中途续播 | 正常现象，片头弹幕已过时间轴被过滤 |
| `source: inline xml length=...` | 已退回 App 内置弹幕源（仍能显示弹幕） |

## 九、别人或 AI 怎么用这个项目

**给普通人**：浏览器打开本页 → 点 **Deploy to Netlify** → 拿到自己的站点地址 → 按第二节把地址填进电视即可。

**直接让 AI（豆包 / ChatGPT / Claude 等）帮你做**，把下面这句话连同仓库地址一起发给它就行：

> 帮我部署 https://github.com/epson10/tvbox-danmu-api 到 Netlify，拿到站点域名后，告诉我 TVBox 弹幕地址应该填什么（要带结尾斜杠）。如果我在电视上拉不到弹幕，帮我按 README 的排障表查原因。

AI 会做的事：装依赖、跑 `netlify deploy`、拿站点域名、拼出 `<域名>/.netlify/functions/danmu/libretv-local/`，再指导你在电视里填。

**自己改代码/二次开发**：fork 本仓库，改 `netlify/functions/danmu.mjs`（平台适配）或 `danmu_api/`（弹幕核心），重新部署即可。

## 十、免费额度（Netlify Free）

- 函数调用：12.5 万次 / 月
- 带宽：100 GB / 月
- 构建：300 分钟 / 月
- 无试用期，长期有效，个人看剧完全够用。

## 十一、免责声明

- 本项目只做「电视客户端 ↔ 弹幕数据源」之间的接口适配，不存储任何视频内容，也不提供片源。
- 弹幕数据来自公开接口，请自行遵守所在地区法律法规及数据源的使用条款，不要用于商业分发。

## 十二、致谢

弹幕能力来自开源工程 `danmu_api`，本项目只做云端适配与电视端接入。
