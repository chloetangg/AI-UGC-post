# /b 品牌页（Baan Ying 以外的新品牌）

页面流程、样式、封面和笔记规则照仓库根目录 README（Baan Ying）；每个品牌的题目、菜品、hashtag、优惠和语言选项照品牌自己的 README 和客户确认的 Onboarding Tracker sheet。**没有改 Baan Ying 的任何文件**，能直接用的组件和函数都直接引用。

## 顾客流程

1. 星级：1–5 星。1–2 星 → 意见必填 → 感谢页（请向店员出示），不生成笔记。3–5 星 → 问卷。
2. 问卷：Q1 喜欢什么、Q2 推荐菜、Q3 自己的话（至少 10 字）、Q4 怎么知道、Q6 消费、Q5 来自哪里、Q8 店员（选填）、笔记语言、Q7 照片 1–5 张。选「其他」和 ฿2,000+ 时要填内容。
3. 生成：一次请求写 3 个标题、正文、封面两行字；服务器按品牌规则加 5 个 hashtag。
4. POST：换封面、选标题、改正文、改 hashtag、重新生成。
5. SHARE：小红书（系统分享）或大众点评（复制后手动发），加上品牌 README 的领优惠步骤。

## 文件

| 路径 | 作用 |
| --- | --- |
| `lib/brands/<brand>.ts` | 品牌内容：题目三语选项、菜品理由、hashtag、优惠、品牌事实、AI 不能写的内容 |
| `lib/brands/registry.ts` | 品牌列表；每个部署用 `BRAND_ID` 只开一个品牌 |
| `lib/brands/prompt.ts` | 写笔记的 prompt |
| `lib/brands/post-rules.ts` | AI 写完后的检查，用 Baan Ying 的函数：标题和封面有 泰餐 / 曼谷 / 商场（或地区）、表情、怎么知道我们的（约三篇一次，不连续两次）、📍⏰ |
| `lib/brands/events.ts`、`submissions.ts`、`db.ts` | MongoDB，见下面 |
| `lib/brands/dianping.ts` | 大众点评店铺链接 |
| `app/b/[brandId]/` | 顾客页。每个品牌只换颜色（`theme.ts` 覆盖 `globals.css` 的颜色变量） |
| `app/api/b/[brandId]/generate`、`events` | 生成接口、事件接口 |
| `/api/compose-cover` | 封面直接用 Baan Ying 的 Cover Composer（封面 1–7，照照片数量显示） |

## MongoDB

集合名和 Baan Ying 一样，写在品牌自己的库里：`submissions`（顾客回答，一人一条）、`generations`（每一版笔记）、`analytics_events`（`qr_scan`、`rating_submitted`、`form_submit`、`generate`、`generation_complete` 和发布事件），以及 `analytics_daily`、`monthly_archives`。照片不存。写库失败不挡住顾客。

同一次点击补发的请求带同一个 `actionId`，所以只存一次。

## 和 Baan Ying 不同的地方（来自品牌 README）

- 问卷的标题、说明和输入框提示直接用 `lib/i18n.ts` 里 Baan Ying 的文字，只换店名；品牌文件只放选项。笔记语言这一题 Baan Ying 没有，来自品牌 README。
- 界面默认英文（和 Baan Ying 一样）；笔记语言可选中 / 英 / 泰（默认中文）。地点词、表情、怎么知道我们的这些检查只对中文笔记做。泰文笔记的封面用英文，因为 Cover Composer 的字体没有泰文。
- 第一张照片做封面（Baan Ying 由 AI 选）。
- 发布页有领优惠步骤和保存图片按钮。

## 部署（照根目录 README 2.2「加一家新店」）

- Vercel：每个品牌一个项目（如 `fatt-chicken`），生产分支 `live/<brand>`。共享变量（`MONGODB_URI` 的 Production / Preview、`MODELARK_API_KEY`）在团队 Shared 里 link。
- `npm run release` 只认识 Baan Ying 的店，品牌上线用 README 2.2 的手动做法：把 `main` 上的 commit 推到 `live/<brand>`。
- MongoDB Atlas：照 README 2.2 第 4 步，给 `baan-ying-preview` 加 `<brand>-preview` 的 readWrite，给 `baan-ying-local-dev` 加 `<brand>-dev` 的 readWrite；`baan-ying-live` 已有所有库的权限。

| 变量 | 值 |
| --- | --- |
| `BRAND_ID` | 品牌 id，如 `fatt-chicken`。全部环境。不设时 `/b/...` 全部 404（Baan Ying 的部署就是这样） |
| `MONGODB_URI` | 用 Shared 里的共享变量（Production = `baan-ying-live`，Preview = `baan-ying-preview`）；本机用 `baan-ying-local-dev` |
| `MONGODB_DB_NAME` | Production = `<brand>`，Preview = `<brand>-preview`，Development / 本机 = `<brand>-dev`。别的值一律不写库 |
| `AI_PROVIDER` / `MODELARK_API_KEY` / `MODELARK_MODEL` / `OPENAI_API_KEY` | 同 Baan Ying |

顾客二维码指向 `https://<品牌站>/b/<brand>`。根路径 `/` 仍然跳到 Baan Ying 的页面（没改那个文件），所以二维码要带 `/b/<brand>`。

注意：这个仓库是一套代码，品牌站上 `/` 和 `/c/...` 的 Baan Ying 页面也能打开（没设 `DEPLOYMENT_ID` 时按 centralwOrld 处理），打开后会把 `qr_scan` 等事件写进品牌站的 `MONGODB_DB_NAME`。`baan-ying-live` 账号能写所有库，但库名由品牌项目的 `MONGODB_DB_NAME` 决定，所以写不到 Baan Ying 的库。
