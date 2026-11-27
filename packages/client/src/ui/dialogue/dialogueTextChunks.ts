/** Pure sentence-boundary text chunker and helper utilities for RPG dialogue flow. */
import { getItemDef, type CityNpcDef } from "@dc2d/content";
import type { CityProgressSnapshot, InventorySnapshot } from "@dc2d/engine";

const SENTENCE_SPLIT_RE = /(?<=[.!?…—])\s+/;
const MAX_DIALOGUE_DIST_TILES = 4.2;

function isItemGiftable(itemId: string): boolean {
  const d = getItemDef(itemId);
  return Boolean(d && d.weaponArchetype === undefined && d.armorSlot === undefined);
}

export function pickGiftableSlot(inv: InventorySnapshot | undefined, npc: CityNpcDef): { readonly index: number; readonly itemId: string } | null {
  if (!inv) return null;
  const fav = new Set(npc.favoriteGifts);
  let fallback: { readonly index: number; readonly itemId: string } | null = null;
  for (let i = 0; i < inv.slots.length; i++) {
    const itemId = inv.slots[i]?.itemId;
    if (!itemId || !isItemGiftable(itemId)) continue;
    if (fav.has(itemId)) return { index: i, itemId };
    fallback ??= { index: i, itemId };
  }
  return fallback;
}

export function isDialogueOutOfRange(opts: {
  readonly zoneId?: string | undefined; readonly anchorZoneId: string | null;
  readonly playerPos?: { readonly x: number; readonly y: number } | undefined; readonly targetPos: { readonly x: number; readonly y: number } | null;
}): boolean {
  if (opts.zoneId && opts.anchorZoneId && opts.zoneId !== opts.anchorZoneId) return true;
  if (!opts.playerPos || !opts.targetPos) return false;
  return Math.hypot(opts.targetPos.x - opts.playerPos.x, opts.targetPos.y - opts.playerPos.y) > MAX_DIALOGUE_DIST_TILES;
}

export function pickOpeningLine(opts: {
  readonly npc: CityNpcDef; readonly npcZoneId: string | undefined; readonly baseDefault: string;
  readonly alt?: string | undefined; readonly useDefault: boolean; readonly idx: number;
}): string {
  const tipsy = opts.npcZoneId === "interior:tavern" ? opts.npc.tipsyNightLines : undefined;
  if (tipsy && tipsy.length > 0) return tipsy[opts.idx % tipsy.length] ?? opts.baseDefault;
  return opts.useDefault ? opts.baseDefault : (opts.alt ?? opts.baseDefault);
}

function appendSentence(opts: { readonly chunks: string[]; readonly current: string; readonly sentence: string; readonly maxChars: number }): string {
  if (!opts.current) return opts.sentence;
  const combined = `${opts.current} ${opts.sentence}`;
  if (combined.length <= opts.maxChars) return combined;
  opts.chunks.push(opts.current);
  return opts.sentence;
}

export function splitDialogueIntoChunks(text: string, maxChars = 155): readonly string[] {
  const clean = text.trim();
  if (!clean) return [""];
  if (clean.length <= maxChars) return [clean];
  const sentences = clean.split(SENTENCE_SPLIT_RE).filter((s) => s.length > 0);
  if (sentences.length <= 1) return [clean];

  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) current = appendSentence({ chunks, current, sentence, maxChars });
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [clean];
}

function selectedHotbarMeta(inv?: InventorySnapshot | undefined): string {
  if (!inv) return "0:-";
  const slot = inv.slots[inv.selectedHotbar];
  return `${inv.selectedHotbar}:${slot?.itemId ?? "-"}`;
}

export function computeDialogueFingerprint(opts: {
  readonly npcId: string; readonly progress?: CityProgressSnapshot | undefined;
  readonly inv?: InventorySnapshot | undefined; readonly askedCount: number; readonly zoneId?: string | undefined;
}): { readonly score: number; readonly fp: string } {
  const score = opts.progress?.affinities[opts.npcId] ?? 0;
  const fp = `${opts.npcId}:${score}:${selectedHotbarMeta(opts.inv)}:${opts.askedCount}:${opts.zoneId ?? ""}`;
  return { score, fp };
}
