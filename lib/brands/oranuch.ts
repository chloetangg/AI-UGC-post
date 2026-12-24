import type { BrandConfig } from "@/lib/brands/types";

/**
 * Oranuch Thai Dining: content from the onboarding tracker sheet (tabs "3- Brand AI Setup" and "2- Brand Info"),
 * approved by the client on 24 Dec 2026. Where the tabs differ, tab 3 is used (Q2 has its 8 dishes).
 * Page wording and Thai labels that are not in the sheet were drafted by Claude and still need a native check.
 */
export const ORANUCH: BrandConfig = {
  id: "oranuch",
  displayName: "Oranuch Thai Dining",
  headerSub: "BTS Asok, Bangkok",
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
    "badgeText": "Oranuch Thai Dining",
    "accentLine": "#ffd9a8",
    "footer": "Oranuch · BTS Asok, Bangkok",
    "fileName": "oranuch-cover.jpg"
  },
  ui: {
    "zh": {
      "h1": "分享这一餐，享 ฿100 优惠",
      "sub": "回答几个小问题，再上传照片，我们帮你写好小红书笔记。",
      "rewardLine": "小红书发布评价，即享 ฿100 优惠（单笔消费满 ฿1,000）",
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
      "howTitle": "怎么领 ฿100 优惠",
      "redeem1": "复制笔记，保存封面图。",
      "redeem2": "在小红书发布，记得带上你的照片。",
      "redeem3": "把已发布的笔记给店员看，即享 ฿100 优惠（单笔消费满 ฿1,000）。",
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
      "openDianping": "Open Dianping",
      "dianpingHint": "Text copied. On the Dianping shop page, write a review, paste the text and add your photos.",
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
      "rewardLine": "รีวิวบน RedNote รับส่วนลด ฿100 (ยอดขั้นต่ำ ฿1,000 ต่อบิล)",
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
      "openDianping": "เปิด Dianping",
      "dianpingHint": "คัดลอกข้อความแล้ว ในหน้าร้านบน Dianping ให้เขียนรีวิว วางข้อความ และเพิ่มรูปของคุณ",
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
      "en": "Tender roast chicken",
      "th": "ไก่อบเนื้อนุ่ม",
      "zh": "鲜嫩多汁的烤鸡"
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
      "en": "Signature Papaya Salad",
      "th": "ส้มตำสูตรพิเศษของร้าน",
      "zh": "招牌青木瓜沙拉"
    },
    {
      "en": "Great for sharing with family and friends",
      "th": "เหมาะกับการแชร์กับครอบครัวและเพื่อน",
      "zh": "适合和家人朋友一起分享"
    }
  ],
  q2: [
    {
      "en": "Roasted Chicken",
      "th": "ไก่อบ Oranuch",
      "zh": "招牌烤鸡",
      "promptZh": "招牌烤鸡",
      "coverZh": "招牌烤鸡",
      "reasonsZh": [
        "外皮烤得很香",
        "配几种蘸酱一起吃",
        "适合多人分享",
        "搭配蒜香糯米饭很美味"
      ]
    },
    {
      "en": "Signature Papaya Salad",
      "th": "ส้มตำสูตรพิเศษ Oranuch",
      "zh": "招牌木瓜沙拉",
      "promptZh": "招牌木瓜沙拉",
      "coverZh": "木瓜沙拉",
      "reasonsZh": [
        "酸辣爽口很开胃",
        "来泰国必点",
        "很解腻"
      ]
    },
    {
      "en": "Tom Yum River Prawn",
      "th": "ต้มยำกุ้งแม่น้ำ",
      "zh": "河虾冬阴功",
      "promptZh": "河虾冬阴功",
      "coverZh": "河虾冬阴功",
      "reasonsZh": [
        "汤头很鲜美",
        "河虾很新鲜大只",
        "经典泰式风味",
        "冬阴功汤很下饭"
      ]
    },
    {
      "en": "Grilled Ribeye with Sticky Rice & Cheese",
      "th": "ริบอายย่าง ข้าวเหนียว และชีส",
      "zh": "烤肋眼牛排配糯米饭和芝士",
      "promptZh": "烤肋眼牛排配糯米饭和芝士",
      "coverZh": "肋眼牛排",
      "reasonsZh": [
        "分量很足",
        "牛排配糯米饭和芝士很特别",
        "牛排烤的刚好"
      ]
    },
    {
      "en": "Crab Meat in Egg Curry",
      "th": "เนื้อปูผัดผงกะหรี่",
      "zh": "咖喱蟹肉",
      "promptZh": "咖喱蟹肉",
      "coverZh": "咖喱蟹肉",
      "reasonsZh": [
        "咖喱和蛋的比例刚好",
        "蟹肉很舍得，给的很多",
        "很下饭",
        "店里的招牌菜"
      ]
    },
    {
      "en": "Running-Yolk Crab Omelette with Spicy and Sour Sauce",
      "th": "ไข่ข้นปูไข่แดงเยิ้ม ราดซอสเปรี้ยวเผ็ด",
      "zh": "蟹肉滑蛋配酸辣酱",
      "promptZh": "蟹肉滑蛋配酸辣酱",
      "coverZh": "蟹肉滑蛋",
      "reasonsZh": [
        "滑蛋煮的刚好，很嫩",
        "蟹肉放得很多",
        "配酸辣酱很开胃"
      ]
    },
    {
      "en": "Pork & Shrimp in Plum Soup",
      "th": "ต้มบ๊วยหมูและกุ้ง",
      "zh": "猪肉鲜虾酸梅汤",
      "promptZh": "猪肉鲜虾酸梅汤",
      "coverZh": "酸梅汤",
      "reasonsZh": [
        "酸酸的很开胃",
        "汤里有猪肉和鲜虾",
        "很特别，喝起来很开胃"
      ]
    },
    {
      "en": "Mango Sticky Rice",
      "th": "ข้าวเหนียวมะม่วง",
      "zh": "芒果糯米饭",
      "promptZh": "芒果糯米饭",
      "coverZh": "芒果糯米饭",
      "reasonsZh": [
        "糯米饭不会太粘",
        "椰浆香浓",
        "吃完泰餐的完美收尾",
        "芒果很新鲜，香甜"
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
  dianpingShopId: "Ha4YEHQkuGOMvc5W",
  hashtags: {
    "fixed": [
      "#Oranuch曼谷"
    ],
    "pool": [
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
      "#泰国旅游攻略",
      "#Asok泰餐",
      "#Asok必吃泰餐"
    ],
    "pickFromPool": 7
  },
  promptTone: "温柔有氛围感，像朋友推荐 (gentle and atmospheric, like a friend's recommendation)",
  promptFacts: [
    "Name: Oranuch Thai Dining (no Chinese name; write Oranuch). A refined Thai restaurant near BTS Asok that feels like a tropical garden (一家在 BTS Asok 附近、像热带花园一样的精致泰餐厅).",
    "Location: 36/1 Soi Sukhumvit 23, Bangkok, near BTS Asok and MRT Sukhumvit; an easy stop after shopping at Terminal 21.",
    "Opening hours: 11:30–22:00. Include the opening hours in the post.",
    "Brand story: hidden in the centre of Asok, it serves refined Thai food that keeps traditional Thai flavours, in a comfortable, elegant garden setting surrounded by greenery.",
    "More facts: a small white villa surrounded by garden greenery (白色小别墅，被花园绿植环绕); signature dishes are roast chicken, crab curry, papaya salad, tom yum river prawn and mango sticky rice.",
    "Celebrity: 明星（孙俪）同款, a place the celebrity Sun Li (孙俪) has also been to. You may mention it in a few words; say nothing more about it.",
    "Selling points: authentic Thai flavours with a refined, contemporary touch; premium-quality ingredients and beautifully presented dishes; a lush, tranquil garden atmosphere in the heart of Bangkok; warm, attentive service and genuine Thai hospitality; an elegant yet welcoming setting for family gatherings, romantic dinners and special occasions; a prime location for tourists at BTS Asok.",
    "Story angles you may use (pick the one that fits the guest best; use an angle that names a dish only if the guest picked or described it): a Thai restaurant near BTS Asok that feels like a tropical garden; what to order for two at Oranuch; want to try Thai crab curry but worried it is too spicy (suggest asking whether the spice level can be adjusted); come for the crab curry, but don't skip the roast chicken; a restaurant that is good for photos and for a proper Thai meal; where to eat after Terminal 21 without getting back on the train.",
    "Search keywords to work in naturally (Chinese posts). Main: Oranuch, 森系餐厅, 曼谷泰餐, 曼谷美食. Secondary, use at most one: 曼谷森林系泰餐, Asok区美食, Oranuch Thai Dining."
  ],
  promptDoNot: [
    "Do not mention any celebrity other than Sun Li (孙俪). Do not say when she came, what she ate or what she said, and do not say she recommends or endorses the restaurant.",
    "Do not give a star rating, review count, ranking, list position or price you were not told. Do not call it cheap or budget.",
    "Do not say all the food is always fresh or served piping hot. Do not call the beef tender or the fried rice a must-order.",
    "Describe spice level only for a dish the guest described; do not call the whole menu mild or spicy.",
    "Do not promise walk-in seating, no queue, no waiting or a private room. Do not give a walking time from BTS Asok or Terminal 21.",
    "Do not claim it is the most authentic or 100% authentic Thai food.",
    "Do not mention any dish the guest did not pick or describe. Do not invent experiences. Do not mention any discount or reward for posting.",
    "Do not include hashtags in the body; they are added separately."
  ],
};
