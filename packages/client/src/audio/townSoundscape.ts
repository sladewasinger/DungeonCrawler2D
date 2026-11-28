/** Pure Havenhold 7-district soundscape, night beds, hourly bell chime, dialogue ducking & 12-surface footstep mapping [REQ-P14-37]. */
import { TOWN_SURFACES, getActiveTownLayout, pointInPolygon } from "@dc2d/content";

export type TownSoundZone =
  | "lantern-market"
  | "anvil-row"
  | "canalside"
  | "civic-heights"
  | "hearthstone-row"
  | "the-sump"
  | "garrison-gate";

export interface TownSoundscapeProfile {
  readonly zone: TownSoundZone;
  readonly ambientLoopId: string;
  readonly secondaryEmitter: string;
  readonly bedGain: number;
  readonly nightVariant: boolean;
  readonly crossfadeMs: number;
}

export type FootstepTimbre = "cobble" | "flagstone" | "plank" | "grass" | "gravel" | "iron-grate" | "water";

export const DIALOGUE_DUCK_FACTOR = 0.35;

const DISTRICT_PROFILES: Readonly<Record<TownSoundZone, { readonly base: string; readonly emitter: string }>> = {
  "lantern-market": { base: "market-murmur", emitter: "vendor-calls" },
  "anvil-row": { base: "forge-bellows", emitter: "anvil-clang" },
  canalside: { base: "canal-lapping", emitter: "muffled-tavern-lute" },
  "civic-heights": { base: "civic-birdsong", emitter: "stone-fountain" },
  "hearthstone-row": { base: "hearth-domestic", emitter: "distant-dog-bark" },
  "the-sump": { base: "sump-drips", emitter: "steam-vent-hiss" },
  "garrison-gate": { base: "banner-wind", emitter: "armory-clink" },
};

const SURFACE_TO_TIMBRE: Readonly<Record<string, FootstepTimbre>> = {
  "high-street-cobble": "cobble",
  "lane-cobble": "cobble",
  "plaza-flagstone": "flagstone",
  "herringbone-brick": "flagstone",
  "garden-gravel": "gravel",
  "packed-dirt": "gravel",
  boardwalk: "plank",
  "stair-stone": "flagstone",
  "iron-grate": "iron-grate",
  "garden-lawn": "grass",
  "flower-bed": "grass",
  "canal-water": "water",
};

const DIRECT_SOUND_ZONES = new Set<TownSoundZone>([
  "anvil-row", "canalside", "civic-heights", "hearthstone-row", "the-sump", "garrison-gate",
]);

function resolveTownSoundZone(x: number, y: number): TownSoundZone {
  const z = getActiveTownLayout().zones.find((zone) => zone.id.startsWith("district-") && pointInPolygon(x, y, zone.polygon));
  const d = z?.id.replace(/^district-/, "");
  if (d && DIRECT_SOUND_ZONES.has(d as TownSoundZone)) return d as TownSoundZone;
  return z?.district === "gate-quarters" ? "garrison-gate" : "lantern-market";
}

export function resolveTownSoundscapeProfile(opts: {
  readonly x: number;
  readonly y: number;
  readonly dayPhase: number;
  readonly dialogueOpen: boolean;
}): TownSoundscapeProfile {
  const zone = resolveTownSoundZone(opts.x, opts.y);
  const nightVariant = opts.dayPhase < 0.22 || opts.dayPhase >= 0.78;
  const spec = DISTRICT_PROFILES[zone];
  const baseGain = nightVariant ? 0.62 : 0.85;
  return {
    zone,
    ambientLoopId: `${spec.base}:${nightVariant ? "night" : "day"}`,
    secondaryEmitter: spec.emitter,
    bedGain: Number((opts.dialogueOpen ? baseGain * DIALOGUE_DUCK_FACTOR : baseGain).toFixed(3)),
    nightVariant,
    crossfadeMs: 650,
  };
}

export function resolveSurfaceFootstepTimbre(surfaceName: string): FootstepTimbre {
  return SURFACE_TO_TIMBRE[surfaceName] ?? "cobble";
}

export function allSurfaceTimbresMapped(): boolean {
  return TOWN_SURFACES.filter((s) => s !== "building" && s !== "town-wall" && s !== "river-water").every(
    (s) => resolveSurfaceFootstepTimbre(s) !== undefined,
  );
}

export function detectHourlyBellChime(prevDayPhase: number, nextDayPhase: number): number | null {
  const prevHour = Math.floor((((prevDayPhase % 1) + 1) % 1) * 24);
  const nextHour = Math.floor((((nextDayPhase % 1) + 1) % 1) * 24);
  return prevHour !== nextHour ? nextHour : null;
}
