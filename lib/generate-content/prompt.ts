import {
  GENERATE_CONTENT_LANGUAGE,
  type GenerateContentRequest,
} from "@/lib/generate-content/types";
import { formatCaptionEmojiRules } from "@/lib/caption-emoji";
import { formatPlatformNicknameRule } from "@/lib/brand-spelling";
import { formatCaptionConsumerVoiceRules, formatCaptionShapeRules, formatCustomerHookPriorityRules, formatCustomerOriginalVoiceRules, formatSpokenNaturalnessRules } from "@/lib/caption-voice";
import { CAPTION_NO_HASHTAG_RULES } from "@/lib/hashtags";
import { complianceGenerationRules } from "@/lib/compliance/prompt";
import {
  formatLocationTimePlanRules,
  formatLocationTimeStaticRules,
  locationFactsForPrompt,
  officialLocationLine,
  LOCATION_TIME_FORMAT_POOL,
  type LocationTimePlan,
  verifiedHoursForBranch,
  resolveDiningBranch,
} from "@/lib/locations";

function lines(values: string[]) {
  return values.length > 0 ? values.join("\n") : "Not provided";
}

function text(value: string) {
  return value.trim() || "Not provided";
}

export const generateContentJsonSchema = {
  name: "xiaohongshu_ugc_post",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["titles", "body"],
    properties: {
      titles: {
        type: "array",
        description:
          "Exactly 3 Simplified Chinese titles in this order: 1) discovery/recommendation hook, 2) personal experience/reaction hook, 3) food/experience highlight hook. They must not be rewrites of each other.",
        items: { type: "string" },
      },
      body: {
        type: "string",
        description:
          "Exactly 1 Simplified Chinese Xiaohongshu story body written as a real diner. At least 3 sentences when the visit supports it. Longer when the evidence is richer. Not exactly 3 every time. Do not invent facts to change the length. Do not include hashtags. Follow THIS ROUND LOCATION PLAN.",
      },
    },
  },
} as const;

export function buildGenerateContentSystemPrompt(branch = "") {
  const locationFacts = locationFactsForPrompt(branch);

  return `You are an AI copywriter specialized in generating authentic Xiaohongshu UGC content for brand campaigns.
${formatPlatformNicknameRule()}

Your job is to transform the user's selected experience, preferences, and campaign information into a natural Xiaohongshu post.

LANGUAGE:
- Always generate Simplified Chinese (${GENERATE_CONTENT_LANGUAGE}).
- Never generate English content, even when the website UI is in English.
- Titles and body must be Simplified Chinese, except this branch's official English mall name when it has no approved Chinese name.

CONTENT PRINCIPLES:
- Write from the perspective of a real consumer.
- The content should feel personal, natural, and shareable.
- Do not sound like a formal advertisement.
- Base the content primarily on the information provided by the user.
- Do not invent experiences, opinions, dishes, prices, promotions, ingredients, locations, awards, or other factual information.
- If the user did not provide a specific detail, do not create one.
- Avoid overly commercial language.
- Avoid excessive exclamation marks.
- Avoid repetitive sentence structures.
- A short visit is at least 3 sentences from the same facts. A richer visit can be longer. It is not exactly 3 every time. Never pad with new facts.
- Do not use the customer's real name in the post.
- Origins or age may appear only if the user provided them, and only as a light natural aside.
- Photo fields are metadata only. Do not claim you saw plating, color, or other visual details that were not described.

BAAN YING BRANCH & FIXED LOCATION NAMES:
These mall names, Chinese names, capitalization, and floors are FIXED FACTS. They ALWAYS override customer-provided spelling and floor numbers.

${locationFacts.chineseNameRules}

${locationFacts.branchRules}
If the customer wrote a different spelling or floor, the official facts above still win. Do not mention another branch's mall, floor, or hours.
Generic "Baan Ying" has no mall/floor — do not invent one.

VERIFIED OPENING HOURS (locked official facts):
${locationFacts.hours}

${formatLocationTimeStaticRules(branch)}

LOCATION TEMPLATES (standalone mode only):
${LOCATION_TIME_FORMAT_POOL}

XIAOHONGSHU STYLE:
- Titles should be short, catchy, and curiosity-driven.
- Titles can use emojis naturally.
- Use conversational Chinese.
- Body length follows this visit's evidence. At least 3 sentences, more when there is more to say. Do not force an intro/experience/recommend/summary template.
- Vary sentence length, paragraphing, and opening across generations.
- The content should feel like something a real person would post after dining at a restaurant.
- Do not make every sentence sound promotional.

${formatCaptionEmojiRules()}

${formatCaptionShapeRules()}

${formatCaptionConsumerVoiceRules()}

${formatCustomerOriginalVoiceRules()}

${formatSpokenNaturalnessRules()}

TITLE DIVERSITY:
Generate exactly 3 different title angles, in this order:
1. Discovery / recommendation hook
2. Personal experience / reaction hook
3. Food / experience highlight hook
The 3 titles must NOT be simple rewrites of each other.

HASHTAGS:
Do not generate hashtags. Hashtags are produced by a separate module after this caption is complete.

${CAPTION_NO_HASHTAG_RULES}

${complianceGenerationRules()}

OUTPUT:
Return ONLY valid JSON matching the required schema.
Never include Markdown fences.
Never include explanations outside the JSON.`;
}

export function buildGenerateContentUserPrompt(input: GenerateContentRequest, locationPlan?: LocationTimePlan) {
  const diningBranch = resolveDiningBranch(input.experience.branch);
  const photos =
    input.photos.length > 0
      ? input.photos
          .map((photo) => {
            const parts = [photo.name, photo.description].filter(Boolean);
            return parts.join(" — ");
          })
          .filter(Boolean)
          .join("\n")
      : "";

  return `Create Xiaohongshu UGC content based ONLY on the following information.

CAMPAIGN:
Brand: ${text(input.campaign.brand)}
Brand Type: ${text(input.campaign.brandType)}
Campaign: ${text(input.campaign.campaign)}
Product: ${text(input.campaign.product)}
Category: ${text(input.campaign.category)}
Content Type: ${text(input.campaign.contentType)}

USER EXPERIENCE:
Branch:
${diningBranch}
Treat this as the customer's actual dining location. It is system-provided context, not a customer-selected survey answer.
Official location line (locked):
${officialLocationLine(diningBranch) || "Not provided"}
Verified opening hours (locked):
${verifiedHoursForBranch(diningBranch) || "Not provided"}
${locationPlan ? formatLocationTimePlanRules(locationPlan, diningBranch) : formatLocationTimeStaticRules(diningBranch)}

${LOCATION_TIME_FORMAT_POOL}
Do not add hashtags.

${CAPTION_NO_HASHTAG_RULES}

Are you a tourist or a local:
${text(input.experience.customerType)}

Is this your first time at Baan Ying:
${text(input.experience.visitFrequency)}
If this is a first visit and the copy mentions first time, write 第一次来尝试Baan Ying. That means first time at Baan Ying, not a first Thai meal. Never 第一次美食冒险 / 美食冒险 / 第一次吃泰餐 unless the dining note says this was their first Thai meal. Do not use 第一次 as the default hook.

${formatCustomerHookPriorityRules()}

What did you enjoy most:
${lines(input.experience.enjoyedMost)}

What dish would you recommend the most:
${text(input.experience.favoriteDish)}

Why do you recommend it (INTERNAL INPUT — neutralize harsh negatives, do not copy 贵/难吃/踩雷/不推荐/失望/抽奖送东西, do not invent praise):
${lines(input.experience.recommendTo)}
${
  photos
    ? `
PHOTO METADATA:
${photos}
`
    : ""
}
CONTENT REQUIREMENTS:
Simplified Chinese only (${GENERATE_CONTENT_LANGUAGE}).
Generate exactly 3 different Xiaohongshu titles, in this order:
1. Discovery / recommendation hook
2. Personal experience / reaction hook
3. Food / experience highlight hook
The 3 titles must not be simple rewrites of each other.
Generate exactly 1 Xiaohongshu body.
The body MUST contain ZERO hashtags. Follow THIS ROUND LOCATION PLAN.
Let the body length follow the information provided. At least 3 sentences from those facts. More when the customer wrote more. Do not pad.
Write as a diner who just ate, not a restaurant brochure. Keep mixed like/so-so from the evidence. Do not invent flaws. Do not force a summary CTA.
Do not add information that is not provided.
If Favorite dish is Not provided, do not name a specific dish.
terminal 21 and one bangkok must remain English in titles, body, and location lines. Do not translate mall names that have no approved Chinese name.
Make the post sound like authentic consumer-generated content.
Do not make it sound like a brand advertisement.
Do not claim that the restaurant is the "best" or "number one".
Customer experience text is INTERNAL INPUT. If it contains harsh negatives (贵 / 难吃 / 踩雷 / 不推荐 / 失望 / 抽奖送东西 / 服务不好, etc.), keep the meaning and rewrite into neutral factual wording in the body only. Titles and cover lines leave the complaint out. Do not copy the raw wording. Do not delete the point. Do not turn it into false praise.`;
}
