import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ShareButton } from "@/components/schedule/ShareButton";

const search = { t: "FALL" as const, s: "STA2001~FALL_L01" };

describe("share link copy", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("falls back to execCommand when the clipboard API is missing", async () => {
    // 裸 IP 的 HTTP 部署不是安全上下文，navigator.clipboard 不存在。
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    const execCommand = vi.fn(() => true);
    document.execCommand = execCommand;

    render(<ShareButton search={search} />);
    fireEvent.click(screen.getByRole("button"));

    await waitFor(() => expect(execCommand).toHaveBeenCalledWith("copy"));
    expect(await screen.findByText("已复制")).toBeTruthy();
  });

  it("reports failure instead of pretending the link was copied", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    document.execCommand = vi.fn(() => false);

    render(<ShareButton search={search} />);
    fireEvent.click(screen.getByRole("button"));

    expect(await screen.findByText("复制失败，请复制地址栏")).toBeTruthy();
  });

  it("uses the clipboard API when it is available", async () => {
    const writeText = vi.fn((text: string) => Promise.resolve(text));
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(<ShareButton search={search} />);
    fireEvent.click(screen.getByRole("button"));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const url = writeText.mock.calls[0]![0];
    expect(url).toContain("t=FALL");
    expect(decodeURIComponent(url)).toContain("s=STA2001~FALL_L01");
  });
});
