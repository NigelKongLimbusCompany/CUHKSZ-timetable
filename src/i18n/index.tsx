import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";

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

function format(text: string, vars?: Record<string, string | number>): string {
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

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  lang,
  setLang,
  children,
}: {
  lang: Lang;
  setLang: (lang: Lang) => void;
  children: ReactNode;
}) {
  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => format(translate(key, lang), vars),
    [lang],
  );
  const value = useMemo<LanguageContextValue>(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useI18n 必须在 LanguageProvider 内使用");
  return context;
}

export type { MessageKey };
