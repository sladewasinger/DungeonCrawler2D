/** Full catalog of Havenhold world readables (shop menus, plaques, graffiti, letters & rotating notice board) [REQ-P14-19]. */
import { TOWN_POINT_OVERRIDES, applyZonePointOverrides } from "../dressing/curatedDressing.js";
import { NOTICE_BOARD_POSTS, type TownReadableDef } from "./noticeBoardPosts.js";

export type { TownReadableDef };
export { NOTICE_BOARD_POSTS };

export const STATIC_TOWN_READABLES: readonly TownReadableDef[] = applyZonePointOverrides([
  { id: "sign-plaza-fork", category: "signpost", title: "Central Fork Signpost", body: "North: Civic Heights & Guild Hall | West: Anvil Row & Mill Gate | East: Canalside Quays | South: The Sump", zoneId: "overworld", x: 3.2, y: 1.2 },
  { id: "plaque-founder", category: "statue-plaque", title: "Founder Halvard Plaque", body: "Raised Year Zero upon the Three Terraces: \"So long as stone meets mortar, no traveler sleeps unsheltered.\"", zoneId: "overworld", x: -2.0, y: -35.5 },
  { id: "plaque-knight", category: "statue-plaque", title: "Sentinel Knight Memorial", body: "In honor of the Seventh Watch who held Mill Gate against the First Collapse.", zoneId: "overworld", x: 14.5, y: -39.5 },
  { id: "menu-flagon", category: "shop-menu", title: "Rusty Flagon Taproom Slate", body: "Spiced Venison Stew 6g | Smoked Canalside Herring 4g | Hot Berry Cider 3g | Warm Bunk Rest 5g", zoneId: "overworld", x: 25.0, y: -6.8 },
  { id: "menu-bakery", category: "shop-menu", title: "Sera's Hearthstone Chalkboard", body: "Honey Bun 2g | Cinnamon Loaf 4g | Hardtack Delve Ration 5g — Baked daily at 04:30!", zoneId: "overworld", x: -17.5, y: 15.2 },
  { id: "menu-tea-house", category: "shop-menu", title: "Wren's Courtyard Menu", body: "Jasmine Steep 3g | Ginger-Root Tonic 5g | Rosewater Biscuit Plate 4g", zoneId: "overworld", x: 10.2, y: 18.8 },
  { id: "graffiti-sump-1", category: "sump-graffiti", title: "Chalk Mark on Iron Pipe", body: "\"Loose brick third arch south—don't tell the taxman. —S.\"", zoneId: "overworld", x: -43.0, y: 28.5 },
  { id: "graffiti-sump-2", category: "sump-graffiti", title: "Soot Stencil by the Dock", body: "\"The green glow settles at midnight. Follow the catwalk tiles.\"", zoneId: "overworld", x: -13.5, y: 41.2 },
  { id: "letter-hearth-1", category: "mailbox-letter", title: "Tied Parcel Letter (No. 4)", body: "Dear Old Finn—left extra wool socks on the porch bench before the north caravan left. —Pip", zoneId: "overworld", x: -44.0, y: -44.0 },
  { id: "letter-garrison-1", category: "mailbox-letter", title: "Dispatch Cylinder", body: "Sealed Roster Order: Double watch at Garrison Gate whenever the floor clock hits dusk.", zoneId: "overworld", x: 36.5, y: -48.2 },
], TOWN_POINT_OVERRIDES.readables);

export const ALL_TOWN_READABLES: readonly TownReadableDef[] = [
  ...STATIC_TOWN_READABLES,
  ...NOTICE_BOARD_POSTS,
];

export function pickDailyNoticePosts(dayIndex: number, count = 4): readonly TownReadableDef[] {
  const n = NOTICE_BOARD_POSTS.length;
  const start = ((Math.floor(dayIndex) * Math.max(1, count)) % n + n) % n;
  const out: TownReadableDef[] = [];
  for (let i = 0; i < Math.min(count, n); i++) {
    const entry = NOTICE_BOARD_POSTS[(start + i) % n];
    if (entry) out.push(entry);
  }
  return out;
}

export function findReadableById(id: string): TownReadableDef | undefined {
  return ALL_TOWN_READABLES.find((r) => r.id === id);
}
