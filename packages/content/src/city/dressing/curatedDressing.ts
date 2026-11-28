/** Curated Havenhold dressing catalog and live editor override accessors. */
import curatedJson from "./curatedDressing.json" with { type: "json" };
import pointOverridesJson from "./pointOverrides.json" with { type: "json" };
import type { CuratedDressingFile, KitPlacement, TownPointOverridesFile } from "./dressingTypes.js";

export const CURATED_DRESSING_DATA = curatedJson as unknown as CuratedDressingFile;
export const CURATED_GOLDEN_DRESSING: readonly KitPlacement[] = CURATED_DRESSING_DATA.golden;
export const OUTER_DISTRICTS_DRESSING: readonly KitPlacement[] = CURATED_DRESSING_DATA.outer;
export const ALL_CURATED_DRESSING: readonly KitPlacement[] = [
  ...CURATED_GOLDEN_DRESSING,
  ...OUTER_DISTRICTS_DRESSING,
];

export const TOWN_POINT_OVERRIDES = pointOverridesJson as unknown as TownPointOverridesFile;

let activeDressingOverride: CuratedDressingFile | null = null;
let activePointOverride: TownPointOverridesFile | null = null;

export function getActiveCuratedDressing(): CuratedDressingFile {
  return activeDressingOverride ?? CURATED_DRESSING_DATA;
}

export function setActiveCuratedDressingOverride(data: CuratedDressingFile | null): void {
  activeDressingOverride = data;
}

export function getActivePointOverrides(): TownPointOverridesFile {
  return activePointOverride ?? TOWN_POINT_OVERRIDES;
}

export function setActivePointOverrides(overrides: TownPointOverridesFile | null): void {
  activePointOverride = overrides;
}

export function applyZonePointOverrides<T extends { readonly id: string; readonly zoneId: string; readonly x: number; readonly y: number }>(
  items: readonly T[],
  map: Readonly<Record<string, readonly [number, number]>>,
): readonly T[] {
  if (Object.keys(map).length === 0) return items;
  return items.map((item) => {
    const pt = item.zoneId === "overworld" ? map[item.id] : undefined;
    return pt ? { ...item, x: pt[0], y: pt[1] } : item;
  });
}

interface WaypointLike {
  readonly zoneId: string;
  readonly x: number;
  readonly y: number;
}

function patchRoute<W extends WaypointLike>(opts: {
  readonly npcId: string;
  readonly kind: "day" | "night";
  readonly route: readonly W[];
  readonly map: Readonly<Record<string, readonly [number, number]>>;
  readonly routes?: Readonly<Record<string, readonly (readonly [number, number])[]>> | undefined;
}): readonly W[] {
  const fullRoute = opts.routes?.[`${opts.npcId}:${opts.kind}`];
  if (fullRoute && fullRoute.length > 0 && opts.route.some((wp) => wp.zoneId === "overworld")) {
    return fullRoute.map(([x, y]) => ({ zoneId: "overworld", x, y }) as W);
  }
  return opts.route.map((wp, idx) => {
    if (wp.zoneId !== "overworld") return wp;
    const pt = opts.map[`${opts.npcId}:${opts.kind}:${idx}`];
    return pt ? { ...wp, x: pt[0], y: pt[1] } : wp;
  });
}

export function applyNpcWaypointOverrides<
  W extends WaypointLike,
  N extends { readonly id: string; readonly dayRoute: readonly W[]; readonly nightRoute: readonly W[] },
>(
  roster: readonly N[],
  map: Readonly<Record<string, readonly [number, number]>> = TOWN_POINT_OVERRIDES.npcWaypoints,
  routes: Readonly<Record<string, readonly (readonly [number, number])[]>> | undefined = TOWN_POINT_OVERRIDES.npcRoutes,
): readonly N[] {
  if (Object.keys(map).length === 0 && (!routes || Object.keys(routes).length === 0)) return roster;
  return roster.map((npc) => ({
    ...npc,
    dayRoute: patchRoute({ npcId: npc.id, kind: "day", route: npc.dayRoute, map, routes }),
    nightRoute: patchRoute({ npcId: npc.id, kind: "night", route: npc.nightRoute, map, routes }),
  }));
}
