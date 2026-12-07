// 简体 ↔ 繁体字形转换。源码统一用简体，繁体只是渲染时的显示层。
// 有歧义的词（复→復/複、周→週/周）按多字词优先替换，再按字符表补齐。

const PHRASES: ReadonlyArray<readonly [string, string]> = [
  ["复制", "複製"],
  ["冲突", "衝突"],
  ["计划", "計劃"],
  ["周边", "周邊"],
  ["后台", "後台"],
  ["里面", "裡面"],
  ["发现", "發現"],
  ["头发", "頭髮"],
  ["日历", "日曆"],
];

const CHAR_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ["学", "學"],
  ["拟", "擬"],
  ["选", "選"],
  ["课", "課"],
  ["记", "記"],
  ["录", "錄"],
  ["档", "檔"],
  ["键", "鍵"],
  ["达", "達"],
  ["进", "進"],
  ["读", "讀"],
  ["门", "門"],
  ["并", "並"],
  ["为", "為"],
  ["划", "劃"],
  ["与", "與"],
  ["级", "級"],
  ["总", "總"],
  ["额", "額"],
  ["认", "認"],
  ["确", "確"],
  ["显", "顯"],
  ["条", "條"],
  ["标", "標"],
  ["注", "註"],
  ["说", "說"],
  ["请", "請"],
  ["单", "單"],
  ["错", "錯"],
  ["时", "時"],
  ["间", "間"],
  ["开", "開"],
  ["关", "關"],
  ["于", "於"],
  ["对", "對"],
  ["应", "應"],
  ["当", "當"],
  ["实", "實"],
  ["际", "際"],
  ["体", "體"],
  ["验", "驗"],
  ["计", "計"],
  ["统", "統"],
  ["变", "變"],
  ["数", "數"],
  ["据", "據"],
  ["图", "圖"],
  ["准", "準"],
  ["积", "積"],
  ["称", "稱"],
  ["这", "這"],
  ["个", "個"],
  ["规", "規"],
  ["则", "則"],
  ["设", "設"],
  ["获", "獲"],
  ["凭", "憑"],
  ["举", "舉"],
  ["专", "專"],
  ["业", "業"],
  ["结", "結"],
  ["历", "歷"],
  ["钟", "鐘"],
  ["点", "點"],
  ["线", "線"],
  ["组", "組"],
  ["项", "項"],
  ["领", "領"],
  ["页", "頁"],
  ["顺", "順"],
  ["题", "題"],
  ["类", "類"],
  ["试", "試"],
  ["处", "處"],
  ["备", "備"],
  ["参", "參"],
  ["双", "雙"],
  ["边", "邊"],
  ["让", "讓"],
  ["讨", "討"],
  ["论", "論"],
  ["详", "詳"],
  ["细", "細"],
  ["换", "換"],
  ["删", "刪"],
  ["联", "聯"],
  ["术", "術"],
  ["语", "語"],
  ["阶", "階"],
  ["节", "節"],
  ["周", "週"],
  ["舍", "舍"],
  ["院", "院"],
  ["华", "華"],
  ["签", "簽"],
  ["讲", "講"],
  ["师", "師"],
  ["楼", "樓"],
  ["层", "層"],
  ["径", "徑"],
  ["证", "證"],
  ["书", "書"],
  ["册", "冊"],
  ["导", "導"],
  ["览", "覽"],
  ["杂", "雜"],
  ["尽", "盡"],
  ["虽", "雖"],
  ["随", "隨"],
  ["隐", "隱"],
  ["检", "檢"],
  ["询", "詢"],
  ["问", "問"],
  ["号", "號"],
  ["码", "碼"],
  ["盘", "盤"],
  ["输", "輸"],
  ["钮", "鈕"],
  ["灯", "燈"],
  ["视", "視"],
];

const CHARS: Record<string, string> = Object.fromEntries(CHAR_PAIRS);
const REVERSE_CHARS: Record<string, string> = Object.fromEntries(
  CHAR_PAIRS.map(([simplified, traditional]) => [traditional, simplified]),
);
const REVERSE_PHRASES = PHRASES.map(
  ([simplified, traditional]) => [traditional, simplified] as const,
);

export type ChineseVariant = "simplified" | "traditional";

function applyPhrases(text: string, pairs: ReadonlyArray<readonly [string, string]>): string {
  let result = text;
  for (const [from, to] of pairs) {
    if (result.includes(from)) result = result.split(from).join(to);
  }
  return result;
}

function applyChars(text: string, map: Record<string, string>): string {
  let result = "";
  for (const char of text) result += map[char] ?? char;
  return result;
}

/** 只转换中文文本；ASCII、数字、课程代码原样返回。 */
export function convertChinese(text: string, variant: ChineseVariant): string {
  if (!text || !/[\u4e00-\u9fff]/.test(text)) return text;
  if (variant === "traditional") return applyChars(applyPhrases(text, PHRASES), CHARS);
  return applyChars(applyPhrases(text, REVERSE_PHRASES), REVERSE_CHARS);
}
