import type { BrandConfig } from "@/lib/brands/types";

/**
 * Oranuch Thai Dining: content from the onboarding tracker sheet (tabs "3- Brand AI Setup" and "2- Brand Info"),
 * approved by the client on 24 Dec 2026. Where the tabs differ, tab 3 is used (Q2 has its 8 dishes).
 * Page wording and Thai labels that are not in the sheet were drafted by Claude and still need a native check.
 */
export const ORANUCH: BrandConfig = {
  id: "oranuch",
  displayName: "Oranuch Thai Dining",
  headerSub: "Sukhumvit 23, Bangkok",
  storeName: "Sukhumvit 23",
  defaultUiLanguage: "zh",
  logo: { src: "/brands/oranuch.png", width: 138, height: 176 },
  postRules: {
    area: "Asok",
    titleWords: ["泰餐", "曼谷", "Asok", "素坤逸", "Sukhumvit"],
    nameWords: ["Oranuch"],
    placeWords: ["Asok", "素坤逸", "Sukhumvit"],
    name: "Oranuch",
    address: "曼谷素坤逸23巷",
    hours: "11:30–22:00",
  },
  spellings: {
    name: { words: "\\boranuch\\b", list: ["Oranuch", "oranuch"] },
    address: [
      "36/1 Sukhumvit 23",
      "素坤逸23巷",
      "曼谷素坤逸23巷",
      "素坤逸23巷附近",
      "Sukhumvit 23",
      "Sukhumvit Soi 23",
      "素坤逸23巷（近asok bts）",
      "素坤逸23巷（近Asok bts）",
      "素坤逸23巷（BTS asok）",
      "36/1 Sukhumvit 23（近Asok bts）",
    ],
    addressWords:
      "(?:曼谷)?(?:36/1 ?)?(?:Soi )?(?:Sukhumvit(?: Road| Rd\\.?)?(?: Soi)? ?23|素坤逸路?23巷)(?:附近)?(?:\\s*[（(][^）)]*[）)])?",
    station: {
      words: "BTS\\s*Asok站?|Asok\\s*BTS站?|Asok站",
      list: [
        "BTS Asok", "Asok BTS", "bts asok", "asok bts", "Bts asok", "Bts Asok",
        "asok站", "Asok站",
      ],
    },
    hours: ["11:30–22:00", "11:30am–10pm", "早上11:30到晚上10点", "开到晚上10点"],
  },
  replaceWords: { "阿索克": "Asok" },
  coverVariety: {
    places: ["曼谷", "Asok", "素坤逸"],
    lines: {
      "The lush, tropical garden setting": ["{place}这家花园好舒服", "在{place}的花园里吃饭", "{place}这家满眼绿意"],
      "Relaxed dining atmosphere": ["{place}这家坐着很放松", "在{place}慢慢吃顿饭", "{place}这家氛围很惬意"],
      "Home-style Thai flavours": ["在{place}吃到家常泰味", "{place}这家很有家常味", "{place}泰餐很有家常味"],
      "The warm, attentive service": ["{place}这家店员很贴心", "{place}这家服务很周到", "在{place}遇到贴心店员"],
      "The convenient location near BTS Asok": ["{place}这家很好找", "来{place}吃饭很方便", "{place}这家交通很方便"],
      "Great for sharing with family and friends": ["{place}这家适合聚餐", "{place}这家适合分享", "来{place}和朋友聚餐"],
      "Roasted Chicken": ["{place}这家烤鸡很香", "在{place}吃到很香的烤鸡", "{place}的烤鸡外皮很香"],
      "Signature Papaya Salad": ["{place}这份沙拉很爽口", "{place}这份沙拉很解腻", "在{place}吃酸辣木瓜沙拉"],
      "Tom Yum River Prawn": ["{place}这碗冬阴功很鲜", "{place}的冬阴功汤很鲜", "{place}这家河虾很新鲜"],
      "Grilled Ribeye with Sticky Rice & Cheese": ["{place}这份牛排分量足", "{place}这家牛排很特别", "{place}的牛排烤得刚好"],
      "Crab Meat in Egg Curry": ["{place}这份咖喱很下饭", "{place}这家蟹肉给得多", "{place}的咖喱蟹肉下饭"],
      "Crab Meat Omelette": ["{place}这份滑蛋很嫩", "{place}这家滑蛋蟹肉多", "在{place}吃到嫩滑蛋"],
      "Pork & Shrimp in Plum Soup": ["{place}这碗汤酸酸开胃", "{place}这碗酸梅汤开胃", "在{place}喝到特别的汤"],
      "Mango Sticky Rice": ["{place}这份芒果很香甜", "{place}这家椰浆很香", "在{place}吃到香甜芒果"],
    },
  },
  ui: {
    "zh": {
      "dianpingFallback": "如果没有打开，请点这里进入店铺页。",
      "name": "Oranuch",
      "fail": "写的时候出了点问题，请再试一次。",
      "limit": "尝试太频繁了，请稍等一下再试。",
      "removePhoto": "删除照片"
    },
    "en": {
      "dianpingFallback": "If it did not open, tap here to open the shop page.",
      "name": "Oranuch",
      "fail": "Something went wrong while writing. Please try again.",
      "limit": "Too many tries at once. Please wait a moment and try again.",
      "removePhoto": "Remove photo"
    },
    "th": {
      "dianpingFallback": "หากไม่เปิด ให้แตะที่นี่เพื่อเปิดหน้าร้าน",
      "name": "Oranuch",
      "fail": "เกิดข้อผิดพลาดระหว่างเขียน กรุณาลองอีกครั้ง",
      "limit": "ลองบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่",
      "removePhoto": "ลบรูป"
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
      "en": "Crab Meat Omelette",
      "th": "ไข่ข้นเนื้อปู",
      "zh": "蟹肉滑蛋",
      "promptZh": "蟹肉滑蛋",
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
    "pickFromPool": 4
  },
  promptTone: "温柔有氛围感，像朋友推荐 (gentle and atmospheric, like a friend's recommendation)",
  promptFacts: [
    "Name: Oranuch Thai Dining (no Chinese name; write Oranuch). A refined Thai restaurant near BTS Asok that feels like a tropical garden (一家在 BTS Asok 附近、像热带花园一样的精致泰餐厅).",
    "Location: 36/1 Soi Sukhumvit 23, Bangkok, near BTS Asok and MRT Sukhumvit; an easy stop after shopping at Terminal 21.",
    "Opening hours: 11:30–22:00.",
    "Brand story: hidden in the centre of Asok, it serves refined Thai food that keeps traditional Thai flavours, in a comfortable, elegant garden setting surrounded by greenery.",
    "More facts: a small white villa surrounded by garden greenery (白色小别墅，被花园绿植环绕); signature dishes are roast chicken, crab curry, papaya salad, tom yum river prawn and mango sticky rice.",
    "Celebrity: 明星（孙俪）同款, a place the celebrity Sun Li (孙俪) has also been to. You may mention it in a few words; say nothing more about it.",
    "Selling points: authentic Thai flavours with a refined, contemporary touch; premium-quality ingredients and beautifully presented dishes; a lush, tranquil garden atmosphere in the heart of Bangkok; warm, attentive service and genuine Thai hospitality; an elegant yet welcoming setting for family gatherings, romantic dinners and special occasions; a prime location for tourists at BTS Asok.",
    "Story angles you may use (pick the one that fits the guest best; use an angle that names a dish only if the guest picked or described it): a Thai restaurant near BTS Asok that feels like a tropical garden; what to order for two at Oranuch; want to try Thai crab curry but worried it is too spicy (suggest asking whether the spice level can be adjusted); come for the crab curry, but don't skip the roast chicken; a restaurant that is good for photos and for a proper Thai meal; where to eat after Terminal 21 without getting back on the train.",
    "Search keywords to work in naturally (Chinese posts). Main: Oranuch, 森系餐厅, 曼谷泰餐, 曼谷美食. Secondary, use at most one: 曼谷森林系泰餐, Asok区美食, Oranuch Thai Dining."
  ],
  promptDoNot: [
    "Always write Asok in English letters, never 阿索克.",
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
