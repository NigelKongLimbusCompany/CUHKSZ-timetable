// 大赛「Required Attribution」要求的统一署名，逐字保留，不要在别处另写一份。
export const COMPETITION_ZH = "2026 AI Vibe Coding 大赛";
export const ORGANIZER_ZH = "主办单位 | 香港中文大学（深圳）人文社科学院跨文化交流学科部";
export const COMPETITION_EN = "2026 AI Vibe Coding Competition";
export const ORGANIZER_EN = [
  "Presented by the Division of Intercultural Communication",
  "School of Humanities and Social Science",
  "The Chinese University of Hong Kong, Shenzhen",
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card/70">
      <div className="mx-auto grid w-full max-w-[1500px] gap-2.5 px-3.5 py-4 text-sm sm:px-4">
        <div data-testid="attribution">
          <p className="font-display font-semibold">{COMPETITION_ZH}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{ORGANIZER_ZH}</p>
        </div>
        <div className="text-xs text-muted-foreground">
          <p className="font-medium">{COMPETITION_EN}</p>
          {ORGANIZER_EN.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          培养方案整理自公开修读办法，课程与开课信息抓取自公开课程目录；部分班别缺少上课时间，互斥与先修关系为手工补充。实际选课与毕业审核请以学校教务系统为准，本页未使用任何学校官方标识。
        </p>
      </div>
    </footer>
  );
}
