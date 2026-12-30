import type { BrandConfig } from "@/lib/brands/types";

/**
 * KIN NUA: content from the onboarding tracker sheet (tabs "3- Brand AI Setup" and "2- Brand Info", read 29 Dec 2026).
 * The questions are still "Draft" there, waiting for client approval. Where the tabs differ, tab 3 is used (Q2 has its
 * 9 dishes). Thai labels that are not in the sheet were drafted by Claude and still need a native check.
 */
export const KINNUA: BrandConfig = {
  id: "kinnua",
  displayName: "KIN NUA",
  headerSub: "Sukhumvit 47, Bangkok",
  storeName: "Sukhumvit 47",
  defaultUiLanguage: "en",
  /** The brown of the client's icon and of "ESAN SEAFOOD" in the logo. */
  theme: {
    bg: "#fbf7f4",
    card: "#ffffff",
    ink: "#2e1d16",
    mute: "#7a6055",
    line: "#ecdcd3",
    deep: "#a16048",
    accentSoft: "#f6e9e2",
  },
  logo: { src: "/brands/kinnua.png", width: 352, height: 352, round: true },
  postRules: {
    area: "通罗",
    // Never 东北菜 on its own: to a Chinese reader that is food from north-east China.
    titleWords: ["泰餐", "曼谷", "通罗", "伊善", "泰国东北菜"],
    nameWords: ["KIN NUA", "KINNUA"],
    placeWords: ["通罗区", "通罗", "素坤逸", "Thonglor", "Thong Lo", "Sukhumvit"],
    name: "KIN NUA",
    address: "857 Sukhumvit（kinkin旁边）",
    hours: "11:30–22:30",
    // The client's list for the cover, 30 Dec 2026.
    coverSearch: {
      places: [[
        "通罗", "Thonglor", "thonglor", "Thong lor", "thong lor", "素坤逸",
        "Bts thonglor", "BTS thonglor", "BTS Thonglor", "bts thonglor", "bts thong lor", "BTS Thong Lor",
      ]],
      even: true,
      foods: ["好吃的伊善菜"],
    },
    titlePlace: "(?:BTS\\s*)?(?:通罗区?|Thong ?Lor?(?![a-z]))(?:\\s*BTS|站)?|素坤逸(?:路?\\d+[巷号]|路)?|(?:\\d+ ?)?Sukhumvit(?: Road| Rd\\.?)?(?: ?\\d+)?",
  },
  coverSet: "alt",
  nameIntros: [
    "open with the visit and say in a second clause what food it is, like 这次来KIN NUA吃，是家伊善菜",
    "open with the visit and nothing about what kind of place it is, like 这次来KIN NUA吃",
    "open with the name and one dish the guest recommends, like KIN NUA的烧烤很好吃 (use their dish, not 烧烤)",
    "open with a dish the guest ate there, like 在KIN NUA吃到的刺身很新鲜 (use their dish, not 刺身)",
    "open with the name and what the guest liked that is not a dish, like KIN NUA的店员很热情 (use what they liked)",
    "open with the food or a feeling and bring up the name only in the second or third sentence, like 这顿伊善菜吃得很过瘾。KIN NUA的蘸酱有好几种",
    "open with the kind of food, like 想吃伊善菜可以来KIN NUA",
  ],
  /** The list we were given on 29 Dec 2026. The model writes KIN NUA and BTS通罗; the server puts in the drawn spelling. */
  spellings: {
    name: {
      words: "\\bkin ?nua\\b",
      list: ["kinnua", "Kinnua", "kin nua", "Kin nua", "Kin Nua", "KINNUA", "KIN NUA"],
    },
    address: [
      "857 Sukhumvit",
      "素坤逸47巷附近",
      "BTS通罗",
      "通罗BTS",
      "857 Sukhumvit（近thonglor bts）",
      "857 Sukhumvit（近Thonglor bts）",
      "素坤逸47巷（thonglor bts）",
      "素坤逸47巷（BTS thonglor）",
      "kinkin旁边",
      "素坤逸47巷（kinkin旁边）",
      "857 Sukhumvit（kinkin旁边）",
    ],
    addressWords:
      "(?:曼谷)?(?:857 ?Sukhumvit(?: Rd\\.?| Road)?|素坤逸路?857号|素坤逸路?47巷)(?:附近)?(?:\\s*[（(][^）)]*[）)]|[\\s，,、]*kin ?kin旁边?)?|kin ?kin旁边?",
    station: {
      words: "BTS\\s*(?:通罗|Thong ?Lor?)站?|(?:通罗|Thong ?Lor?)\\s*BTS站?|(?:通罗|Thong ?Lor?)站",
      list: [
        "BTS通罗", "通罗BTS", "bts通罗", "通罗bts", "Bts通罗", "通罗Bts",
        "BTS Thonglor", "bts Thonglor", "bts thonglor", "thonglor站", "Bts thonglor",
      ],
    },
    hours: ["11:30–22:30", "11:30am-10:30pm", "早上11:30到晚上10:30", "开到晚上10:30"],
  },
  ui: {
    zh: {
      name: "KIN NUA",
      fail: "写的时候出了点问题，请再试一次。",
      limit: "尝试太频繁了，请稍等一下再试。",
      removePhoto: "删除照片",
      shareSubtitle: "点小红书，复制文案后发布。",
    },
    en: {
      name: "KIN NUA",
      fail: "Something went wrong while writing. Please try again.",
      limit: "Too many tries at once. Please wait a moment and try again.",
      removePhoto: "Remove photo",
      shareSubtitle: "Tap Rednote, copy the text, then publish.",
    },
    th: {
      name: "KIN NUA",
      fail: "เกิดข้อผิดพลาดระหว่างเขียน กรุณาลองอีกครั้ง",
      limit: "ลองบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่",
      removePhoto: "ลบรูป",
      shareSubtitle: "แตะเสี่ยวหงชู คัดลอกข้อความ แล้วโพสต์",
    },
  },
  q1: [
    { en: "Esan flavours", th: "รสชาติอีสาน", zh: "伊善风味" },
    { en: "Very fresh ingredients", th: "วัตถุดิบสดมาก", zh: "食材很新鲜" },
    { en: "Bold yet well-balanced flavours", th: "รสจัดจ้านแต่กลมกล่อม", zh: "味道浓郁又平衡" },
    { en: "Many Esan dipping sauces to try", th: "มีน้ำจิ้มอีสานให้ลองหลายแบบ", zh: "多种伊善蘸酱可以尝试" },
    { en: "Stunning cave-inspired interior", th: "ร้านตกแต่งสไตล์ถ้ำ สวยมาก", zh: "洞穴风格装修超出片" },
    { en: "Warm and cosy", th: "อบอุ่น นั่งสบาย", zh: "温馨舒适" },
    { en: "Staff explained and recommended dishes", th: "พนักงานอธิบายและแนะนำเมนู", zh: "店员会讲解和推荐菜品" },
    { en: "Perfect for dates and gatherings", th: "เหมาะกับเดตและสังสรรค์", zh: "适合约会和聚会" },
    { en: "Others", th: "อื่นๆ", zh: "其他" },
  ],
  q2: [
    {
      en: "Golden Pomfret Sashimi",
      th: "ปลาจะระเม็ดน้ำจิ้มอีสาน",
      zh: "金鲳鱼刺身",
      promptZh: "金鲳鱼刺身",
      coverZh: "刺身",
      reasonsZh: ["鱼肉很新鲜，完全没有腥味", "鱼肉很厚实，脆甜清爽", "搭配蘸料层次感更丰富", "蘸上不同蘸料一起吃，每一个都超特别"],
    },
    {
      en: "Esan Trevally Herbal Hot Pot",
      th: "แจ่วฮ้อนปลา",
      zh: "东北海鱼火锅",
      promptZh: "东北海鱼火锅",
      coverZh: "鱼火锅",
      reasonsZh: ["药材汤底有胡椒的香味", "鱼片很新鲜", "很下饭", "汤很鲜甜，喝完胃暖暖的"],
    },
    {
      en: "Pickled Sea Crab in Fish Sauce",
      th: "ปูไข่ดอง",
      zh: "鱼露腌膏蟹",
      promptZh: "鱼露腌膏蟹",
      coverZh: "腌膏蟹",
      reasonsZh: ["螃蟹的膏很多", "鱼露腌制很鲜甜", "完全不会有腥味"],
    },
    {
      en: "Sashimi Som Tum",
      th: "ตำซาซิมิ",
      zh: "刺身青木瓜沙拉",
      promptZh: "刺身青木瓜沙拉",
      coverZh: "刺身沙拉",
      reasonsZh: ["整体很清爽", "来泰国必点的青木瓜沙拉", "加了刺身的沙拉整体更丰富", "刺身很新鲜，没有腥味"],
    },
    {
      en: "Avocado Som Tum with Mango & Salmon",
      th: "ตำอะโวคาโด้",
      zh: "牛油果芒果三文鱼沙拉",
      promptZh: "牛油果芒果三文鱼沙拉",
      coverZh: "沙拉",
      reasonsZh: ["酱料微辣带点咸甜，搭配起来更有层次感", "三文鱼很新鲜，搭配水果也很清爽", "整体很解腻"],
    },
    {
      en: "Raw Marinated Mantis Shrimp",
      th: "กั้งดอง",
      zh: "生腌皮皮虾",
      promptZh: "生腌皮皮虾",
      coverZh: "生腌皮皮虾/皮皮虾",
      reasonsZh: ["皮皮虾很新鲜", "搭配自制酱料很好吃"],
    },
    {
      en: "Grilled Seafood Platter",
      th: "ทะเลเผา",
      zh: "炭烤海鲜拼盘",
      promptZh: "炭烤海鲜拼盘",
      coverZh: "烤海鲜拼盘",
      reasonsZh: ["选择困难症直接点这个，有多种海鲜", "炭烤的风味很香", "搭配他们自家的蘸酱很香", "海鲜都很大只鲜甜"],
    },
    {
      en: "Grilled River Prawn & Esan Vegetable Salad",
      th: "กุ้งแม่น้ำเผากับสลัดผักอีสาน",
      zh: "烤河虾配泰式沙拉",
      promptZh: "烤河虾配泰式沙拉",
      coverZh: "烤河虾",
      reasonsZh: ["河虾超大只", "河虾肉质很紧实，吃起来很爽", "搭配沙拉很解腻，会想要一直吃", "烤了之后还是有保留鲜甜的风味"],
    },
    {
      en: "Spicy & Sour Pork Backbone Soup",
      th: "ต้มเล้งแซ่บ",
      zh: "火山排骨",
      promptZh: "火山排骨",
      coverZh: "火山排骨",
      reasonsZh: ["泰国超有名的一道菜", "排骨软烂，容易脱骨", "汤汁酸辣很开胃", "泰式风味"],
    },
    { en: "Others", th: "อื่นๆ", zh: "其他" },
  ],
  q5QuickPicks: ["TH", "SG", "MY", "CN", "HK", "TW"],
  q5Others: (
    "AE AR AT AU BD BE BN BR CA CH CL CO CZ DE DK EG ES FI FR GB GR HU ID IE IL IN IR IT JP KH KR KZ LA LK MM MN MO MX " +
    "NL NO NP NZ PH PK PL PT QA RO RU SA SE TR UA US VN ZA"
  ).split(" "),
  q6: [
    "฿1–200", "฿200–400", "฿400–600", "฿600–800", "฿800–1,000", "฿1,000–1,200",
    "฿1,200–1,400", "฿1,400–1,600", "฿1,600–1,800", "฿1,800–2,000", "฿2,000+",
  ],
  q3MinWords: 10,
  q8MaxLength: 40,
  // No dianpingShopId: the sheet says there is no Dianping shop and posts go to Rednote only.
  hashtags: {
    fixed: ["#kinnua曼谷"],
    pool: [
      "#曼谷泰餐", "#曼谷必吃泰餐", "#伊善菜", "#泰国东北菜", "#曼谷东北菜", "#曼谷必吃海鲜", "#曼谷新餐厅",
      "#大声安利本地美食", "#新店打卡", "#更有特色的海鲜餐厅", "#探店分享", "#宝藏餐厅分享", "#曼谷打卡", "#泰餐",
      "#曼谷必吃", "#美食安利", "#通罗区", "#曼谷通罗", "#洞穴餐厅",
    ],
    pickFromPool: 4,
  },
  promptTone: "像朋友推荐，热情兴奋 (like a friend's recommendation, warm and excited)",
  promptFacts: [
    "Name: KIN NUA (no Chinese name). A cave-themed restaurant for Esan food, the food of north-east Thailand, and seafood.",
    "Location: 857 Sukhumvit Road, near Soi 47, in the Thong Lo area (通罗), next to the restaurant Kin Kin; BTS Thong Lo is the nearest station.",
    "Opening hours: 11:30–22:30.",
    "Newly opened in November 2026.",
    "Brand story: the owner's family are fishermen from Rayong (罗勇渔民世家); \"from the sacred cave to the sea\" (从圣洞到大海), Esan cooking meets fresh seafood. The room is inspired by the rock of the Naga cave.",
    "Selling points: golden pomfret sashimi with 4 Esan dipping sauces, and the rest of the fish can be deep-fried until crisp; Esan herbal fish hot pot on a small clay stove, with the broth poured at the table; som tum made new with sashimi or with avocado and salmon; a cave-inspired room in warm light, good for dates and gatherings.",
    "Story angles you may use (pick the one that fits the guest best; use an angle that names a dish only if the guest picked or described it): Esan food in a cave-style room; one pomfret eaten two ways; the broth poured at the table; a green papaya salad unlike the usual one; what to order at KIN NUA; a place for a date or friends; a new restaurant in Thong Lo worth a visit.",
    "Search keywords to work in naturally. Main: 伊善菜, 泰国东北菜, 曼谷海鲜, 曼谷美食, KIN NUA. Secondary, use at most one: 曼谷金鲳鱼刺身, 刺身木瓜沙拉, 泰式草药鱼汤, 素坤逸47巷餐厅, 曼谷约会餐厅.",
  ],
  promptDoNot: [
    "A caption of only one or two sentences. Write at least 3, each ending with 。 or an emoji.",
    "没有腥味 about the restaurant or the room: it is only ever said of the fish, crab or shrimp.",
    "A description stuck in front of the name, such as 伊善海鲜餐厅KIN NUA or 洞穴风餐厅KIN NUA. Say what kind of place it is in a clause of its own, or leave it out.",
    "东北菜 on its own, which means food from north-east China: write 伊善菜 or 泰国东北菜. Never 伊森菜.",
    "Famous, most popular, best in Bangkok, No.1, a star rating or a review count. The restaurant is new.",
    "A 50-year-old or long-established restaurant: only the family's fishing business is old.",
    "That food is mild or not spicy, unless the guest said so. If spice comes up, say the level can be adjusted.",
    "Any health or food-safety claim about raw seafood, such as 生吃也很安全 or 不会拉肚子, or a promise that everything is always fresh.",
    "Cheap, budget, or any price the guest did not mention.",
    "Easy walk-in, no queue, no waiting, its own car park, or a walking time from BTS Thong Lo.",
    "A dish the guest did not pick or describe, an experience they did not have, or a discount, free drink or reward for posting.",
  ],
};
