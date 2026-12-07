import { Check, Link2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { PlanSearch } from "@/lib/schedule/url-state";

async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 非安全上下文或权限被拒时走下面的兜底。
    }
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  area.style.fontSize = "16px";
  document.body.appendChild(area);
  try {
    area.select();
    area.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

export function ShareButton({ search }: { search: PlanSearch }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const hasPlan = Boolean(search.s);

  const copy = async () => {
    const params = new URLSearchParams();
    if (search.t) params.set("t", search.t);
    if (search.s) params.set("s", search.s);
    if (search.o) params.set("o", search.o);
    const query = params.toString();
    const url = `${window.location.origin}${window.location.pathname}${query ? `?${query}` : ""}`;
    setStatus((await copyText(url)) ? "copied" : "failed");
    window.setTimeout(() => setStatus("idle"), 2000);
  };

  return (
    <Button
      onClick={() => void copy()}
      size="sm"
      aria-live="polite"
      disabled={!hasPlan}
      title={hasPlan ? "复制后可分享给同学" : "课表为空，先加一门课"}
    >
      {status === "copied" ? <Check /> : <Link2 />}
      {status === "copied"
        ? "已复制"
        : status === "failed"
          ? "复制失败，请复制地址栏"
          : hasPlan
            ? "复制当前课表链接"
            : "先加一门课再分享"}
    </Button>
  );
}
