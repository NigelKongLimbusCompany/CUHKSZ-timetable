import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";

import { formatMessage, translate, type Lang, type MessageKey } from "./core";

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
    (key: MessageKey, vars?: Record<string, string | number>) =>
      formatMessage(translate(key, lang), vars),
    [lang],
  );
  const value = useMemo<LanguageContextValue>(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

const FALLBACK: LanguageContextValue = {
  lang: "zh-Hans",
  setLang: () => undefined,
  t: (key, vars) => formatMessage(translate(key, "zh-Hans"), vars),
};

/** 没有 Provider 时按简体渲染，组件可以单独挂载（测试、Storybook）。 */
export function useI18n(): LanguageContextValue {
  return useContext(LanguageContext) ?? FALLBACK;
}
