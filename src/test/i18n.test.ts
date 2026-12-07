import { describe, expect, it } from "vitest";

import { EN } from "@/i18n/en";
import { normalizeLang, translate } from "@/i18n";
import { ZH_HANS } from "@/i18n/messages";
import { convertChinese as translateText } from "@/lib/chinese-variant";

describe("message catalogs", () => {
  it("keeps the English catalog complete", () => {
    const missing = Object.keys(ZH_HANS).filter((key) => !(key in EN));
    expect(missing).toEqual([]);
  });

  it("has no untranslated English entry", () => {
    const same = Object.entries(EN).filter(
      ([key, value]) => value === ZH_HANS[key as keyof typeof ZH_HANS],
    );
    expect(same).toEqual([]);
  });
});

describe("translate", () => {
  it("returns the simplified source as is", () => {
    expect(translate("action.export", "zh-Hans")).toBe("导出日历");
  });

  it("converts to traditional for zh-Hant", () => {
    expect(translate("action.export", "zh-Hant")).toBe("導出日曆");
    expect(translate("term.spring", "zh-Hant")).toBe("春季");
  });

  it("returns English for en", () => {
    expect(translate("action.export", "en")).toBe("Export calendar");
  });
});

describe("normalizeLang", () => {
  it("falls back to simplified for unknown values", () => {
    expect(normalizeLang("fr")).toBe("zh-Hans");
    expect(normalizeLang(null)).toBe("zh-Hans");
    expect(normalizeLang("en")).toBe("en");
  });
});

describe("traditional conversion covers the app vocabulary", () => {
  const cases: [string, string][] = [
    ["导出日历", "導出日曆"],
    ["检测冲突", "檢測衝突"],
    ["主办单位", "主辦單位"],
    ["教务系统", "教務系統"],
    ["2026 AI Vibe Coding 大赛", "2026 AI Vibe Coding 大賽"],
    ["复制当前课表链接", "複製當前課表鏈接"],
    ["载入示例课表", "載入示例課表"],
    ["保存后仍差学分", "保存後仍差學分"],
    ["搜索课程", "搜索課程"],
    ["周一至周六", "週一至週六"],
  ];

  it("converts the app's own wording", () => {
    for (const [simplified, traditional] of cases) {
      expect(translateText(simplified, "traditional"), simplified).toBe(traditional);
    }
  });
});
