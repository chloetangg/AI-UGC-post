import type { BrandConfig } from "@/lib/brands/types";

/**
 * KIN KIN (Sukhumvit 47): content from the onboarding tracker sheet "[002 KIN KIN]", tabs "3- Brand AI Setup" and
 * "2- Brand Info [To Be Aligned]". Where the tabs differ, tab 3 is used (Q2 has 8 of its 10 dishes; the other two are in q2Unlisted). The questions are
 * still "Draft" in the sheet. Thai labels that are not in the sheet were drafted by Claude and need a native check.
 *
 * Changed from the sheet so that lib/compliance does not break the sentence: the reason 小红书爆火的招牌必点 is
 * 店里的招牌必点, and 来泰国必吃 is 来泰国必点.
 */
export const KINKIN: BrandConfig = {
  id: "kinkin",
  displayName: "KIN KIN",
  headerSub: "Sukhumvit 47, Bangkok",
  storeName: "Sukhumvit 47",
  defaultUiLanguage: "en",
  /** `deep` is the red of the logo. */
  theme: {
    "bg": "#fcf6f4",
    "card": "#ffffff",
    "ink": "#2b1412",
    "mute": "#7b5a56",
    "line": "#ecd8d4",
    "deep": "#9d1c20",
    "accentSoft": "#f8e6e3"
  },
  logo: { src: "/brands/kinkin.png", width: 264, height: 264, round: true },
  postRules: {
    area: "通罗",
    titleWords: ["泰餐", "曼谷", "通罗", "Thong Lo", "Thonglor"],
    nameWords: ["KIN KIN", "KINKIN"],
    placeWords: ["通罗", "Thong Lo", "Thonglor", "素坤逸47巷", "855 Sukhumvit"],
    name: "KIN KIN",
    address: "855 Sukhumvit Rd，素坤逸47巷附近（近BTS通罗）",
    hours: "11:30–22:30",
    // The client's list for the cover and the titles, 30 Dec 2026. KIN NUA has the same one.
    coverSearch: {
      places: [[
        "通罗", "Thonglor", "thonglor", "Thong lor", "thong lor", "素坤逸",
        "Bts thonglor", "BTS thonglor", "BTS Thonglor", "bts thonglor", "bts thong lor", "BTS Thong Lor",
      ]],
      even: true,
      foods: ["好吃的海鲜"],
    },
    titlePlace: "(?:BTS\\s*)?(?:通罗区?|Thong ?Lor?(?![a-z]))(?:\\s*BTS|站)?|素坤逸(?:路?\\d+[巷号]|路)?|(?:\\d+ ?)?Sukhumvit(?: Road| Rd\\.?)?(?: ?\\d+)?",
  },
  /** The client's own list. The model writes KIN KIN and BTS通罗; the server puts in the drawn spelling. */
  spellings: {
    name: {
      words: "\\bkin ?kin\\b",
      list: ["kinkin", "Kinkin", "kin kin", "Kin kin", "Kin Kin", "KINKIN", "KIN KIN"],
    },
    address: [
      "855 Sukhumvit",
      "素坤逸47巷附近",
      "BTS通罗",
      "通罗BTS",
      "855 Sukhumvit（近thonglor bts）",
      "855 Sukhumvit（近Thonglor bts）",
      "素坤逸47巷（thonglor bts）",
      "素坤逸47巷（BTS thonglor）",
    ],
    addressWords: "(?:855 ?Sukhumvit(?: Rd\\.?| Road)?|素坤逸路?47巷)(?:附近)?(?:\\s*[（(][^）)]*[）)])?",
    station: {
      words: "BTS\\s*(?:通罗|Thong ?Lor?)站?|(?:通罗|Thong ?Lor?)\\s*BTS站?|(?:通罗|Thong ?Lor?)站",
      list: [
        "BTS通罗",
        "通罗BTS",
        "bts通罗",
        "通罗bts",
        "Bts通罗",
        "通罗Bts",
        "BTS Thonglor",
        "bts Thonglor",
        "bts thonglor",
        "thonglor站",
        "Bts thonglor",
      ],
    },
  },
  ui: {
    "zh": {
      "dianpingFallback": "如果没有打开，请点这里进入店铺页。",
      "name": "KIN KIN",
      "fail": "写的时候出了点问题，请再试一次。",
      "limit": "尝试太频繁了，请稍等一下再试。",
      "removePhoto": "删除照片"
    },
    "en": {
      "dianpingFallback": "If it did not open, tap here to open the shop page.",
      "name": "KIN KIN",
      "fail": "Something went wrong while writing. Please try again.",
      "limit": "Too many tries at once. Please wait a moment and try again.",
      "removePhoto": "Remove photo"
    },
    "th": {
      "dianpingFallback": "หากไม่เปิด ให้แตะที่นี่เพื่อเปิดหน้าร้าน",
      "name": "KIN KIN",
      "fail": "เกิดข้อผิดพลาดระหว่างเขียน กรุณาลองอีกครั้ง",
      "limit": "ลองบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่",
      "removePhoto": "ลบรูป"
    }
  },
  q1: [
    {
      "en": "Super fresh seafood",
      "th": "อาหารทะเลสดมาก",
      "zh": "海鲜超新鲜"
    },
    {
      "en": "Strong wok hei aroma",
      "th": "หอมกลิ่นกระทะ",
      "zh": "锅气十足"
    },
    {
      "en": "Authentic Thai flavours",
      "th": "รสชาติไทยแท้",
      "zh": "正宗泰国风味"
    },
    {
      "en": "Generous portions, great for sharing",
      "th": "จานใหญ่ เหมาะกับการแชร์",
      "zh": "分量大，适合分享"
    },
    {
      "en": "Great for groups and family meals",
      "th": "เหมาะกับมื้อเพื่อนและครอบครัว",
      "zh": "适合朋友聚餐和家庭聚会"
    },
    {
      "en": "Warm and friendly staff",
      "th": "พนักงานอบอุ่นและเป็นมิตร",
      "zh": "店员热情友好"
    },
    {
      "en": "Near to Thonglor BTS",
      "th": "ใกล้ BTS ทองหล่อ",
      "zh": "离Thonglor BTS很近"
    },
    {
      "en": "Value for money",
      "th": "คุ้มค่า",
      "zh": "性价比高"
    },
    {
      "en": "Others",
      "th": "อื่นๆ",
      "zh": "其他"
    }
  ],
  q2: [
    {
      "en": "Millionaire Crab Fried Rice",
      "th": "ข้าวผัดปูมหาเศรษฐี",
      "zh": "富豪蟹肉炒饭",
      "promptZh": "富豪蟹肉炒饭",
      "coverZh": "蟹肉炒饭",
      "reasonsZh": [
        "大块蟹肉铺满整盘",
        "锅气超足，米饭粒粒分明",
        "不油不腻，越吃越香",
        "店里的招牌必点"
      ]
    },
    {
      "en": "Seafood Tom Yum Mama Noodles",
      "th": "มาม่าต้มยำทะเล",
      "zh": "冬阴功海鲜妈妈面",
      "promptZh": "冬阴功海鲜妈妈面",
      "coverZh": "妈妈面",
      "reasonsZh": [
        "酸辣鲜香很开胃",
        "海鲜料很足",
        "面条吸满汤汁",
        "来泰国必点"
      ]
    },
    {
      "en": "Stir-fried Crab with Curry",
      "th": "ปูผัดผงกะหรี่",
      "zh": "咖喱炒蟹",
      "promptZh": "咖喱炒蟹",
      "coverZh": "咖喱蟹",
      "reasonsZh": [
        "咖喱香浓，辣度刚好",
        "蟹肉鲜甜",
        "酱汁拌饭超下饭",
        "店里的招牌菜"
      ]
    },
    {
      "en": "Salt & Chilli Mantis Shrimp",
      "th": "กั้งผัดพริกเกลือ",
      "zh": "椒盐皮皮虾",
      "promptZh": "椒盐皮皮虾",
      "coverZh": "椒盐皮皮虾",
      "reasonsZh": [
        "外壳炸得酥脆",
        "椒盐味很香",
        "虾肉饱满鲜甜"
      ]
    },
    {
      "en": "Mango Sticky Rice",
      "th": "ข้าวเหนียวมะม่วง",
      "zh": "芒果糯米饭",
      "promptZh": "芒果糯米饭",
      "coverZh": "芒果糯米饭",
      "reasonsZh": [
        "芒果很香甜",
        "糯米软糯，不会太黏牙",
        "椰浆香浓",
        "吃完海鲜的完美收尾"
      ]
    },
    {
      "en": "Crab Omelette",
      "th": "ไข่เจียวปู",
      "zh": "蟹肉煎蛋",
      "promptZh": "蟹肉煎蛋",
      "coverZh": "蟹肉煎蛋",
      "reasonsZh": [
        "蛋很嫩滑",
        "蟹肉放得很多",
        "配饭超满足，很下饭",
        "大人小孩都喜欢"
      ]
    },
    {
      "en": "Salted-Egg Squid",
      "th": "ปลาหมึกผัดไข่เค็ม",
      "zh": "咸蛋黄炒鱿鱼",
      "promptZh": "咸蛋黄炒鱿鱼",
      "coverZh": "咸蛋黄鱿鱼",
      "reasonsZh": [
        "咸蛋黄香味很浓",
        "鱿鱼新鲜弹牙",
        "咸香很下饭",
        "适合点几道菜配饭吃"
      ]
    },
    {
      "en": "Stir-fried Morning Glory",
      "th": "ผัดผักบุ้ง",
      "zh": "炒空心菜",
      "promptZh": "炒空心菜",
      "coverZh": "炒空心菜",
      "reasonsZh": [
        "微辣，清脆爽口",
        "锅气十足",
        "吃海鲜配一盘很解腻"
      ]
    },
    {
      "en": "Others",
      "th": "อื่นๆ",
      "zh": "其他"
    }
  ],
  /** Not shown as options, as the client asked. Their reasons are used when a guest types the dish under Others. */
  q2Unlisted: [
    {
      "en": "Squid in Squid Ink",
      "th": "ปลาหมึกผัดน้ำหมึก",
      "zh": "墨汁炒鱿鱼",
      "promptZh": "墨汁炒鱿鱼",
      "coverZh": "墨汁鱿鱼",
      "reasonsZh": [
        "少见的特色菜",
        "鱿鱼新鲜弹牙",
        "墨汁酱香浓郁"
      ],
      "match": ["墨汁", "墨鱼汁", "squid ink", "squid in ink", "น้ำหมึก", "หมึกดำ"],
      "except": ["面", "麵", "饭", "飯", "pasta", "spaghetti", "noodle", "rice", "เส้น", "ข้าว"]
    },
    {
      "en": "Crispy Chicken Wings",
      "th": "ปีกไก่ทอด",
      "zh": "香脆炸鸡翅",
      "promptZh": "香脆炸鸡翅",
      "coverZh": "炸鸡翅",
      "reasonsZh": [
        "外皮酥脆",
        "肉嫩多汁",
        "适合大家一起分享"
      ],
      "match": ["鸡翅", "雞翅", "chicken wing", "ปีกไก่"]
    },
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
  dianpingShopId: "HaPPCDjHKPK8R75Z",
  /** The sheet also lists #冬阴功 and #芒果糯米饭. Tags are picked at random, so they landed on posts without that dish. */
  hashtags: {
    "fixed": [
      "#kinkinseafood"
    ],
    "pool": [
      "#kinkin海鲜",
      "#曼谷海鲜",
      "#曼谷蟹肉炒饭",
      "#曼谷必吃",
      "#曼谷美食",
      "#曼谷通罗",
      "#大声安利本地美食",
      "#更有特色的海鲜餐厅",
      "#探店分享",
      "#宝藏餐厅分享",
      "#泰国旅游",
      "#泰国菜",
      "#曼谷泰餐",
      "#泰餐",
      "#蟹肉炒饭",
      "#泰国必吃",
      "#美食安利",
      "#通罗区"
    ],
    "pickFromPool": 4
  },
  variety: true,
  /** The restaurant is near the station, not at it. */
  rewrites: [
    { from: "((?:通罗|Thong ?Lor?)? ?BTS(?: ?(?:通罗|Thong ?Lor?))?站?)直达", to: "$1旁" },
    { from: "直达((?:通罗|Thong ?Lor?)? ?BTS(?: ?(?:通罗|Thong ?Lor?))?站?)", to: "离$1很近" },
  ],
  /** The client's emoji list. */
  emojis: {
    list: ["🦀", "🍚", "🍜", "🥘", "🍤", "🥭", "🍳", "🥚", "🐙", "🐓", "🥬", "✨", "😋", "🥰", "😍", "🤩", "😉", "😊"],
    match: [
      { words: "妈妈面|海鲜面|汤面|面条|冬阴功", emoji: "🍜" },
      { words: "咖喱", emoji: "🥘" },
      { words: "煎蛋|滑蛋", emoji: "🍳" },
      { words: "咸蛋", emoji: "🥚" },
      { words: "鱿鱼|墨汁", emoji: "🐙" },
      { words: "皮皮虾|虾", emoji: "🍤" },
      { words: "芒果", emoji: "🥭" },
      { words: "鸡翅|鸡肉", emoji: "🐓" },
      { words: "空心菜|青菜|蔬菜", emoji: "🥬" },
      { words: "炒饭|米饭", emoji: "🍚" },
      { words: "蟹|海鲜", emoji: "🦀" },
      { words: "店员|服务|热情|朋友|家人|聚餐", emoji: "😊" },
      { words: "装修|环境|好看|漂亮", emoji: "✨" },
      { words: "惊喜|超大|太开心", emoji: "🤩" },
      { words: "喜欢|开心|满足|满意", emoji: "🥰" },
    ],
    fallback: "😋",
  },
  /** Baan Ying's list has nothing for freshness, the complaint a seafood restaurant is most likely to get. */
  softenComplaints: [
    {
      from: "(^|[，,。！!？?；;\\s])(?:吃着|吃起来|感觉|觉得|有点儿?|有些)*不(?:太|够|怎么|是很|是特别)?新鲜(?!的)",
      to: "$1鲜度和个人预期有所不同",
    },
    {
      from: "(?<!没有?)(?:吃着|吃起来|感觉|觉得|有点儿?|有些)*(?<!没有?)不(?:太|够|怎么|是很|是特别)?新鲜(?!的)",
      to: "的鲜度和个人预期有所不同",
    },
  ],
  /**
   * Tone from the sheet, plus how the RedNote reference posts in the sheet are written. Traits only, never their
   * sentences, as with Baan Ying's referencePosts. Left out: the post that complains about the Siam Paragon stall.
   */
  promptTone:
    "像朋友推荐，热情兴奋 (like a friend's recommendation, warm and excited). Like someone still happy from the meal: short lively sentences, an exclamation mark once or twice in the caption. Never open on an introduction of the restaurant. Praise a dish by what you can see or bite, such as how much crab there is, loose grains of rice, crisp shell, bouncy squid or noodles full of soup, taken from the guest's words and the reasons given. Titles sound like a quick exclamation to a friend, not a description.",
  promptFacts: [
    "Name: KIN KIN (no Chinese name; always write KIN KIN). A Thai seafood restaurant in Bangkok known for its crab fried rice with big chunks of crab (一家以大块蟹肉炒饭出名的曼谷泰式海鲜餐厅).",
    "Location: Sukhumvit Road, near Soi 47 (素坤逸47巷附近), in the Thong Lo area (通罗), near BTS Thong Lo. Easy to spot: a giant crab claw sign at the door (门口有超大蟹钳招牌).",
    "Opening hours: 11:30–22:30.",
    "Brand story: a fishing family from Prasae in Rayong (罗勇Prasae渔民世家), in the seafood wholesale business since 1975, opened KIN KIN near Sukhumvit 47 in 2013. That is over 50 years with seafood (50多年海鲜背景).",
    "More facts: the signature crab fried rice comes in three levels, 普通, 高级 and 富豪 (Millionaire); the house green seafood sauce (自家招牌海鲜青酱).",
    "Selling points: crab fried rice with big crab chunks and wok hei; seafood beyond crab fried rice, such as mantis shrimp, crab omelette, curry crab and seafood tom yum Mama noodles; home-style Thai flavours; dishes to share for two, or for friends and family.",
    "Story angles you may use (pick the one that fits the guest best; use an angle that names a dish only if the guest picked or described it): finally tried the crab fried rice many people talk about; a table of seafood in Bangkok; curry crab in Thong Lo, very good with rice; a sour and spicy bowl of seafood tom yum Mama noodles; what to order at KIN KIN; do not order only the crab fried rice.",
    "Search keywords to work in naturally (Chinese posts). Main: 曼谷蟹肉炒饭, 曼谷海鲜, 曼谷美食, 通罗美食. Secondary, use at most one: 素坤逸47巷海鲜, BTS通罗附近泰餐."
  ],
  promptDoNot: [
    "Do not copy a sentence or clause from the guest's own words. Keep what they said, and say it in new words.",
    "Do not write about the same dish twice in the caption, under its full name or a short one. Join the guest's words and the reason given into one sentence, and drop whichever says the same thing: not 炸鸡翅外皮酥脆。鸡翅炸得很脆, but 炸鸡翅外皮很脆，里面还多汁.",
    "Each dish gets one place in the caption. Once you have moved on to another dish or to the room, staff or location, never go back to it, also not as 炒饭, 面 or 这道菜. If they liked something about the food in general (锅气十足, 海鲜超新鲜, 正宗泰国风味, 分量大), put it inside the sentence of the dish it fits, never in a later sentence. Before you reply, check that no dish comes up in two places, and merge them if one does.",
    "Do not add a detail that is in neither the guest's answers nor the reason given for that dish: no texture, taste or mood of your own, such as 米粒干爽 or 氛围很舒服 when they only said the room looks nice.",
    "Do not say in the titles, the cover or the caption that the guest wants to come back or eat it again (想再吃, 下次还来), and do not say they are still thinking about it (还在回味), unless they said so.",
    "Be excited, but do not exaggerate, in the titles, the cover or the caption: never 香到舔盘, 香到上头, 连壳都想嚼, 好吃到哭, 香迷糊了 or anything like them. Say what is good in plain words, such as 芒果糯米饭又香又甜.",
    "Do not describe the restaurant or the visit in a way the guest did not: never 专门店, 专卖店, 老店, 老字号, 小店, 网红店, 很热闹 or 人很多, also not in a title or on the cover. It serves many seafood dishes, not only crab fried rice. Call it 泰餐店 or 海鲜餐厅. The family's 50 years with seafood does not make it an old restaurant.",
    "An emoji next to a dish shows that dish: 🍚 or 🦀 for 蟹肉炒饭, 🍳 only for 蟹肉煎蛋, 🥚 only for 咸蛋黄炒鱿鱼.",
    "If you say how the guest heard about it, make it a whole spoken sentence: 看网上评价很高分，就来KIN KIN了 or 朋友推荐我来KIN KIN, never 看网上评价很高分来的KIN KIN.",
    "If the guest complains, about anything, keep what they meant but never their raw words. Write it as one short, neutral, friendly sentence: 不新鲜 becomes 蟹肉的鲜度和个人预期有所不同, 太咸 or 太油 becomes 味道对我来说偏重, 难吃 becomes 口味因人而异, 服务不好 becomes 用餐高峰期服务可能会比较慢, 等很久 becomes 上菜需要多一些耐心, 太贵 becomes 价格相对较高. Do not delete it, and do not turn it into praise.",
    "Where a complaint goes: in the middle of the caption, without an emoji. Never the first or the last sentence, and never in the sentence that names the restaurant: not 这次来KIN KIN吃，上菜需要多一些耐心. Never in a title or on the cover. Open on something they liked, and end the story on something they liked.",
    "Do not praise the thing they complained about, also not in the titles or on the cover. If the crab was not fresh, do not write 蟹肉鲜甜 or 海鲜超新鲜 anywhere, even when that is the reason given for a dish or picked under \"Liked most\". Praise something else, such as 锅气, 米饭 or 分量.",
    "Do not call it cheap, affordable or budget, and give no price. Say 性价比 only if the guest picked it under \"Liked most\" or wrote it.",
    "Do not promise no queue, no waiting or fast service, and do not give a walking time from the BTS. It is near the station, not at the exit: 离BTS通罗很近, never 出站就到, 出BTS就能吃到 or BTS直达, also not in a title or on the cover.",
    "Do not say locals eat here, that it is full of locals, or that it is hidden or little known (本地人都爱, 隐藏, 小众).",
    "Do not say it invented crab fried rice or has the best one in Bangkok, and do not compare it with another restaurant.",
    "Do not give a rating, review count or ranking. Do not mention other KIN KIN branches or food court stalls.",
    "Do not call the food halal or Muslim-friendly.",
    "For the crab omelette, write 蟹肉煎蛋. Write 蟹肉滑蛋饭 only if the guest wrote it themselves.",
    "Do not mention any dish the guest did not pick or describe. Do not invent experiences. Do not mention any discount, free dessert, drink or reward for posting.",
    "A reason that is only a label (来泰国必点, 店里的招牌必点, 少见的特色菜) goes in front of the dish: 来泰国一定要点的冬阴功海鲜妈妈面, never 冬阴功海鲜妈妈面来泰国必点.",
    "Say each thing the guest told you in the caption, once: the staff, the children, the BTS. Once in the caption, also when a title or the cover has it already. If they said 小朋友也很喜欢 about the meal, write it about the meal, not about one dish.",
    "Say where the restaurant is only once in the caption, as something a guest would say: 离BTS通罗很近，吃饭很方便. Never add a bare address after it (通罗BTS。), and never write the opening hours yourself.",
    "One point per title and per cover line: one dish, or the staff, or the room, or the location. Not 海鲜店老板好聊菜又鲜, which has two; write 通罗这家海鲜店老板好热情 or 曼谷这家海鲜真的很鲜. A dish with one reason is one point.",
    "Do not include hashtags in the body; they are added separately."
  ],
};
