/** Renders anchors, town readables, secrets, NPC patrol routes, and curated prop selection markers. */
import {
  CITY_NPC_ROSTER, CITY_SECRETS, STATIC_TOWN_READABLES, applyNpcWaypointOverrides,
  applyZonePointOverrides, rasterIndexOf,
  type KitPlacement, type TownLayoutSource, type TownPointOverridesFile, type TownRaster,
} from "@dc2d/content";

type WaypointSpec = (typeof CITY_NPC_ROSTER)[number]["dayRoute"][number];
import { TILE_PX } from "@dc2d/engine";
import { Container, Graphics, Text } from "pixi.js";
import { ELEVATION_LIFT_PX } from "../../render/world/cliffStrips.js";
import type { OverlayFlags, SelectionRef } from "../model/editorTypes.js";

function liftAt(r: TownRaster, x: number, y: number): number {
  const idx = rasterIndexOf(r, Math.floor(x), Math.floor(y));
  return (idx >= 0 && r.inside[idx] === 1 ? (r.elevation[idx] ?? 1) : 1) * ELEVATION_LIFT_PX;
}

function addPinLabel(opts: {
  readonly layer: Container;
  readonly text: string;
  readonly xPx: number;
  readonly yPx: number;
  readonly color: number;
}): void {
  const t = new Text({
    text: opts.text,
    style: { fontFamily: "system-ui, sans-serif", fontSize: 9, fontWeight: "700", fill: opts.color, stroke: { color: 0x090f17, width: 2.5 } },
  });
  t.anchor.set(0.5, 1);
  t.position.set(opts.xPx, opts.yPx - 6);
  opts.layer.addChild(t);
}

function isWaypointSelected(sel: SelectionRef | null, meta: { readonly npcId: string; readonly routeKind: "day" | "night"; readonly index: number }): boolean {
  return sel?.kind === "npcWaypoint" && sel.npcId === meta.npcId && sel.route === meta.routeKind && sel.index === meta.index;
}

function drawSingleNpcRoute(opts: {
  readonly g: Graphics;
  readonly raster: TownRaster;
  readonly npcId: string;
  readonly routeKind: "day" | "night";
  readonly wps: readonly WaypointSpec[];
  readonly color: number;
  readonly selection: SelectionRef | null;
}): void {
  const ovWps = opts.wps.map((wp, index) => ({ wp, index })).filter((item) => item.wp.zoneId === "overworld");
  for (let i = 0; i < ovWps.length; i++) {
    const cur = ovWps[i]!;
    const xPx = cur.wp.x * TILE_PX;
    const yPx = cur.wp.y * TILE_PX - liftAt(opts.raster, cur.wp.x, cur.wp.y);
    if (i > 0) {
      const prev = ovWps[i - 1]!;
      opts.g.moveTo(prev.wp.x * TILE_PX, prev.wp.y * TILE_PX - liftAt(opts.raster, prev.wp.x, prev.wp.y))
        .lineTo(xPx, yPx).stroke({ color: opts.color, width: 1.2, alpha: 0.55 });
    }
    const isSel = isWaypointSelected(opts.selection, { npcId: opts.npcId, routeKind: opts.routeKind, index: cur.index });
    opts.g.circle(xPx, yPx, isSel ? 5 : 3).fill(opts.color).stroke({ color: isSel ? 0xffffff : 0x090f17, width: 1.2 });
  }
}

function drawNpcRoutes(opts: {
  readonly g: Graphics;
  readonly raster: TownRaster;
  readonly overrides: TownPointOverridesFile;
  readonly selection: SelectionRef | null;
}): void {
  for (const npc of applyNpcWaypointOverrides(CITY_NPC_ROSTER, opts.overrides.npcWaypoints)) {
    drawSingleNpcRoute({ g: opts.g, raster: opts.raster, npcId: npc.id, routeKind: "day", wps: npc.dayRoute, color: 0x34d399, selection: opts.selection });
    drawSingleNpcRoute({ g: opts.g, raster: opts.raster, npcId: npc.id, routeKind: "night", wps: npc.nightRoute, color: 0xfbbf24, selection: opts.selection });
  }
}

function drawAnchorMarkers(opts: {
  readonly g: Graphics;
  readonly labelLayer: Container;
  readonly layout: TownLayoutSource;
  readonly raster: TownRaster;
  readonly selection: SelectionRef | null;
  readonly zoom: number;
}): void {
  for (const [key, [ax, ay]] of Object.entries(opts.layout.anchors)) {
    const xPx = ax * TILE_PX;
    const yPx = ay * TILE_PX - liftAt(opts.raster, ax, ay);
    const isSel = opts.selection?.kind === "anchor" && opts.selection.key === key;
    opts.g.poly([xPx, yPx - 6, xPx + 6, yPx, xPx, yPx + 6, xPx - 6, yPx])
      .fill(isSel ? 0x38bdf8 : 0xfacc15).stroke({ color: 0x090f17, width: 1.5 });
    if (opts.zoom >= 1.1 || isSel) addPinLabel({ layer: opts.labelLayer, text: key, xPx, yPx, color: 0xfef08a });
  }
}

function drawReadableMarkers(opts: {
  readonly g: Graphics;
  readonly raster: TownRaster;
  readonly overrides: TownPointOverridesFile["readables"];
  readonly selId: string | null;
}): void {
  for (const rd of applyZonePointOverrides(STATIC_TOWN_READABLES, opts.overrides).filter((r) => r.zoneId === "overworld")) {
    const xPx = rd.x * TILE_PX; const yPx = rd.y * TILE_PX - liftAt(opts.raster, rd.x, rd.y);
    opts.g.rect(xPx - 4, yPx - 4, 8, 8).fill(opts.selId === rd.id ? 0xffffff : 0x38bdf8).stroke({ color: 0x090f17, width: 1.2 });
  }
}

function drawSecretMarkers(opts: {
  readonly g: Graphics;
  readonly raster: TownRaster;
  readonly overrides: TownPointOverridesFile["secrets"];
  readonly selId: string | null;
}): void {
  for (const sec of applyZonePointOverrides(CITY_SECRETS, opts.overrides).filter((s) => s.zoneId === "overworld")) {
    const xPx = sec.x * TILE_PX; const yPx = sec.y * TILE_PX - liftAt(opts.raster, sec.x, sec.y);
    const sel = opts.selId === sec.id;
    opts.g.circle(xPx, yPx, sel ? 6 : 4.5).fill(sel ? 0xffffff : 0xc084fc).stroke({ color: 0x090f17, width: 1.3 });
  }
}

function drawZonePinMarkers(opts: {
  readonly g: Graphics;
  readonly raster: TownRaster;
  readonly pointOverrides: TownPointOverridesFile;
  readonly selection: SelectionRef | null;
}): void {
  drawReadableMarkers({ g: opts.g, raster: opts.raster, overrides: opts.pointOverrides.readables, selId: opts.selection?.kind === "readable" ? opts.selection.id : null });
  drawSecretMarkers({ g: opts.g, raster: opts.raster, overrides: opts.pointOverrides.secrets, selId: opts.selection?.kind === "secret" ? opts.selection.id : null });
}

function drawAnchorsAndZones(opts: {
  readonly g: Graphics;
  readonly labelLayer: Container;
  readonly layout: TownLayoutSource;
  readonly raster: TownRaster;
  readonly pointOverrides: TownPointOverridesFile;
  readonly selection: SelectionRef | null;
  readonly zoom: number;
}): void {
  drawAnchorMarkers(opts);
  drawZonePinMarkers(opts);
}

export function drawPointOverlays(opts: {
  readonly g: Graphics;
  readonly labelLayer: Container;
  readonly layout: TownLayoutSource;
  readonly raster: TownRaster;
  readonly props: readonly KitPlacement[];
  readonly pointOverrides: TownPointOverridesFile;
  readonly flags: OverlayFlags;
  readonly selection: SelectionRef | null;
  readonly zoom: number;
}): void {
  const { g, labelLayer, props, flags, selection } = opts;
  g.clear();
  labelLayer.removeChildren().forEach((c) => c.destroy());
  if (selection?.kind === "prop") {
    const p = props.find((item) => item.id === selection.id);
    if (p) g.circle(p.x * TILE_PX, p.y * TILE_PX - p.elevation * ELEVATION_LIFT_PX, 10).stroke({ color: 0x38bdf8, width: 2 });
  }
  if (!flags.worldPoints) return;
  drawAnchorsAndZones(opts);
  drawNpcRoutes({ g, raster: opts.raster, overrides: opts.pointOverrides, selection });
}
