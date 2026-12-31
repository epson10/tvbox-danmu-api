# tvbox-danmu-api · 给电视用的弹幕云端接口

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/epson10/tvbox-danmu-api)

给 **电视端 TVBox（弹幕版）/ LibreTV** 用的弹幕中转服务。部署在 Netlify Functions 上，**电脑不用开机、路由器不用改任何配置**，电视自己联网就能拉到 B 站风格的弹幕。

> 只看一眼记住这一句：**电视设置里的「弹幕地址」填你自己部署后的根地址，且必须以 `/` 结尾。**

---

## ⚡ 先看这里：我怎么用上它

两条路，选一条就行。**不用改代码，也不用让你的电脑一直开着。**

### 路线 A｜自己动手（约 3 分钟）

1. 打开本页，点上面那个 **Deploy to Netlify** 按钮。
2. 用 GitHub 账号或邮箱注册/登录 Netlify（免费，不用信用卡），确认创建站点，其余全部默认值即可。
3. 部署完成后，Netlify 会给你一个站点域名，形如 `https://你的站点名.netlify.app`。
4. 打开电视里的 TVBox 弹幕版：**设置 → 弹幕 → 弹幕开启 → 弹幕地址 → 自定义**，填入：

   ```
   https://你的站点名.netlify.app/.netlify/functions/danmu/libretv-local/
   ```

   **结尾那个 `/` 必须有**，少一个斜杠 App 就不会发请求。
5. 回电视随便放一集，画面上方出现弹幕就成功了。

> TVBox 各二开版本的菜单位置略有差异，有的叫「弹幕设置」「弹幕接口」，认关键词「弹幕地址 / 自定义弹幕地址」即可。

### 路线 B｜让 AI 帮你做（连键盘都不用敲）

把下面这一段**整段复制**，连同仓库地址一起发给豆包 / ChatGPT / Claude / Copilot / Cursor 等任意 AI：

```text
帮我部署这个项目到 Netlify：https://github.com/epson10/tvbox-danmu-api
要求：
1. 先读仓库里的 README，用「Deploy to Netlify」一键部署或 netlify CLI 完成部署，拿到站点域名；
2. 告诉我 TVBox 弹幕版里「弹幕地址」应该填什么，必须是完整地址、带 .netlify/functions/danmu/libretv-local/ 且以 / 结尾；
3. 部署完给我一条可以直接访问的测试链接，确认接口返回 200；
4. 如果我在电视上拉不到弹幕，按 README 第八节的日志对照表帮我判断原因。
```

AI 能独立做完的部分：读代码、装依赖、跑 `netlify deploy`、拿域名、拼地址、写测试命令、按日志表排障、改代码重新部署。

**需要你本人点一下的两处（任何 AI 都绕不过去）：**

- 登录 Netlify（授权一次，涉及账号安全）；
- 在电视上用遥控器把弹幕地址粘进设置框。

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

## 九、三种人怎么用（普通人 / AI / 开发者）

### 9.1 普通人：只会点鼠标，也够用

| 步骤 | 做什么 | 大约耗时 |
| --- | --- | --- |
| 1 | 打开本页，点 **Deploy to Netlify** | 10 秒 |
| 2 | 登录 / 注册 Netlify（GitHub 账号最快），点确认部署 | 1 分钟 |
| 3 | 等进度条走完，复制站点域名 | 1~2 分钟 |
| 4 | 电视里填 `<域名>/.netlify/functions/danmu/libretv-local/`（带结尾 `/`） | 1 分钟 |
| 5 | 播放一集，画面出现弹幕即成功 | 即时 |

不用理解 Node.js、不用装软件、不用开电脑、不用动路由器，全程只在浏览器和电视遥控器上操作。

### 9.2 让 AI 代做：把这段话丢给它

```text
帮我部署这个项目到 Netlify：https://github.com/epson10/tvbox-danmu-api
要求：
1. 先读 README，用一键部署或 netlify CLI 完成部署，拿到站点域名；
2. 告诉我 TVBox 弹幕版「弹幕地址」该填什么，必须完整并以 / 结尾；
3. 给我一条测试链接并确认返回 200；
4. 如果电视上拉不到弹幕，按 README 第八节日志表帮我定位原因。
```

AI 会做的事：读懂仓库 → 装依赖 → 部署 → 拿域名 → 拼弹幕地址 → 出测试命令 → 出错时按日志表排查。

AI 做不了、必须你本人做的两件事：**登录 Netlify 授权**、**在电视遥控器上把地址粘进设置**。

如果 AI 说「找不到环境」「没有权限」，把这两句给它：

```text
环境：Windows，可使用 npm / netlify-cli（Node 18+）。
部署完成后请用 curl 访问 <域名>/.netlify/functions/danmu/libretv-local/api/logs 确认返回 200。
```

### 9.3 开发者：二次开发

```bash
git clone https://github.com/epson10/tvbox-danmu-api
cd tvbox-danmu-api
npm install
netlify deploy --prod --dir public
```

- 只想换弹幕数据源 / 加平台：改 `netlify/functions/danmu.mjs`（适配层，改这里最省事）。
- 想改搜索匹配、剧集抓取逻辑：改 `danmu_api/`（核心，`worker.js` 是入口）。
- 想改令牌段：Netlify 站点环境变量里配 `TOKEN`，不配就是 `libretv-local`。

## 十、常见问题（FAQ）

**Q：会花我的钱吗？**
不会。Netlify 免费计划没有试用期，个人看剧的调用量远低于额度（见第十一节）。部署只需要 Netlify 账号，不需要信用卡。

**Q：我的账号 / 电视会不安全吗？**
不需要你的 GitHub 密码给任何人；Netlify 授权走的是官方 OAuth，你随时可以在 Netlify 里撤销。项目本身不接收、不存储任何账号信息。

**Q：别人能用我的站点吗？**
能访问接口，但**没必要**——每个人自己点一次一键部署就有自己的站点，互不影响，也各自用自己的免费额度。

**Q：能换成我自己的域名吗？**
可以，Netlify 站点设置里加 Custom domain，然后把弹幕地址换成你的域名，路径部分不变。

**Q：为什么弹幕有时不出现？**
大包冷启动十几秒，电视可能等不及而退回内置弹幕源；重开一集、或多等一会儿通常就好。详见第七节第 7 条。

**Q：能只用于某个平台吗？**
能，路径里的 `libretv-local` 是令牌段，改 `TOKEN` 环境变量即可，但电视端填的地址要跟着改。

## 十一、免费额度（Netlify Free）

- 函数调用：12.5 万次 / 月
- 带宽：100 GB / 月
- 构建：300 分钟 / 月
- 无试用期，长期有效，个人看剧完全够用。

## 十二、免责声明

- 本项目只做「电视客户端 ↔ 弹幕数据源」之间的接口适配，不存储任何视频内容，也不提供片源。
- 弹幕数据来自公开接口，请自行遵守所在地区法律法规及数据源的使用条款，不要用于商业分发。

## 十三、致谢

弹幕能力来自开源工程 `danmu_api`，本项目只做云端适配与电视端接入。
