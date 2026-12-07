import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SiteFooter } from "@/components/Attribution";

// 大赛要求的署名必须逐字一致，改文案时这里会先报错。
const OFFICIAL_ATTRIBUTION = [
  "2026 AI Vibe Coding 大赛",
  "主办单位 | 香港中文大学（深圳）人文社科学院跨文化交流学科部",
  "2026 AI Vibe Coding Competition",
  "Presented by the Division of Intercultural Communication",
  "School of Humanities and Social Science",
  "The Chinese University of Hong Kong, Shenzhen",
];

describe("required attribution", () => {
  it("renders the official wording verbatim", () => {
    render(<SiteFooter />);
    const text = document.body.textContent?.replace(/\s+/g, " ") ?? "";
    for (const line of OFFICIAL_ATTRIBUTION) {
      expect(text).toContain(line);
    }
  });

  it("keeps the data disclaimer next to the attribution", () => {
    render(<SiteFooter />);
    expect(document.body.textContent).toContain("实际选课与毕业审核请以学校教务系统为准");
  });
});
