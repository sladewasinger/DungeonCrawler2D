/** Runtime schema validator for `.dcmap.json` files loaded via dev server or disk import. */
import { TOWN_MAP_FORMAT, type TownMapDocument } from "./townMapTypes.js";

function hasValidGridArrays(grid: unknown): boolean {
  if (!grid || typeof grid !== "object") return false;
  const g = grid as Record<string, unknown>;
  return Array.isArray(g.surfaces) && Array.isArray(g.elevations) && Array.isArray(g.stairs) && Array.isArray(g.inside);
}

function hasValidMapHeader(v: Record<string, unknown>): boolean {
  return v.format === TOWN_MAP_FORMAT && v.version === 1
    && typeof v.id === "string" && typeof v.name === "string" && Boolean(v.bounds && v.anchors);
}

function hasValidMapCollections(v: Record<string, unknown>): boolean {
  return Array.isArray(v.buildings) && Array.isArray(v.props) && Array.isArray(v.decals);
}

/** Validates an unknown parsed JSON object against the runtime `dc2d-town-map` v1 shape. */
export function isValidTownMapDocument(value: unknown): value is TownMapDocument {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return hasValidMapHeader(v) && hasValidGridArrays(v.grid) && hasValidMapCollections(v);
}
