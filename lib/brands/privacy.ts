import type { UiLanguage } from "@/lib/brands/types";

/**
 * Privacy notice for the /b brand pages, in the same shape as the Baan Ying policy (lib/i18n.ts, privacy).
 * It differs where the brand pages differ: photos, answers and the post are stored so staff can check the reward.
 * The 12-month period and contact email are copied from the Baan Ying policy and still need the client's sign-off.
 */
export type BrandPrivacyText = {
  notice: string;
  noticeLink: string;
  noticeEnd: string;
  title: string;
  subtitle: string;
  sections: { title: string; body?: string; items?: string[] }[];
};

export const PRIVACY_CONTACT_EMAIL = "admin@trendplay.com.sg";

export function brandPrivacyText(lang: UiLanguage, brandName: string): BrandPrivacyText {
  const email = PRIVACY_CONTACT_EMAIL;
  if (lang === "zh") {
    return {
      notice: "点「帮我写笔记」即表示你同意我们按照",
      noticeLink: "隐私说明",
      noticeEnd: "使用你的回答和照片。",
      title: "隐私说明",
      subtitle: `${brandName} 小红书活动如何使用你的信息`,
      sections: [
        {
          title: "我们收集什么",
          body: "你是怎么知道我们的、来自哪里、本次消费金额、喜欢的地方、推荐的菜、你自己写的用餐感受、为你服务的店员名字（选填），以及你上传的用餐照片。我们也会保存为你写好的笔记和你的核对码。",
        },
        {
          title: "我们为什么收集",
          items: ["通过 AI 为你写小红书笔记；", "让店员核对你发布的笔记，为你提供优惠；", "了解本次活动的效果。"],
        },
        { title: "", body: "我们不会把这些信息用于营销用途。" },
        {
          title: "你的信息如何被处理",
          items: [
            "你的回答和照片会发送给我们的 AI 生成服务，用于写你的笔记。",
            "你的回答、照片和笔记会保存在我们的数据库里。店员输入你的核对码后，可以看到你的笔记和照片，用来核对优惠。",
            "这些数据最多保留到活动结束后 12 个月，之后会被删除或匿名化处理。",
          ],
        },
        {
          title: "你的数据会传输到哪里",
          body: "部分信息可能会由泰国境外的服务商处理（包括我们使用的 AI 生成服务和数据库服务）。在这种情况下，我们会采取相应措施，确保你的数据获得泰国《个人数据保护法》（PDPA）所要求的同等保护水平。",
        },
        {
          title: "你的权利",
          body: `根据泰国 PDPA，你有权随时查阅、更正、删除你的个人数据，或撤回你的同意。如需行使上述权利，请联系我们：${email}。`,
        },
        { title: "参与资格", body: "本活动仅面向 18 岁及以上人士。" },
      ],
    };
  }
  if (lang === "th") {
    return {
      notice: "เมื่อแตะ「เขียนโพสต์ให้ฉัน」แสดงว่าคุณยอมรับการใช้ข้อมูลตาม",
      noticeLink: "ประกาศความเป็นส่วนตัว",
      noticeEnd: "",
      title: "ประกาศความเป็นส่วนตัว",
      subtitle: `แคมเปญ RedNote ของ ${brandName} ใช้ข้อมูลของคุณอย่างไร`,
      sections: [
        {
          title: "ข้อมูลที่เราเก็บ",
          body: "คุณรู้จักร้านจากที่ไหน ประเทศที่คุณมา ยอดใช้จ่ายครั้งนี้ สิ่งที่คุณชอบ เมนูที่แนะนำ ความรู้สึกที่คุณเขียนเอง ชื่อพนักงานที่ดูแลคุณ (ไม่บังคับ) และรูปที่คุณอัปโหลด เรายังเก็บโพสต์ที่เขียนให้คุณและรหัสของคุณด้วย",
        },
        {
          title: "ทำไมเราถึงเก็บข้อมูล",
          items: [
            "เพื่อเขียนโพสต์ RedNote ให้คุณด้วย AI",
            "เพื่อให้พนักงานตรวจสอบโพสต์ที่คุณเผยแพร่และให้ส่วนลดแก่คุณ",
            "เพื่อเข้าใจผลลัพธ์ของแคมเปญนี้",
          ],
        },
        { title: "", body: "เราไม่ได้ใช้ข้อมูลนี้เพื่อการตลาด" },
        {
          title: "ข้อมูลของคุณถูกประมวลผลอย่างไร",
          items: [
            "คำตอบและรูปของคุณจะถูกส่งไปยังบริการสร้างเนื้อหาด้วย AI เพื่อเขียนโพสต์ของคุณ",
            "คำตอบ รูป และโพสต์ของคุณจะถูกเก็บในฐานข้อมูลของเรา เมื่อพนักงานกรอกรหัสของคุณ จะเห็นโพสต์และรูปของคุณเพื่อตรวจสอบส่วนลด",
            "ข้อมูลนี้จะเก็บไว้นานสุด 12 เดือนหลังแคมเปญสิ้นสุด จากนั้นจะถูกลบหรือทำให้ระบุตัวตนไม่ได้",
          ],
        },
        {
          title: "ข้อมูลไปที่ไหน",
          body: "ข้อมูลบางส่วนอาจถูกประมวลผลโดยผู้ให้บริการที่อยู่นอกประเทศไทย (รวมถึงบริการสร้างเนื้อหาด้วย AI และบริการฐานข้อมูล) เมื่อเป็นเช่นนั้น เราจะดำเนินการเพื่อให้ข้อมูลของคุณได้รับการคุ้มครองในระดับที่เทียบเท่ากับที่ PDPA ของไทยกำหนด",
        },
        {
          title: "สิทธิของคุณ",
          body: `ตาม PDPA ของไทย คุณมีสิทธิเข้าถึง แก้ไข ลบ หรือถอนความยินยอมในการประมวลผลข้อมูลส่วนบุคคลได้ทุกเมื่อ กรุณาติดต่อเราที่ ${email}`,
        },
        { title: "คุณสมบัติผู้เข้าร่วม", body: "แคมเปญนี้สำหรับผู้มีอายุ 18 ปีขึ้นไป" },
      ],
    };
  }
  return {
    notice: "By tapping “Write my post” you agree that we use your answers and photos as described in our",
    noticeLink: "privacy notice",
    noticeEnd: ".",
    title: "Privacy notice",
    subtitle: `How the ${brandName} RedNote campaign uses your information`,
    sections: [
      {
        title: "What we collect",
        body: "How you heard about us, where you are from, how much you spent, what you liked, the dishes you recommend, your own words about the meal, the staff member who served you (optional), and the photos you upload. We also keep the post written for you and your code.",
      },
      {
        title: "Why we collect it",
        items: [
          "To write your RedNote post with AI;",
          "So our staff can check your published post and give you the offer;",
          "To understand how this campaign is doing.",
        ],
      },
      { title: "", body: "We do not use this information for marketing." },
      {
        title: "How your information is processed",
        items: [
          "Your answers and photos are sent to our AI writing service to write your post.",
          "Your answers, photos and post are stored in our database. When staff enter your code, they see your post and photos so they can check the offer.",
          "This data is kept for up to 12 months after the campaign ends, then deleted or anonymized.",
        ],
      },
      {
        title: "Where your data goes",
        body: "Some of your information may be processed by service providers outside Thailand (including our AI writing service and our database service). Where this happens, we take steps to give your data a comparable level of protection as required under Thailand's Personal Data Protection Act (PDPA).",
      },
      {
        title: "Your rights",
        body: `Under Thailand's PDPA, you can ask to access, correct or delete your personal data, or withdraw your consent, at any time. Contact us at ${email}.`,
      },
      { title: "Eligibility", body: "This campaign is for participants aged 18 and above." },
    ],
  };
}
