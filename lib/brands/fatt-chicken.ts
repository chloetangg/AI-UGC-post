import type { BrandConfig } from "@/lib/brands/types";

/**
 * Fatt Chicken x Slim Pig: content from the onboarding tracker sheet (tabs "3- Brand AI Setup" and "2- Brand Info"),
 * approved by the client on 24 Dec 2026. Where the tabs differ, tab 3 is used (Q2 has its 10 dishes).
 * Page wording and Thai labels that are not in the sheet were drafted by Claude and still need a native check.
 */
export const FATT_CHICKEN: BrandConfig = {
  id: "fatt-chicken",
  displayName: "Fatt Chicken x Slim Pig",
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
    "badgeText": "Fatt Chicken x Slim Pig",
    "accentLine": "#ffd9a8",
    "footer": "福鸡饭 · Siam Paragon 4F",
    "fileName": "fatt-chicken-cover.jpg"
  },
  ui: {
    "zh": {
      "h1": "分享这一餐，享 10% 折扣",
      "sub": "回答几个小问题，再上传照片，我们帮你写好小红书笔记。",
      "rewardLine": "小红书发布评价，即享 10% 折扣（单笔消费满 ฿1,000）",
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
      "q8": "服务你的服务员是谁？",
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
      "openDianping": "打开大众点评",
      "dianpingHint": "正文已复制。请在大众点评的店铺页点「写评价」，粘贴正文并选择照片。",
      "howTitle": "怎么领 10% 折扣",
      "redeem1": "复制笔记，保存封面图。",
      "redeem2": "在小红书发布，记得带上你的照片。",
      "redeem3": "把已发布的笔记给店员看，即享 10% 折扣（单笔消费满 ฿1,000）。",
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
      "openDianping": "Open Dianping",
      "dianpingHint": "Text copied. On the Dianping shop page, write a review, paste the text and add your photos.",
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
      "rewardLine": "รีวิวบน RedNote รับส่วนลด 10% (ยอดขั้นต่ำ ฿1,000 ต่อบิล)",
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
      "openDianping": "เปิด Dianping",
      "dianpingHint": "คัดลอกข้อความแล้ว ในหน้าร้านบน Dianping ให้เขียนรีวิว วางข้อความ และเพิ่มรูปของคุณ",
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
      "zh": "鲜嫩的海南鸡"
    },
    {
      "en": "Fragrant chicken rice",
      "th": "ข้าวมันไก่หอม",
      "zh": "香喷喷的鸡油饭"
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
      "zh": "服务员友善又贴心"
    },
    {
      "en": "Convenient location inside Siam Paragon",
      "th": "ทำเลสะดวกในสยามพารากอน",
      "zh": "位于暹罗百丽宫，位置方便"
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
      "zh": "海南鸡饭",
      "promptZh": "海南鸡饭",
      "coverZh": "海南鸡饭/鸡饭",
      "reasonsZh": [
        "鸡肉很嫩",
        "鸡油饭很香",
        "有新加坡和泰国的特色蘸酱",
        "店里的招牌必点"
      ]
    },
    {
      "en": "Hainanese Fried Chicken Rice",
      "th": "ข้าวมันไก่ทอด",
      "zh": "海南炸鸡饭",
      "promptZh": "海南炸鸡饭",
      "coverZh": "炸鸡饭",
      "reasonsZh": [
        "炸鸡外皮香脆",
        "配鸡油饭很满足",
        "不吃白切鸡也可以选它",
        "鸡肉嫩又多汁"
      ]
    },
    {
      "en": "Bak Kut Teh",
      "th": "บักกุ๊ดเต๋",
      "zh": "肉骨茶",
      "promptZh": "肉骨茶",
      "coverZh": "肉骨茶",
      "reasonsZh": [
        "经典新加坡美食",
        "汤喝起来很暖胃",
        "配饭一起吃很满足",
        "汤有药材香气"
      ]
    },
    {
      "en": "Hong Kong Crispy Roast Pork",
      "th": "หมูกรอบฮ่องกง",
      "zh": "港式脆皮烧肉",
      "promptZh": "港式脆皮烧肉",
      "coverZh": "脆皮烧肉/烧肉",
      "reasonsZh": [
        "外皮香脆",
        "肥瘦刚好，有层次",
        "港式烧味必点"
      ]
    },
    {
      "en": "Hong Kong Honey Charsiu",
      "th": "หมูแดงฮ่องกง",
      "zh": "港式蜜汁叉烧",
      "promptZh": "港式蜜汁叉烧",
      "coverZh": "蜜汁叉烧/叉烧",
      "reasonsZh": [
        "叉烧香甜软嫩",
        "蜜汁酱料很香",
        "配饭很下饭"
      ]
    },
    {
      "en": "Soy Sauce Chicken (Half)",
      "th": "ไก่ต้มซีอิ๊วฮ่องกง (ครึ่งตัว)",
      "zh": "酱油鸡",
      "promptZh": "酱油鸡",
      "coverZh": "酱油鸡",
      "reasonsZh": [
        "酱香味很足",
        "鸡肉嫩滑",
        "港式经典烧味"
      ]
    },
    {
      "en": "Pork Rib Honey Charsiu",
      "th": "ซี่โครงหมูฮ่องกง",
      "zh": "港式叉烧排骨",
      "promptZh": "港式叉烧排骨",
      "coverZh": "叉烧排骨",
      "reasonsZh": [
        "蜜汁香甜",
        "适合大家一起分享",
        "排骨软烂脱骨"
      ]
    },
    {
      "en": "Turnip Cake with Royal X.O. Sauce",
      "th": "ขนมผักกาด",
      "zh": "XO酱萝卜糕",
      "promptZh": "XO酱萝卜糕",
      "coverZh": "萝卜糕",
      "reasonsZh": [
        "很特别的风味",
        "XO酱很香",
        "开胃小吃"
      ]
    },
    {
      "en": "Singapore Chilli Crab with Fried Homemade Mantou Buns",
      "th": "เนื้อปูซอสสิงคโปร์สไปซี่",
      "zh": "新加坡辣椒蟹配炸馒头",
      "promptZh": "新加坡辣椒蟹配炸馒头",
      "coverZh": "辣椒蟹",
      "reasonsZh": [
        "酱汁很香浓",
        "炸馒头蘸酱汁超好吃",
        "适合多人分享",
        "香辣口味"
      ]
    },
    {
      "en": "Chicken Claypot Rice",
      "th": "ข้าวอบหม้อดินไก่หมัก",
      "zh": "鸡肉煲仔饭",
      "promptZh": "鸡肉煲仔饭",
      "coverZh": "煲仔饭",
      "reasonsZh": [
        "砂锅焗饭香气足",
        "有锅巴，超级香",
        "鸡肉腌得很入味"
      ]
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
      "zh": "谷歌地图"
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
      "en": "TikTok",
      "th": "TikTok",
      "zh": "TikTok"
    },
    {
      "en": "Douyin",
      "th": "Douyin",
      "zh": "抖音"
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
  dianpingShopId: "l4XP4IuHrt16PgOx",
  hashtags: {
    "fixed": [
      "#福鸡饭"
    ],
    "pool": [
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
      "#泰国旅游",
      "#暹罗百丽宫",
      "#暹罗百丽宫必吃",
      "#曼谷必吃鸡饭",
      "#暹罗百丽宫必吃鸡饭",
      "#暹罗百丽宫必吃泰餐",
      "#nextopia美食"
    ],
    "pickFromPool": 7
  },
  promptTone: "像朋友推荐，热情亲切 (like a friend's recommendation, warm and friendly)",
  promptFacts: [
    "Name: Fatt Chicken x Slim Pig (Chinese name 福鸡饭; Slim Pig is 瘦香猪). An Asian restaurant on the 4th floor of Siam Paragon known for Singaporean Hainanese chicken rice and Hong Kong-style roast meats (一家位于暹罗百丽宫4楼、主打新加坡海南鸡饭和港式烧腊的亚洲餐厅).",
    "Location: Siam Paragon (暹罗百丽宫), 4th floor, Zone Eatelier in the Nextopia area, Bangkok. BTS Siam station connects directly to Siam Paragon.",
    "Opening hours: 10:00–22:00. Include the opening hours in the post.",
    "Brand story: founded by the Singaporean celebrity chef Enoch Teo (新加坡籍明星主厨 Chef Enoch Teo), who brought the food culture and home flavours he grew up with to Bangkok and developed his own Thai-Singaporean style of chicken rice.",
    "Google rating: 4.9.",
    "More facts: Chinese menu, easy to order; signature Hainanese chicken rice (poached or fried), Hong Kong honey char siu, crispy roast pork, Bak Kut Teh and Singapore chilli crab; lunch sets; good value for money; very good service.",
    "Selling points: signature Singaporean flavours (Hainanese chicken rice with tender, juicy chicken, fragrant rice and special dipping sauces); a wide variety of Asian dishes; great value for money with generous portions and affordable lunch sets with customizable options; convenient location on the 4th floor of Siam Paragon for meals with family, friends and colleagues.",
    "Story angles you may use (pick the one that fits the guest best; use an angle that names a dish only if the guest picked or described it): is the Hainanese chicken rice at Siam Paragon worth a special trip; what to order for two (Hainanese chicken rice, char siu and crispy roast pork, XO turnip cake); lunch on the 4th floor after shopping at Siam Paragon, with a Chinese menu; craving familiar flavours after days of Thai food; is this 4.9-star chicken rice restaurant really worth it.",
    "Search keywords to work in naturally (Chinese posts). Main: 曼谷鸡饭, 福鸡饭, 暹罗百丽宫美食, 曼谷必吃. Secondary, use at most one: 曼谷必打卡海南鸡饭, 新加坡泰餐融合菜, 暹罗百丽宫美食攻略."
  ],
  promptDoNot: [
    "Do not add anything about the chef beyond the brand story above: no awards, Michelin stars, TV shows or competitions.",
    "Do not give any rating other than Google 4.9, and do not give a review count, ranking or price you were not told.",
    "Do not call the char siu smoky, charcoal-grilled or perfectly caramelised. Do not call the chicken melt-in-your-mouth, perfectly juicy every time or the most tender in Bangkok.",
    "Do not promise no queue, no waiting or instant service.",
    "Do not call the food halal, pork-free or Muslim-friendly, and do not claim 100% authentic Singaporean or traditional Hong Kong flavours.",
    "Do not recommend the drinks and do not say the food is better than in the guest's home country.",
    "Do not mention any dish the guest did not pick or describe. Do not invent experiences. Do not mention any discount or reward for posting.",
    "Do not include hashtags in the body; they are added separately."
  ],
};
