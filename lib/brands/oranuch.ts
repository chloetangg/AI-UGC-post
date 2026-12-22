import type { BrandConfig } from "@/lib/brands/types";

/**
 * ORANUCH: content and questions moved from the claude.ai test page
 * (seedai-new-brands/oranuch/index.html, artifact version 1797776693-45b6, 20 Dec 2026) and its README.
 * Thai and Chinese labels were drafted by Claude and still need a native check.
 * The brand README marks the ฿100 reward as pending final client confirmation; storyline 4 (celebrity) is left out because no source names the celebrity.
 */
export const ORANUCH: BrandConfig = {
  id: "oranuch",
  displayName: "ORANUCH",
  headerSub: "Thai Dining · BTS Asok, Bangkok",
  rewardBadge: "฿100",
  reward: {
    "summary": "฿100 off when you post on RedNote, min. spend ฿1,000 per bill",
    "minSpendThb": 1000,
    "discountThb": 100
  },
  defaultUiLanguage: "zh",
  defaultPostLanguage: "zh",
  theme: {
    "bg": "#f4f1e4",
    "card": "#ffffff",
    "ink": "#18291d",
    "mute": "#56685a",
    "line": "#e0dccb",
    "deep": "#1c3a26",
    "accent": "#b5561b",
    "accentSoft": "#f7e1cc",
    "done": "#6f8f35"
  },
  cover: {
    "background": "#1c3a26",
    "badgeColor": "#b5561b",
    "badgeText": "ORANUCH",
    "accentLine": "#ffd9a8",
    "footer": "Oranuch · BTS Asok, Bangkok",
    "fileName": "oranuch-cover.jpg"
  },
  ui: {
    "zh": {
      "h1": "分享这一餐，立减 ฿100",
      "sub": "回答几个小问题，再上传照片，我们帮你写好小红书笔记。",
      "rewardLine": "在小红书发布评价即可立减 · 单笔消费满 ฿1,000",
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
      "q3Placeholder": "例如：咖喱蟹很香浓，花园环境也很美……",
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
      "howTitle": "怎么领 ฿100 优惠",
      "redeem1": "复制笔记，保存封面图。",
      "redeem2": "在小红书发布，记得带上你的照片。",
      "redeem3": "把已发布的笔记给店员看，即可立减 ฿100（单笔消费满 ฿1,000）。",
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
      "h1": "Share your meal, get ฿100 off",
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
      "q3Placeholder": "e.g. The crab curry was rich and fragrant, and the garden was so pretty…",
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
      "howTitle": "How to get ฿100 off",
      "redeem1": "Copy the post and save the cover.",
      "redeem2": "Post it on RedNote with your photos.",
      "redeem3": "Show the published post to our staff to get ฿100 off your bill (min. spend ฿1,000 per bill).",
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
      "h1": "แชร์มื้อนี้ รับส่วนลด ฿100",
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
      "q3Placeholder": "เช่น แกงปูเข้มข้นหอมมาก สวนสวยร่มรื่น…",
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
      "howTitle": "วิธีรับส่วนลด ฿100",
      "redeem1": "คัดลอกโพสต์และบันทึกรูปปก",
      "redeem2": "โพสต์บน RedNote พร้อมรูปของคุณ",
      "redeem3": "แสดงโพสต์ที่เผยแพร่แล้วให้พนักงานดู เพื่อรับส่วนลด ฿100 (ยอดขั้นต่ำ ฿1,000 ต่อบิล)",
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
      "en": "The lush, tropical garden setting",
      "th": "สวนร่มรื่นแบบทรอปิคัล",
      "zh": "热带花园般的绿意环境"
    },
    {
      "en": "Relaxed dining atmosphere",
      "th": "บรรยากาศสบายๆ ผ่อนคลาย",
      "zh": "轻松惬意的用餐氛围"
    },
    {
      "en": "Home-style Thai flavours",
      "th": "รสชาติไทยแบบโฮมเมด",
      "zh": "家常泰式风味"
    },
    {
      "en": "Authentic Thai food, very delicious",
      "th": "อาหารไทยแท้ อร่อยมาก",
      "zh": "正宗泰国菜，非常好吃"
    },
    {
      "en": "Photo-worthy dishes and garden corners",
      "th": "อาหารและมุมสวนสวย ถ่ายรูปสวย",
      "zh": "菜品和花园角落都很出片"
    },
    {
      "en": "The warm, attentive service",
      "th": "บริการอบอุ่นและใส่ใจ",
      "zh": "热情周到的服务"
    },
    {
      "en": "The convenient location near BTS Asok",
      "th": "ทำเลสะดวก ใกล้ BTS อโศก",
      "zh": "位置方便，靠近 BTS Asok"
    },
    {
      "en": "Great for gatherings",
      "th": "เหมาะกับการรวมตัวสังสรรค์",
      "zh": "适合聚会"
    }
  ],
  q2: [
    {
      "en": "Oranuch Roasted Chicken (Whole)",
      "th": "ไก่อบ Oranuch (ทั้งตัว)",
      "zh": "Oranuch 招牌烤鸡（整只）",
      "promptZh": "Oranuch 招牌烤鸡（整只）"
    },
    {
      "en": "Oranuch Signature Papaya Salad",
      "th": "ส้มตำสูตรพิเศษ Oranuch",
      "zh": "Oranuch 招牌青木瓜沙拉",
      "promptZh": "Oranuch 招牌青木瓜沙拉"
    },
    {
      "en": "Tom Yum River Prawn",
      "th": "ต้มยำกุ้งแม่น้ำ",
      "zh": "冬阴功河虾",
      "promptZh": "冬阴功河虾"
    },
    {
      "en": "Grilled Ribeye with Sticky Rice & Cheese",
      "th": "ริบอายย่าง ข้าวเหนียว และชีส",
      "zh": "烤肋眼牛排配糯米饭和芝士",
      "promptZh": "烤肋眼牛排配糯米饭和芝士"
    },
    {
      "en": "Crab Meat in Egg Curry",
      "th": "เนื้อปูผัดผงกะหรี่",
      "zh": "咖喱炒蟹肉",
      "promptZh": "咖喱炒蟹肉"
    },
    {
      "en": "Running-Yolk Crab Omelette with Spicy and Sour Sauce",
      "th": "ไข่ข้นปูไข่แดงเยิ้ม ราดซอสเปรี้ยวเผ็ด",
      "zh": "流心蟹肉煎蛋配酸辣酱",
      "promptZh": "流心蟹肉煎蛋配酸辣酱"
    },
    {
      "en": "Pork & Shrimp in Plum Soup",
      "th": "ต้มบ๊วยหมูและกุ้ง",
      "zh": "酸梅猪肉鲜虾汤",
      "promptZh": "酸梅猪肉鲜虾汤"
    },
    {
      "en": "Mango Sticky Rice",
      "th": "ข้าวเหนียวมะม่วง",
      "zh": "芒果糯米饭",
      "promptZh": "芒果糯米饭"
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
    "#Oranuch曼谷"
  ],
    pool: [
    "#OranuchThaiDining",
    "#冬阴功汤",
    "#曼谷氛围感餐厅",
    "#泰国菜",
    "#曼谷必吃",
    "#曼谷美食",
    "#森系餐厅",
    "#氛围感餐厅",
    "#泰式料理",
    "#曼谷泰餐",
    "#Asok区美食",
    "#泰国旅游",
    "#芒果糯米饭",
    "#曼谷Asok",
    "#曼谷漂亮饭",
    "#曼谷素坤逸",
    "#蟹肉咖喱",
    "#曼谷旅游",
    "#泰式烤鸡",
    "#泰国旅游攻略"
  ],
    pickFromPool: 7,
  },
  promptFacts: [
    "Name: Oranuch (also written Oranuch Thai Dining). A Thai restaurant in a lush garden setting, a short walk from BTS Asok on Sukhumvit, Bangkok.",
    "Hero dishes (feature only the ones the guest picked or described): Oranuch roast chicken (泰式烤鸡), crab curry (咖喱蟹肉 / yellow curry crab), Oranuch signature papaya salad (青木瓜沙拉), tom yum river prawn (冬阴功河虾), mango sticky rice (芒果糯米饭).",
    "Selling points: authentic Thai flavours with a refined, contemporary touch; premium-quality ingredients and beautifully presented dishes; a lush, tranquil garden atmosphere in the heart of Bangkok; warm, attentive service and genuine Thai hospitality; an elegant yet welcoming setting for family gatherings, romantic dinners and special occasions; a convenient location for travellers near BTS Asok.",
    "Story angles you may use (pick the one that fits the guest best; use an angle that names a dish only if the guest picked or described that dish): a Thai restaurant near BTS Asok that feels like a tropical garden; a must-try authentic Thai family restaurant in Asok; a Thai restaurant in Asok with a great atmosphere for gatherings; a must-eat Thai yellow curry crab in Asok; come for the crab curry, don't skip the roast chicken; a restaurant in Asok that is good for both photos and food; where to eat after shopping at Terminal 21.",
    "Search keywords to work in naturally (Chinese posts): Asok区必吃泰餐, Asok区美食, 曼谷森系餐厅, 森系餐厅, Oranuch. Frame it as an Asok must-eat Thai restaurant and a Bangkok garden-style restaurant, not as a generic Bangkok Thai restaurant ranking."
  ],
  promptDoNot: [
    "Do not mention any celebrity, influencer or famous visitor.",
    "Do not give a star rating, review count, ranking, list position or price you were not told. Do not call it cheap or budget.",
    "Do not say the food is always fresh or served piping hot. Do not call the beef tender or the fried rice a must-order.",
    "Describe spice level only for a dish the guest described; do not call the whole menu mild or spicy.",
    "Do not promise walk-in seating, no queue, no waiting or a private room. Do not give a walking time from BTS Asok or Terminal 21.",
    "Do not claim it is the most authentic or 100% authentic Thai food.",
    "Do not mention any dish the guest did not pick or describe. Do not invent experiences. Do not mention any discount or reward for posting.",
    "Do not include hashtags in the body; they are added separately."
  ],
};
