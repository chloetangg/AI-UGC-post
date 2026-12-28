# /b 品牌页（Baan Ying 以外的新品牌）

新品牌的扫码页、AI 写笔记接口和员工核对都放在这几个新目录里，**没有改 Baan Ying 的任何文件**（`lib/deployment`、`lib/branches`、`lib/brand`、`types/content.ts`、`/c/...`、`/api/generate` 都没动）。只引用了 Baan Ying 的界面组件（`components/`、`lib/publish/share.ts`、`lib/rednote-publish.ts`）和几个通用模块：`lib/modelark/*`、`lib/ai-provider.ts`、`lib/openai-*.ts`、`lib/compress-photo.ts`、`lib/fetch-with-backup.ts`、`lib/after-response.ts`。

| 路径 | 作用 |
| --- | --- |
| `lib/brands/<brand>.ts` | 品牌内容：卖点、故事线、Q1–Q8 三语选项、菜品理由、hashtag、关键词、优惠、AI 不能写的内容。照客户确认的 Onboarding Tracker sheet 填 |
| `lib/brands/registry.ts` | 品牌列表；每个部署用 `BRAND_ID` 只开一个品牌 |
| `lib/brands/prompt.ts` | 写笔记的 prompt（照测试页 `buildPrompt()`），hashtag 由服务器按品牌规则挑 |
| `lib/brands/post-rules.ts` | 每篇都要符合的规则：标题和封面第一行有地点 / 曼谷 / 泰餐；正文有店名、地点和 emoji。AI 漏了就由服务器补上。约三篇有一篇提到在哪里看到（按顾客 Q4 的答案，中文只写「小🍠」「网上推荐」这类说法） |
| `lib/brands/cover-glyphs.ts`、`app/b/[brandId]/cover.ts` | 封面：照 Grant 的 Canva 模板第 2、4、5、6、10、11 页，加一个只有照片的，共 7 个。在浏览器里画；服务器只传这几个字的字形，不用下载 5 MB 的字体 |
| `lib/brands/dianping.ts` | 大众点评店铺链接。发布页要先复制正文（不带 hashtag），才能打开店铺 |
| `app/b/[brandId]/` | 顾客页、隐私页、店员页。字体、布局和流程与 Baan Ying 相同，直接使用它的通用组件；每个品牌只换颜色（`theme.ts` 覆盖 `globals.css` 的颜色变量） |
| `lib/brands/db.ts`、`submissions.ts` | MongoDB：`brand_submissions`（顾客回答 + 每一版笔记 + 核对码）、`brand_photos`（压缩后的照片）、`brand_redemptions`（员工核对记录） |
| `lib/brands/privacy.ts` | 隐私说明三语文案（照 Baan Ying 隐私政策的结构，写明照片和笔记会保存、店员能看到） |
| `app/b/[brandId]` | 顾客页：一页问卷和照片 → 你的笔记（封面、可改标题和正文）→ 发布（小红书 / 大众点评、核对码）。「帮我写笔记」下方有隐私说明链接 |
| `app/b/[brandId]/privacy` | 隐私说明页，`?lang=zh|en|th`，在新标签页打开，不会清掉表单 |
| `app/b/[brandId]/staff` | 员工核对页：输入 PIN 和顾客核对码，看笔记和照片，记录已核对 |
| `app/api/b/[brandId]/generate` | 服务端写笔记：跟 `/api/generate` 一样默认 ModelArk，`AI_PROVIDER=openai` 时走 OpenAI |
| `app/api/b/[brandId]/staff` | 员工查询 / 记录核对，需要 `BRAND_STAFF_PIN` |

## 写笔记和保存的顺序

1. 浏览器给每位顾客生成一个 `submissionId`（重新生成时不变），每次点「帮我写笔记」生成一个 `requestId`。请求用 `fetchWithBackup` 发：20 秒没回来就再发一份同样的请求，60 秒放弃（跟 Baan Ying 的生成请求一样）。
2. 服务器在 AI 写的同时，按 `submissionId` 占一个核对码并存下回答。同一位顾客、同一份补发请求拿到的都是同一个码。
3. AI 写完就把笔记和核对码返回给顾客；照片和笔记在返回之后再写库（`runAfterResponse`）。照片 id 是 `<submissionId>:<序号>`，同一个 `requestId` 的笔记只存一次，所以补发的请求不会多存。
4. 数据库写失败不挡住顾客：占码失败时页面显示"没有保存成功"，请顾客直接给店员看笔记；占码成功但笔记没存上时，员工页会提示去看顾客手机上的笔记。

## 菜品理由

跟 Baan Ying 一样，每道推荐菜从 sheet 的理由里随机挑一条交给 AI。这不是顾客自己写的，所以每版笔记都存下用了哪几条（`posts[].dishReasons`）；跟顾客自己写的话矛盾时，prompt 要求以顾客的话为准。

## 部署（照根目录 README 2.2「加一家新店」）

- Vercel：每个品牌一个项目（如 `fatt-chicken`），生产分支 `live/<brand>`。共享变量（`MONGODB_URI` 的 Production / Preview、`MODELARK_API_KEY`）在团队 Shared 里 link。
- `npm run release` 只认识 Baan Ying 的店，品牌上线用 README 2.2 的手动做法：把 `main` 上的 commit 推到 `live/<brand>`。
- MongoDB Atlas：照 README 2.2 第 4 步，给 `baan-ying-preview` 加 `<brand>-preview` 的 readWrite，给 `baan-ying-local-dev` 加 `<brand>-dev` 的 readWrite；`baan-ying-live` 已有所有库的权限。

| 变量 | 值 |
| --- | --- |
| `BRAND_ID` | 品牌 id，如 `fatt-chicken`。全部环境。不设时 `/b/...` 全部 404（Baan Ying 的部署就是这样） |
| `MONGODB_URI` | 用 Shared 里的共享变量（Production = `baan-ying-live`，Preview = `baan-ying-preview`）；本机用 `baan-ying-local-dev` |
| `MONGODB_DB_NAME` | Production = `<brand>`，Preview = `<brand>-preview`，Development / 本机 = `<brand>-dev`。别的值一律不写库 |
| `BRAND_STAFF_PIN` | 员工核对页的 PIN。不设时核对页查不到任何数据 |
| `AI_PROVIDER` / `MODELARK_API_KEY` / `MODELARK_MODEL` / `OPENAI_API_KEY` | 同 Baan Ying |

顾客二维码指向 `https://<品牌站>/b/<brand>`。根路径 `/` 仍然跳到 Baan Ying 的页面（没改那个文件），所以二维码要带 `/b/<brand>`。

注意：这个仓库是一套代码，品牌站上 `/` 和 `/c/...` 的 Baan Ying 页面也能打开（没设 `DEPLOYMENT_ID` 时按 centralwOrld 处理），打开后会把 `qr_scan` 等事件写进品牌站的 `MONGODB_DB_NAME`。`baan-ying-live` 账号能写所有库，但库名由品牌项目的 `MONGODB_DB_NAME` 决定，所以写不到 Baan Ying 的库。

隐私说明里的保留期限（活动结束后 12 个月）和联系邮箱是照 Baan Ying 的隐私政策抄的，要客户确认。
