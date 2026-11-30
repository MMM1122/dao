/**
 * The sixty-four hexagrams in the King Wen (文王) sequence.
 *
 * Each row: [King Wen number, Chinese name, pinyin, common English rendering,
 *            upper trigram, lower trigram, theme (zh), theme (en)].
 *
 * Sources: hexagram names and the upper/lower trigram composition follow the
 * received text of the 周易 (Zhou Yi), which is public domain. English names are
 * conventional short renderings widely used in the literature. The one-line
 * "themes" are ORIGINAL concise keyword summaries written for this app — they are
 * not quotations from any modern translation and are not divinatory advice.
 */
export type HexRow = [number, string, string, string, string, string, string, string];

export const HEXAGRAM_ROWS: HexRow[] = [
  [1, "乾", "Qián", "The Creative", "乾", "乾", "刚健、持续的创造力", "sustained creative force"],
  [2, "坤", "Kūn", "The Receptive", "坤", "坤", "承载、顺应与包容", "receptivity, support, yielding"],
  [3, "屯", "Zhūn", "Difficulty at the Beginning", "坎", "震", "初生时的艰难与积聚", "the struggle of beginnings"],
  [4, "蒙", "Méng", "Youthful Folly", "艮", "坎", "蒙昧待启，求教", "inexperience seeking instruction"],
  [5, "需", "Xū", "Waiting", "坎", "乾", "等待时机，有所准备", "patient, prepared waiting"],
  [6, "讼", "Sòng", "Conflict", "乾", "坎", "争执与其代价", "dispute and its cost"],
  [7, "师", "Shī", "The Army", "坤", "坎", "组织、纪律与统领", "organization and discipline"],
  [8, "比", "Bǐ", "Holding Together", "坎", "坤", "亲近、联合", "union and affiliation"],
  [9, "小畜", "Xiǎo Chù", "Small Taming", "巽", "乾", "以小蓄大，暂时的约束", "small restraint, gradual accumulation"],
  [10, "履", "Lǚ", "Treading", "乾", "兑", "谨慎行事，循礼而行", "careful conduct"],
  [11, "泰", "Tài", "Peace", "坤", "乾", "上下交通，通泰", "flow between above and below"],
  [12, "否", "Pǐ", "Standstill", "乾", "坤", "上下不交，闭塞", "blockage, lack of exchange"],
  [13, "同人", "Tóng Rén", "Fellowship", "乾", "离", "与人同心", "fellowship and shared purpose"],
  [14, "大有", "Dà Yǒu", "Great Possession", "离", "乾", "丰盛所有", "abundance held"],
  [15, "谦", "Qiān", "Modesty", "坤", "艮", "谦逊而有余", "modesty and balance"],
  [16, "豫", "Yù", "Enthusiasm", "震", "坤", "和乐、预备", "enthusiasm and readiness"],
  [17, "随", "Suí", "Following", "兑", "震", "随顺时势", "following, adapting"],
  [18, "蛊", "Gǔ", "Work on the Decayed", "艮", "巽", "整治积弊", "repairing what has decayed"],
  [19, "临", "Lín", "Approach", "坤", "兑", "临近、督导", "approach and oversight"],
  [20, "观", "Guān", "Contemplation", "巽", "坤", "观察与示范", "observation and contemplation"],
  [21, "噬嗑", "Shì Kè", "Biting Through", "离", "震", "排除阻隔", "biting through obstacles"],
  [22, "贲", "Bì", "Grace", "艮", "离", "文饰与形式", "adornment and form"],
  [23, "剥", "Bō", "Splitting Apart", "艮", "坤", "剥落、衰退", "erosion and decline"],
  [24, "复", "Fù", "Return", "坤", "震", "回复、转机", "return, turning point"],
  [25, "无妄", "Wú Wàng", "Innocence", "乾", "震", "不妄为，顺其自然", "without pretense"],
  [26, "大畜", "Dà Chù", "Great Taming", "艮", "乾", "蓄养大德", "great accumulation and restraint"],
  [27, "颐", "Yí", "Nourishment", "艮", "震", "颐养、所养", "nourishment"],
  [28, "大过", "Dà Guò", "Great Exceeding", "兑", "巽", "过度与临界", "excess, critical load"],
  [29, "坎", "Kǎn", "The Abysmal", "坎", "坎", "重险，诚信以渡", "repeated danger, flowing through"],
  [30, "离", "Lí", "The Clinging", "离", "离", "依附、光明", "clarity and attachment"],
  [31, "咸", "Xián", "Influence", "兑", "艮", "感应", "mutual influence"],
  [32, "恒", "Héng", "Duration", "震", "巽", "恒久", "duration and constancy"],
  [33, "遯", "Dùn", "Retreat", "乾", "艮", "退避", "strategic retreat"],
  [34, "大壮", "Dà Zhuàng", "Great Power", "震", "乾", "强盛而需节制", "great strength, needing restraint"],
  [35, "晋", "Jìn", "Progress", "离", "坤", "上进", "advance and progress"],
  [36, "明夷", "Míng Yí", "Darkening of the Light", "坤", "离", "光明受损，韬晦", "light concealed"],
  [37, "家人", "Jiā Rén", "The Family", "巽", "离", "家庭与角色", "household and roles"],
  [38, "睽", "Kuí", "Opposition", "离", "兑", "乖离、差异", "divergence"],
  [39, "蹇", "Jiǎn", "Obstruction", "坎", "艮", "行路艰难", "obstruction"],
  [40, "解", "Xiè", "Deliverance", "震", "坎", "解除、舒缓", "release"],
  [41, "损", "Sǔn", "Decrease", "艮", "兑", "减损以益", "decrease"],
  [42, "益", "Yì", "Increase", "巽", "震", "增益", "increase"],
  [43, "夬", "Guài", "Breakthrough", "兑", "乾", "决断", "resolution, breakthrough"],
  [44, "姤", "Gòu", "Coming to Meet", "乾", "巽", "相遇", "encounter"],
  [45, "萃", "Cuì", "Gathering Together", "兑", "坤", "聚集", "gathering"],
  [46, "升", "Shēng", "Pushing Upward", "坤", "巽", "渐升", "gradual ascent"],
  [47, "困", "Kùn", "Oppression", "兑", "坎", "困穷", "exhaustion, constraint"],
  [48, "井", "Jǐng", "The Well", "坎", "巽", "井养不穷", "the well, shared resource"],
  [49, "革", "Gé", "Revolution", "兑", "离", "变革", "transformation"],
  [50, "鼎", "Dǐng", "The Cauldron", "离", "巽", "鼎新、养贤", "the cauldron, renewal"],
  [51, "震", "Zhèn", "The Arousing", "震", "震", "震动、警醒", "shock, awakening"],
  [52, "艮", "Gèn", "Keeping Still", "艮", "艮", "止", "stillness"],
  [53, "渐", "Jiàn", "Development", "巽", "艮", "循序渐进", "gradual development"],
  [54, "归妹", "Guī Mèi", "The Marrying Maiden", "震", "兑", "归宿与名分", "subordinate position"],
  [55, "丰", "Fēng", "Abundance", "震", "离", "丰盛之极", "peak abundance"],
  [56, "旅", "Lǚ", "The Wanderer", "离", "艮", "羁旅", "the traveler"],
  [57, "巽", "Xùn", "The Gentle", "巽", "巽", "顺入、渗透", "gentle penetration"],
  [58, "兑", "Duì", "The Joyous", "兑", "兑", "喜悦、交流", "joy and exchange"],
  [59, "涣", "Huàn", "Dispersion", "巽", "坎", "涣散与重聚", "dispersion"],
  [60, "节", "Jié", "Limitation", "坎", "兑", "节制", "limitation, measure"],
  [61, "中孚", "Zhōng Fú", "Inner Truth", "巽", "兑", "内心诚信", "inner sincerity"],
  [62, "小过", "Xiǎo Guò", "Small Exceeding", "震", "艮", "小有过越", "small excess"],
  [63, "既济", "Jì Jì", "After Completion", "坎", "离", "已成，需守", "completion, maintaining"],
  [64, "未济", "Wèi Jì", "Before Completion", "离", "坎", "未完成，仍在过程中", "not yet complete"],
];

export const HEXAGRAM_SOURCE = {
  zh: "卦名与上下卦组成依据《周易》传世本（公有领域）；英文名为常见通用译名；主题关键词为本应用原创的简短概括。",
  en: "Names and trigram composition follow the received Zhou Yi text (public domain). English names are conventional renderings. Theme keywords are original concise summaries written for this app.",
};
