/** Pixel-art NPC portrait canvas renderer for Cinematic Dialogue [REQ-P9-26]. */
import type { CityNpcDef } from "@dc2d/content";

const SKIN_HEX: Readonly<Record<CityNpcDef["appearance"]["skin"], string>> = {
  fair: "#f5d0b5", warm: "#e8b892", tan: "#d0996c", bronze: "#a56c43", deep: "#6e4228",
};

const HAIR_HEX: Readonly<Record<CityNpcDef["appearance"]["hairColor"], string>> = {
  brown: "#5c3a21", black: "#18181b", blonde: "#eab308", red: "#b91c1c", silver: "#cbd5e1",
  teal: "#0d9488", auburn: "#7c2d12", midnight: "#1e1b4b", white: "#f8fafc",
};

const TUNIC_HEX: Readonly<Record<string, string>> = {
  barkeep: "#92400e", artisan: "#0369a1", guard: "#475569", merchant: "#991b1b",
  blacksmith: "#7c2d12", guide: "#166534", townsfolk: "#4f46e5",
};

export function paintNpcPortrait(canvas: HTMLCanvasElement, npc: CityNpcDef, mouthOpen: boolean): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = TUNIC_HEX[npc.role] ?? "#334155";
  ctx.fillRect(6, 21, 20, 11);
  ctx.fillStyle = SKIN_HEX[npc.appearance.skin];
  ctx.fillRect(9, 8, 14, 13);
  ctx.fillStyle = HAIR_HEX[npc.appearance.hairColor];
  if (npc.appearance.hairStyle !== "bald") {
    ctx.fillRect(8, 5, 16, 5);
    ctx.fillRect(8, 9, 2, 7);
    ctx.fillRect(22, 9, 2, 7);
  }
  ctx.fillStyle = "#090d14";
  ctx.fillRect(12, 13, 2, 2);
  ctx.fillRect(18, 13, 2, 2);
  ctx.fillStyle = mouthOpen ? "#7f1d1d" : "#451a03";
  ctx.fillRect(14, 18, 4, mouthOpen ? 2 : 1);
}
