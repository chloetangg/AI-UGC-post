# /b 品牌页（Baan Ying 以外的新品牌）

新品牌的扫码页、AI 写笔记接口和员工核对都放在这几个新目录里，**不改、不读 Baan Ying 的代码和配置**（`lib/deployment`、`lib/branches`、`lib/brand`、`types/content.ts`、`/c/...`、`/api/generate` 都没动）。

| 路径 | 作用 |
| --- | --- |
| `lib/brands/<brand>.ts` | 品牌内容：卖点、故事线、Q1–Q8 三语选项、hashtag、关键词、优惠、AI 不能写的内容。从客户确认稿测试页迁过来 |
| `lib/brands/registry.ts` | 品牌列表；每个部署用 `BRAND_ID` 只开一个品牌 |
| `lib/brands/prompt.ts` | 写笔记的 prompt（照测试页 `buildPrompt()`），hashtag 由服务器按品牌规则挑 |
| `lib/brands/db.ts`、`submissions.ts` | MongoDB：`brand_submissions`（顾客回答 + 每一版笔记 + 核对码）、`brand_photos`（压缩后的照片）、`brand_redemptions`（员工核对记录） |
| `app/b/[brandId]` | 顾客页：关于你 → 你的感受 → 上传照片 → 你的笔记（封面、复制、保存、核对码） |
| `app/b/[brandId]/staff` | 员工核对页：输入 PIN 和顾客核对码，看笔记和照片，记录已核对 |
| `app/api/b/[brandId]/generate` | 服务端写笔记：跟 `/api/generate` 一样默认 ModelArk，`AI_PROVIDER=openai` 时走 OpenAI |
| `app/api/b/[brandId]/staff` | 员工查询 / 记录核对，需要 `BRAND_STAFF_PIN` |

## 环境变量（每个品牌一个 Vercel 项目，密码只放 Vercel / `.env.local`）

| 变量 | 值 |
| --- | --- |
| `BRAND_ID` | 品牌 id，如 `fatt-chicken`。不设时 `/b/...` 全部 404（Baan Ying 的部署就是这样） |
| `MONGODB_URI` | 这个品牌自己的数据库账号连接串 |
| `MONGODB_DB_NAME` | 只能是 `<brand>`、`<brand>-preview` 或 `<brand>-dev`，否则不写库 |
| `BRAND_STAFF_PIN` | 员工核对页的 PIN。不设时核对页查不到任何数据 |
| `AI_PROVIDER` / `MODELARK_API_KEY` / `MODELARK_MODEL` / `OPENAI_API_KEY` | 同 Baan Ying |

顾客二维码指向 `https://<品牌站>/b/<brand>`。根路径 `/` 仍然跳到 Baan Ying 的页面（没改那个文件），所以二维码要带 `/b/<brand>`。

注意：这个仓库是一套代码，品牌站上 `/c/...` 的 Baan Ying 页面也能打开。品牌站的 MongoDB 账号应该只给这个品牌的库权限，这样就算有人打开 Baan Ying 的页面也写不进 Baan Ying 的库。
