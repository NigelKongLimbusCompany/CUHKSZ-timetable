import { LANGS, LANG_LABELS, useI18n } from "@/i18n";
import { cn } from "@/lib/utils";

/** 三档语言切换：简 / 繁 / EN。语言写在 URL 的 ?lang= 上，SSR 与分享都会带上。 */
export function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  return (
    <div
      role="group"
      aria-label={t("lang.label")}
      className="inline-flex items-center gap-0.5 rounded-full border border-border bg-background p-0.5"
    >
      {LANGS.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={lang === value}
          onClick={() => setLang(value)}
          className={cn(
            "cursor-pointer rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors",
            lang === value
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {LANG_LABELS[value]}
        </button>
      ))}
    </div>
  );
}
