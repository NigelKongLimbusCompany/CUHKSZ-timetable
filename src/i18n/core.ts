import { convertChinese } from "@/lib/chinese-variant";

import { EN } from "./en";
import { ZH_HANS, type MessageKey } from "./messages";

export type Lang = "zh-Hans" | "zh-Hant" | "en";

export const LANGS: readonly Lang[] = ["zh-Hans", "zh-Hant", "en"];

export const LANG_LABELS: Record<Lang, string> = {
  "zh-Hans": "简",
  "zh-Hant": "繁",
  en: "EN",
};

export function isLang(value: unknown): value is Lang {
  return value === "zh-Hans" || value === "zh-Hant" || value === "en";
}

export function normalizeLang(value: unknown): Lang {
  return isLang(value) ? value : "zh-Hans";
}

export function formatMessage(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in vars ? String(vars[name]) : whole,
  );
}

/** 简体原文 → 目标语言。英文缺键时退回简体，繁体走字形转换。 */
export function translate(key: MessageKey, lang: Lang): string {
  const simplified = ZH_HANS[key];
  if (lang === "en") return EN[key] ?? simplified;
  if (lang === "zh-Hant") return convertChinese(simplified, "traditional");
  return simplified;
}

export type { MessageKey };
