import { Check, Link2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { PlanSearch } from "@/lib/schedule/url-state";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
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
          : "复制当前课表链接"}
    </Button>
  );
}
