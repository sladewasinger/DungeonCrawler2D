/** 3D rig-matched static NPC bust portrait painter [REQ-P14-29][REQ-P14-30]. */
import { type CityNpcDef } from "@dc2d/content";
import type { ArmorEquipment } from "@dc2d/engine";
import { getCharacterPortraitUrl } from "../../render/character/characterSprites.js";

export type PortraitEmotion = "neutral" | "happy" | "sad" | "angry" | "surprised" | "thinking";

const EMOTION_RIM: Readonly<Record<PortraitEmotion, string>> = {
  neutral: "rgba(250, 204, 21, 0.35)",
  happy: "rgba(74, 222, 128, 0.55)",
  sad: "rgba(96, 165, 250, 0.55)",
  angry: "rgba(248, 113, 113, 0.60)",
  surprised: "rgba(251, 191, 36, 0.72)",
  thinking: "rgba(192, 132, 252, 0.52)",
};

const MOSS_TUNIC = "moss-stalker-tunic";
const AUTUMN_TUNIC = "autumn-ranger-tunic";
const AUTUMN_LEGS = "autumn-ranger-leggings";
const SHADOW_COAT = "shadowsteel-coat";
const LEATHER_TUNIC = "leather-tunic";
const LEATHER_LEGS = "leather-leggings";
const LEATHER_BOOTS = "leather-boots";
const AUTUMN_BOOTS = "autumn-ranger-boots";

const VILLAGER_OUTFITS: readonly ArmorEquipment[] = [
  { head: null, chest: MOSS_TUNIC, legs: "moss-stalker-leggings", feet: "moss-stalker-boots", offhand: null },
  { head: null, chest: AUTUMN_TUNIC, legs: AUTUMN_LEGS, feet: AUTUMN_BOOTS, offhand: null },
  { head: null, chest: LEATHER_TUNIC, legs: LEATHER_LEGS, feet: LEATHER_BOOTS, offhand: null },
  { head: null, chest: SHADOW_COAT, legs: LEATHER_LEGS, feet: LEATHER_BOOTS, offhand: null },
  { head: null, chest: MOSS_TUNIC, legs: LEATHER_LEGS, feet: AUTUMN_BOOTS, offhand: null },
  { head: null, chest: AUTUMN_TUNIC, legs: LEATHER_LEGS, feet: LEATHER_BOOTS, offhand: null },
];

function hashOutfitIndex(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return h % VILLAGER_OUTFITS.length;
}

export function armorForNpcPortrait(role: string, npcId?: string): ArmorEquipment {
  if (role === "guard") {
    return { head: null, chest: "iron-knight-cuirass", legs: "iron-knight-greaves", feet: "iron-knight-sabatons", offhand: "wooden-shield" };
  }
  if (role === "blacksmith") {
    return { head: null, chest: AUTUMN_TUNIC, legs: "iron-knight-greaves", feet: "iron-knight-sabatons", offhand: null };
  }
  if (role === "guide") {
    return { head: null, chest: SHADOW_COAT, legs: "shadowsteel-legguards", feet: "shadowsteel-boots", offhand: null };
  }
  if (role === "merchant") {
    return { head: null, chest: SHADOW_COAT, legs: AUTUMN_LEGS, feet: AUTUMN_BOOTS, offhand: null };
  }
  if (role === "artisan") {
    return { head: null, chest: MOSS_TUNIC, legs: LEATHER_LEGS, feet: AUTUMN_BOOTS, offhand: null };
  }
  if (role === "barkeep") {
    return { head: null, chest: AUTUMN_TUNIC, legs: LEATHER_LEGS, feet: LEATHER_BOOTS, offhand: null };
  }
  return VILLAGER_OUTFITS[hashOutfitIndex(npcId ?? role)]!;
}

/** Canonical appearance+outfit fingerprint shared with world NPC rig rendering to prevent drift [REQ-P14-30]. */
export function computeNpcAppearanceHash(npc: CityNpcDef): string {
  const a = npc.appearance;
  const gear = armorForNpcPortrait(npc.role, npc.id);
  return `${a.body}:${a.skin}:${a.eyeColor}:${a.hairStyle}:${a.hairColor}|${gear.chest ?? "-"}:${gear.legs ?? "-"}:${gear.feet ?? "-"}:${gear.offhand ?? "-"}`;
}

const portraitImgCache = new Map<string, HTMLImageElement>();

function getOrLoadPortraitImage(cacheKey: string, dataUrl: string, onLoad: () => void): HTMLImageElement | null {
  const existing = portraitImgCache.get(cacheKey);
  if (existing) return existing.complete && existing.naturalWidth > 0 ? existing : null;
  if (typeof Image === "undefined") return null;
  const img = new Image();
  img.onload = () => onLoad();
  img.src = dataUrl;
  portraitImgCache.set(cacheKey, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function paintNpcPortrait(
  canvas: HTMLCanvasElement,
  npc: CityNpcDef,
  emotion: PortraitEmotion = "neutral",
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createRadialGradient(w * 0.5, h * 0.38, 4, w * 0.5, h * 0.5, w * 0.65);
  grad.addColorStop(0, "#1f293b");
  grad.addColorStop(1, "#0b111d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const hash = computeNpcAppearanceHash(npc);
  const url = getCharacterPortraitUrl(npc.appearance, armorForNpcPortrait(npc.role, npc.id));
  const img = getOrLoadPortraitImage(hash, url, () => paintNpcPortrait(canvas, npc, emotion));
  if (img) {
    const sw = Math.round(img.width * 0.64);
    const sh = sw;
    const sx = Math.round((img.width - sw) * 0.5);
    const sy = Math.round(img.height * 0.06);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  }
  ctx.strokeStyle = EMOTION_RIM[emotion];
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
}
