export interface Preset {
  name: string;
  bg: string;
  fg: string;
}

/** Course block colors are user data, so they are hex values rather than design tokens. */
export const PRESETS: readonly Preset[] = [
  { name: "墨绿", bg: "#2f6f5e", fg: "#ffffff" },
  { name: "靛蓝", bg: "#3b5b92", fg: "#ffffff" },
  { name: "梅紫", bg: "#7a4f86", fg: "#ffffff" },
  { name: "石青", bg: "#4a5a66", fg: "#ffffff" },
  { name: "青瓷", bg: "#cfe6df", fg: "#1f4a3f" },
  { name: "天蓝", bg: "#d5e3f5", fg: "#24406e" },
  { name: "藕粉", bg: "#ead6ea", fg: "#55305e" },
  { name: "杏色", bg: "#f1dfc8", fg: "#5f3b1c" },
];

export const FALLBACK_PRESET: Preset = { name: "墨绿", bg: "#2f6f5e", fg: "#ffffff" };

export function presetAt(index: number): Preset {
  return PRESETS[index % PRESETS.length] ?? FALLBACK_PRESET;
}

export function isHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value);
}
