import type { BrandConfig } from "@/lib/brands/types";

/**
 * FATT CHICKEN × SLIM PIG: content and questions moved from the claude.ai test page
 * (seedai-new-brands/fatt-chicken/index.html, artifact version 1797776736-6a6b, 20 Dec 2026) and its README.
 * Thai and Chinese labels were drafted by Claude and still need a native check.
 * The brand README marks the questions, selling points, storylines and reward as pending client sign-off (target 25 Dec 2026).
 */
export const FATT_CHICKEN: BrandConfig = {
  id: "fatt-chicken",
  displayName: "FATT CHICKEN × SLIM PIG",
  headerSub: "福鸡饭 · Siam Paragon 4F, Eatelier",
  rewardBadge: "10%",
  reward: {
    "summary": "10% off when you post on RedNote, min. spend ฿1,000 per bill",
    "minSpendThb": 1000,
    "discountPercent": 10
  },
  defaultUiLanguage: "zh",
  defaultPostLanguage: "zh",
  theme: {
    "bg": "#f6f3ec",
    "card": "#ffffff",
    "ink": "#16262b",
    "mute": "#5b6b6e",
    "line": "#e3ded2",
    "deep": "#16262b",
    "accent": "#a8452a",
    "accentSoft": "#f5ddd3",
    "done": "#7a5a1c"
  },
  cover: {
    "background": "#16262b",
    "badgeColor": "#a8452a",
    "badgeText": "FATT CHICKEN × SLIM PIG",
    "accentLine": "#ffd9a8",
    "footer": "福鸡饭 · Siam Paragon 4F",
    "fileName": "fatt-chicken-cover.jpg"
  },
  ui: {
    "zh": {
      "h1": "分享这一餐，享 9 折优惠",
      "sub": "回答几个小问题，再上传照片，我们帮你写好小红书笔记。",
      "rewardLine": "在小红书发布评价即可享受 · 单笔消费满 ฿1,000",
      "steps": [
        "关于你",
        "你的感受",
        "上传照片",
        "你的笔记"
      ],
      "one": "单选",
      "many": "可多选",
      "next": "下一步",
      "back": "上一步",
      "otherCountry": "其他国家/地区…",
      "q4": "你是怎么知道我们的？",
      "q5": "你来自哪里？",
      "q6": "你今天消费了多少？",
      "q1": "今天这一餐，你最喜欢什么？",
      "q2": "你最推荐哪道菜？",
      "q3": "用你自己的话说说，哪里让你喜欢",
      "q3Hint": "说说你推荐的菜，或者最让你印象深刻的地方。至少 10 个字。",
      "q3Placeholder": "例如：鸡肉很嫩，鸡饭很香，蘸酱也很好吃……",
      "words": "字",
      "q7": "上传 1 到 5 张照片",
      "q7Hint": "可以拍菜、饮品或店里环境。第一张会做成封面。",
      "addPhotos": "点这里添加照片",
      "addPhotosSub": "JPG、PNG 或 WebP",
      "coverTag": "封面",
      "q8": "今天是哪位店员为你服务？",
      "q8Hint": "选填",
      "q8Placeholder": "店员名字",
      "postLanguage": "笔记语言",
      "generate": "帮我写笔记",
      "needAnswer": "请回答这个问题。",
      "needPhoto": "请至少上传 1 张照片。",
      "maxPhotos": "最多可以上传 5 张照片。",
      "writing": "正在写你的笔记……大约需要一分钟。",
      "copy": "复制笔记",
      "copied": "已复制",
      "again": "换一版",
      "saveCover": "保存封面",
      "openRednote": "打开小红书",
      "howTitle": "怎么领 9 折优惠",
      "redeem1": "复制笔记，保存封面图。",
      "redeem2": "在小红书发布，记得带上你的照片。",
      "redeem3": "把已发布的笔记给店员看，即可享受 9 折（单笔消费满 ฿1,000）。",
      "editAnswers": "修改我的回答",
      "fail": "写的时候出了点问题，请再试一次。",
      "limit": "尝试太频繁了，请稍等一下再试。",
      "coverNote": "临时封面样式，正式的封面模板还在设计中。",
      "saved": "已保存",
      "longPressToSave": "长按封面图即可保存。",
      "removePhoto": "删除照片",
      "redeemCode": "你的核对码",
      "redeemCodeHint": "把这个核对码和已发布的笔记一起给店员看。",
      "notSaved": "笔记已经写好，但没有保存成功。请直接把已发布的笔记给店员看，店员会帮你处理。"
    },
    "en": {
      "h1": "Share your meal, get 10% off",
      "sub": "Answer a few quick questions and add your photos. We'll write your RedNote post for you.",
      "rewardLine": "off your bill when you post on RedNote · min. spend ฿1,000 per bill",
      "steps": [
        "About you",
        "Your thoughts",
        "Photos",
        "Your post"
      ],
      "one": "Pick one",
      "many": "Pick as many as you like",
      "next": "Next",
      "back": "Back",
      "otherCountry": "Other country…",
      "q4": "How do you know about us?",
      "q5": "Where are you from?",
      "q6": "How much did you spend today?",
      "q1": "What do you like the most about your experience today?",
      "q2": "What is your most recommended dish?",
      "q3": "Tell us in your own words what you enjoyed",
      "q3Hint": "Describe the dishes you recommend, or anything that impressed you. At least 10 words.",
      "q3Placeholder": "e.g. The chicken was really tender and the rice smelled amazing…",
      "words": "words",
      "q7": "Upload 1 to 5 photos",
      "q7Hint": "Food, drinks or the restaurant. The first photo becomes your cover.",
      "addPhotos": "Tap to add photos",
      "addPhotosSub": "JPG, PNG or WebP",
      "coverTag": "Cover",
      "q8": "Which staff member served you?",
      "q8Hint": "Optional",
      "q8Placeholder": "Staff name",
      "postLanguage": "Post language",
      "generate": "Write my post",
      "needAnswer": "Please answer this question.",
      "needPhoto": "Please add at least 1 photo.",
      "maxPhotos": "You can add up to 5 photos.",
      "writing": "Writing your post… this can take up to a minute.",
      "copy": "Copy post",
      "copied": "Copied",
      "again": "Write another version",
      "saveCover": "Save cover",
      "openRednote": "Open RedNote",
      "howTitle": "How to get 10% off",
      "redeem1": "Copy the post and save the cover.",
      "redeem2": "Post it on RedNote with your photos.",
      "redeem3": "Show the published post to our staff to get 10% off your bill (min. spend ฿1,000).",
      "editAnswers": "Change my answers",
      "fail": "Something went wrong while writing. Please try again.",
      "limit": "Too many tries at once. Please wait a moment and try again.",
      "coverNote": "Temporary cover style. The final cover templates are still being designed.",
      "saved": "Saved",
      "longPressToSave": "Long-press the cover to save it.",
      "removePhoto": "Remove photo",
      "redeemCode": "Your code",
      "redeemCodeHint": "Show this code to our staff together with your published post.",
      "notSaved": "Your post is ready, but we could not save it. Show the published post to our staff and they will help you."
    },
    "th": {
      "h1": "แชร์มื้อนี้ รับส่วนลด 10%",
      "sub": "ตอบคำถามสั้นๆ และเพิ่มรูปของคุณ แล้วเราจะเขียนโพสต์ RedNote ให้คุณ",
      "rewardLine": "เมื่อโพสต์รีวิวบน RedNote · ยอดขั้นต่ำ ฿1,000 ต่อบิล",
      "steps": [
        "เกี่ยวกับคุณ",
        "ความรู้สึก",
        "รูปภาพ",
        "โพสต์ของคุณ"
      ],
      "one": "เลือก 1 ข้อ",
      "many": "เลือกได้หลายข้อ",
      "next": "ถัดไป",
      "back": "ย้อนกลับ",
      "otherCountry": "ประเทศอื่น…",
      "q4": "คุณรู้จักร้านเราจากที่ไหน",
      "q5": "คุณมาจากที่ไหน",
      "q6": "วันนี้คุณใช้จ่ายเท่าไร",
      "q1": "วันนี้คุณชอบอะไรที่สุด",
      "q2": "เมนูที่คุณแนะนำที่สุดคืออะไร",
      "q3": "เล่าด้วยคำพูดของคุณเองว่าชอบอะไร",
      "q3Hint": "เล่าถึงเมนูที่แนะนำ หรือสิ่งที่ประทับใจ อย่างน้อย 10 คำ",
      "q3Placeholder": "เช่น ไก่นุ่มมาก ข้าวหอม น้ำจิ้มอร่อย…",
      "words": "คำ",
      "q7": "อัปโหลดรูป 1 ถึง 5 รูป",
      "q7Hint": "อาหาร เครื่องดื่ม หรือบรรยากาศร้าน รูปแรกจะเป็นปก",
      "addPhotos": "แตะเพื่อเพิ่มรูป",
      "addPhotosSub": "JPG, PNG หรือ WebP",
      "coverTag": "ปก",
      "q8": "พนักงานคนไหนดูแลคุณ",
      "q8Hint": "ไม่บังคับ",
      "q8Placeholder": "ชื่อพนักงาน",
      "postLanguage": "ภาษาของโพสต์",
      "generate": "เขียนโพสต์ให้ฉัน",
      "needAnswer": "กรุณาตอบคำถามนี้",
      "needPhoto": "กรุณาเพิ่มรูปอย่างน้อย 1 รูป",
      "maxPhotos": "เพิ่มได้สูงสุด 5 รูป",
      "writing": "กำลังเขียนโพสต์… อาจใช้เวลาถึง 1 นาที",
      "copy": "คัดลอกโพสต์",
      "copied": "คัดลอกแล้ว",
      "again": "เขียนอีกแบบ",
      "saveCover": "บันทึกปก",
      "openRednote": "เปิด RedNote",
      "howTitle": "วิธีรับส่วนลด 10%",
      "redeem1": "คัดลอกโพสต์และบันทึกรูปปก",
      "redeem2": "โพสต์บน RedNote พร้อมรูปของคุณ",
      "redeem3": "แสดงโพสต์ที่เผยแพร่แล้วให้พนักงานดู เพื่อรับส่วนลด 10% (ยอดขั้นต่ำ ฿1,000)",
      "editAnswers": "แก้ไขคำตอบ",
      "fail": "เกิดข้อผิดพลาดระหว่างเขียน กรุณาลองอีกครั้ง",
      "limit": "ลองบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่",
      "coverNote": "ปกแบบชั่วคราว เทมเพลตปกจริงยังอยู่ระหว่างออกแบบ",
      "saved": "บันทึกแล้ว",
      "longPressToSave": "กดค้างที่รูปปกเพื่อบันทึก",
      "removePhoto": "ลบรูป",
      "redeemCode": "รหัสของคุณ",
      "redeemCodeHint": "แสดงรหัสนี้ให้พนักงานดูพร้อมกับโพสต์ที่เผยแพร่แล้ว",
      "notSaved": "โพสต์ของคุณพร้อมแล้ว แต่ระบบบันทึกไม่สำเร็จ กรุณาแสดงโพสต์ที่เผยแพร่แล้วให้พนักงานดู"
    }
  },
  q1: [
    {
      "en": "Tender Hainanese chicken",
      "th": "ไก่ไหหลำเนื้อนุ่ม",
      "zh": "鸡肉鲜嫩的海南鸡"
    },
    {
      "en": "Fragrant chicken rice",
      "th": "ข้าวมันไก่หอม",
      "zh": "喷香的鸡饭"
    },
    {
      "en": "Easy ordering with a Chinese menu",
      "th": "มีเมนูภาษาจีน สั่งง่าย",
      "zh": "有中文菜单，点餐方便"
    },
    {
      "en": "Authentic Singaporean and Hong Kong flavours",
      "th": "รสชาติสิงคโปร์และฮ่องกงแท้ๆ",
      "zh": "地道的新加坡和港式风味"
    },
    {
      "en": "Great for sharing with family and friends",
      "th": "เหมาะกับการแชร์กับครอบครัวและเพื่อน",
      "zh": "适合和家人朋友一起分享"
    },
    {
      "en": "Friendly and attentive staff",
      "th": "พนักงานเป็นมิตรและใส่ใจ",
      "zh": "店员亲切又周到"
    },
    {
      "en": "Convenient location inside Siam Paragon",
      "th": "ทำเลสะดวกในสยามพารากอน",
      "zh": "就在 Siam Paragon 里，位置方便"
    },
    {
      "en": "Good value for money",
      "th": "คุ้มค่า",
      "zh": "性价比高"
    }
  ],
  q2: [
    {
      "en": "Hainanese Poached Chicken Rice",
      "th": "ข้าวมันไก่สิงคโปร์",
      "zh": "海南白切鸡饭",
      "promptZh": "海南白切鸡饭"
    },
    {
      "en": "Hainanese Fried Chicken Rice",
      "th": "ข้าวมันไก่ทอด",
      "zh": "海南炸鸡饭",
      "promptZh": "海南炸鸡饭"
    },
    {
      "en": "Bak Kut Teh",
      "th": "บักกุ๊ดเต๋",
      "zh": "肉骨茶",
      "promptZh": "肉骨茶"
    },
    {
      "en": "Hong Kong Crispy Roast Pork",
      "th": "หมูกรอบฮ่องกง",
      "zh": "港式脆皮烧肉",
      "promptZh": "港式脆皮烧肉"
    },
    {
      "en": "Hong Kong Honey Char Siu",
      "th": "หมูแดงฮ่องกง",
      "zh": "港式蜜汁叉烧",
      "promptZh": "港式蜜汁叉烧"
    },
    {
      "en": "Soy Sauce Chicken with Rice",
      "th": "ไก่ซีอิ๊วฮ่องกงกับข้าว",
      "zh": "豉油鸡饭",
      "promptZh": "豉油鸡饭"
    },
    {
      "en": "Chicken Claypot Rice",
      "th": "ข้าวอบหม้อดินไก่หมัก",
      "zh": "鸡肉煲仔饭",
      "promptZh": "鸡肉煲仔饭"
    },
    {
      "en": "Others",
      "th": "อื่นๆ",
      "zh": "其他"
    }
  ],
  q4: [
    {
      "en": "Google Maps",
      "th": "Google Maps",
      "zh": "Google Maps"
    },
    {
      "en": "RedNote",
      "th": "RedNote (เสี่ยวหงซู)",
      "zh": "小红书"
    },
    {
      "en": "Dianping",
      "th": "Dianping",
      "zh": "大众点评"
    },
    {
      "en": "Instagram",
      "th": "Instagram",
      "zh": "Instagram"
    },
    {
      "en": "Facebook",
      "th": "Facebook",
      "zh": "Facebook"
    },
    {
      "en": "TikTok / Douyin",
      "th": "TikTok / Douyin",
      "zh": "TikTok / 抖音"
    },
    {
      "en": "Friend recommendation",
      "th": "เพื่อนแนะนำ",
      "zh": "朋友推荐"
    },
    {
      "en": "Walk in",
      "th": "เดินผ่านมาเจอ",
      "zh": "路过进店"
    },
    {
      "en": "Others",
      "th": "อื่นๆ",
      "zh": "其他"
    }
  ],
  q5QuickPicks: [
    "TH",
    "SG",
    "MY",
    "CN",
    "HK",
    "TW"
  ],
  q5Others: [
    "AE",
    "AR",
    "AT",
    "AU",
    "BD",
    "BE",
    "BN",
    "BR",
    "CA",
    "CH",
    "CL",
    "CO",
    "CZ",
    "DE",
    "DK",
    "EG",
    "ES",
    "FI",
    "FR",
    "GB",
    "GR",
    "HU",
    "ID",
    "IE",
    "IL",
    "IN",
    "IR",
    "IT",
    "JP",
    "KH",
    "KR",
    "KZ",
    "LA",
    "LK",
    "MM",
    "MN",
    "MO",
    "MX",
    "NL",
    "NO",
    "NP",
    "NZ",
    "PH",
    "PK",
    "PL",
    "PT",
    "QA",
    "RO",
    "RU",
    "SA",
    "SE",
    "TR",
    "UA",
    "US",
    "VN",
    "ZA"
  ],
  q6: [
    "฿1–200",
    "฿200–400",
    "฿400–600",
    "฿600–800",
    "฿800–1,000",
    "฿1,000–1,200",
    "฿1,200–1,400",
    "฿1,400–1,600",
    "฿1,600–1,800",
    "฿1,800–2,000",
    "฿2,000+"
  ],
  q3MinWords: 10,
  q8MaxLength: 40,
  hashtags: {
    fixed: [
    "#福鸡饭",
    "#暹罗百丽宫"
  ],
    pool: [
    "#暹罗百丽宫美食攻略",
    "#fattchicken",
    "#港式脆皮烧肉",
    "#曼谷海南鸡饭",
    "#港式脆皮叉烧",
    "#海南鸡饭",
    "#海南香脆鸡扒",
    "#新加坡泰餐融合菜",
    "#酱油鸡",
    "#曼谷美食",
    "#肉骨茶",
    "#曼谷必吃",
    "#美食安利",
    "#曼谷必打卡",
    "#探店分享",
    "#宝藏餐厅分享",
    "#siamparagon",
    "#泰国旅游"
  ],
    pickFromPool: 6,
  },
  promptFacts: [
    "Name: Fatt Chicken x Slim Pig (Chinese name 福鸡饭). Fatt Chicken serves Singaporean Hainanese chicken rice; Slim Pig serves Hong Kong-style roast meats.",
    "Location: Siam Paragon, 4th floor, Zone Eatelier, Bangkok.",
    "Hero dishes (the signature and most popular dishes; feature the ones the guest picked first): Hainanese chicken rice (海南鸡饭), Hong Kong honey char siu (港式蜜汁叉烧), Hong Kong crispy roast pork (港式脆皮烧肉), Bak Kut Teh (肉骨茶), Singapore chilli crab (新加坡辣椒蟹).",
    "Selling points: signature Singaporean flavours (Hainanese chicken rice, tender chicken, fragrant rice and special dipping sauces); a wide variety of Asian dishes (Hainanese chicken rice, HK honey char siu, HK crispy roast pork, Bak Kut Teh and Singapore chilli crab); great value for money with generous portions and affordable lunch sets; convenient location on the 4th floor of Siam Paragon.",
    "Story angles you may use (pick the one that fits the guest best): a must-try Hainanese chicken rice at Siam Paragon; what to eat in Siam Paragon, the 4th-floor restaurants; this Siam Paragon restaurant is good value for money; the char siu and Hainanese chicken are a must-try; where to eat after shopping at Siam Paragon; craving Asian flavours after days of Thai food; homey Asian food on the 4th floor of Siam Paragon; a Chinese menu that makes ordering easy.",
    "Search keywords to work in naturally (Chinese posts). Main: 暹罗百丽宫必吃, 暹罗百丽宫美食, 福鸡饭. Secondary, use at most one: 曼谷鸡饭, 曼谷必吃. Frame the restaurant as a Siam Paragon must-eat. Do not call it a Thai restaurant or its food Thai food."
  ],
  promptDoNot: [
    "Do not mention the chef, any awards, cooking shows, competitions or championships.",
    "Do not give a star rating, review count, ranking or price you were not told.",
    "Mention the Chinese menu only if the guest picked \"Easy ordering with a Chinese menu\".",
    "Do not call the char siu smoky, charcoal-grilled or perfectly caramelised. Do not call the chicken melt-in-your-mouth or the most tender in Bangkok.",
    "Do not promise no queue, no waiting or instant service.",
    "Do not call the food halal, pork-free or Muslim-friendly, and do not claim 100% authentic Singaporean or traditional Hong Kong flavours.",
    "Do not mention any dish the guest did not pick or describe. Do not invent experiences. Do not mention any discount or reward for posting.",
    "Do not include hashtags in the body; they are added separately."
  ],
};
