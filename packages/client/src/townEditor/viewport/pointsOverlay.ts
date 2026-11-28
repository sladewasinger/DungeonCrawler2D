/** Renders anchors, town readables, secrets, NPC patrol routes, and curated prop selection markers. */
import {
  CITY_NPC_ROSTER, CITY_SECRETS, STATIC_TOWN_READABLES, applyNpcWaypointOverrides,
  applyZonePointOverrides, rasterIndexOf,
  type KitPlacement, type TownLayoutSource, type TownPointOverridesFile, type TownRaster,
} from "@dc2d/content";
import { TILE_PX } from "@dc2d/engine";
import { Container, Graphics, Text } from "pixi.js";
import { ELEVATION_LIFT_PX } from "../../render/world/cliffStrips.js";
import type { OverlayFlags, SelectionRef, WaypointToolOptions } from "../model/editorTypes.js";
import { getCachedNpcRoutePreview, type PreviewRouteLeg } from "./npcRoutePreview.js";

type WaypointSpec = (typeof CITY_NPC_ROSTER)[number]["dayRoute"][number];

const NPC_ROUTE_PALETTE = [
  0x38bdf8, 0xf472b6, 0xa78bfa, 0xfb923c, 0x4ade80,
  0xfacc15, 0x2dd4bf, 0xe879f9, 0x60a5fa, 0xfb7185,
] as const;

function liftAt(r: TownRaster, x: number, y: number): number {
  const idx = rasterIndexOf(r, Math.floor(x), Math.floor(y));
  return (idx >= 0 && r.inside[idx] === 1 ? (r.elevation[idx] ?? 1) : 1) * ELEVATION_LIFT_PX;
}

function addPinLabel(opts: {
  readonly layer: Container; readonly text: string; readonly xPx: number; readonly yPx: number; readonly color: number;
}): void {
  const t = new Text({
    text: opts.text,
    style: { fontFamily: "system-ui, sans-serif", fontSize: 9, fontWeight: "700", fill: opts.color, stroke: { color: 0x090f17, width: 2.5 } },
  });
  t.anchor.set(0.5, 1);
  t.position.set(opts.xPx, opts.yPx - 7);
  opts.layer.addChild(t);
}

function drawChevron(g: Graphics, opts: { readonly x: number; readonly y: number; readonly dx: number; readonly dy: number; readonly color: number }): void {
  const len = Math.hypot(opts.dx, opts.dy);
  if (len < 1e-3) return;
  const ux = opts.dx / len; const uy = opts.dy / len;
  const px = -uy; const py = ux;
  g.moveTo(opts.x - ux * 5 + px * 3.5, opts.y - uy * 5 + py * 3.5)
    .lineTo(opts.x + ux * 2, opts.y + uy * 2)
    .lineTo(opts.x - ux * 5 - px * 3.5, opts.y - uy * 5 - py * 3.5)
    .stroke({ color: opts.color, width: 2, alpha: 0.95 });
}

function drawActiveLeg(opts: {
  readonly g: Graphics; readonly labelLayer: Container; readonly raster: TownRaster;
  readonly leg: PreviewRouteLeg; readonly color: number;
}): void {
  const { g, raster, leg } = opts;
  const col = leg.reachable ? opts.color : 0xef4444;
  let distAcc = 0;
  for (let i = 0; i < leg.path.length; i++) {
    const p = leg.path[i]!;
    const xPx = p.x * TILE_PX;
    const yPx = p.y * TILE_PX - liftAt(raster, p.x, p.y);
    if (i === 0) { g.moveTo(xPx, yPx); continue; }
    const prev = leg.path[i - 1]!;
    const prevXPx = prev.x * TILE_PX;
    const prevYPx = prev.y * TILE_PX - liftAt(raster, prev.x, prev.y);
    g.lineTo(xPx, yPx).stroke({ color: col, width: 2.6, alpha: leg.reachable ? 0.92 : 0.85 });
    distAcc += Math.hypot(p.x - prev.x, p.y - prev.y);
    if (distAcc >= 3.5) {
      distAcc = 0;
      drawChevron(g, { x: (prevXPx + xPx) * 0.5, y: (prevYPx + yPx) * 0.5, dx: xPx - prevXPx, dy: yPx - prevYPx, color: col });
    }
    g.moveTo(xPx, yPx);
  }
  if (!leg.reachable && leg.path.length >= 2) {
    const a = leg.path[0]!; const b = leg.path[1]!;
    const my = (a.y + b.y) * 0.5 * TILE_PX - liftAt(raster, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
    addPinLabel({ layer: opts.labelLayer, text: "BLOCKED!", xPx: (a.x + b.x) * 0.5 * TILE_PX, yPx: my, color: 0xf87171 });
  }
}

function isActiveStopSelected(
  sel: SelectionRef | null,
  target: { readonly npcId: string; readonly routeKind: "day" | "night"; readonly index: number },
): boolean {
  if (sel?.kind !== "npcWaypoint") return false;
  return sel.npcId === target.npcId && sel.route === target.routeKind && sel.index === target.index;
}

function drawSingleActiveStop(opts: {
  readonly g: Graphics; readonly labelLayer: Container; readonly raster: TownRaster;
  readonly npcName: string; readonly color: number; readonly cur: { readonly wp: WaypointSpec; readonly index: number }; readonly isSel: boolean;
}): void {
  const { g, labelLayer, raster, npcName, color, cur, isSel } = opts;
  const xPx = cur.wp.x * TILE_PX;
  const yPx = cur.wp.y * TILE_PX - liftAt(raster, cur.wp.x, cur.wp.y);
  const strokeCol = isSel ? 0xffffff : 0x090f17;
  g.circle(xPx, yPx, isSel ? 9 : 7).fill(color).stroke({ color: strokeCol, width: isSel ? 2.4 : 1.8 });
  addPinLabel({ layer: labelLayer, text: cur.index === 0 ? `${npcName} #1` : `#${cur.index + 1}`, xPx, yPx: yPx - 2, color: isSel ? 0xffffff : 0xf8fafc });
}

function drawActiveStopMarkers(opts: {
  readonly g: Graphics; readonly labelLayer: Container; readonly raster: TownRaster;
  readonly npcId: string; readonly npcName: string; readonly routeKind: "day" | "night";
  readonly ovWps: readonly { readonly wp: WaypointSpec; readonly index: number }[];
  readonly color: number; readonly selection: SelectionRef | null;
}): void {
  for (const cur of opts.ovWps) {
    const isSel = isActiveStopSelected(opts.selection, { npcId: opts.npcId, routeKind: opts.routeKind, index: cur.index });
    drawSingleActiveStop({ g: opts.g, labelLayer: opts.labelLayer, raster: opts.raster, npcName: opts.npcName, color: opts.color, cur, isSel });
  }
}

function drawActiveAStarRoute(opts: {
  readonly g: Graphics; readonly labelLayer: Container; readonly raster: TownRaster;
  readonly npcId: string; readonly npcName: string; readonly routeKind: "day" | "night";
  readonly wps: readonly WaypointSpec[]; readonly color: number; readonly selection: SelectionRef | null;
}): void {
  const ovWps = opts.wps.map((wp, index) => ({ wp, index })).filter((item) => item.wp.zoneId === "overworld");
  if (ovWps.length === 0) return;
  const legs = getCachedNpcRoutePreview({ npcId: opts.npcId, route: opts.routeKind, waypoints: ovWps.map((o) => [o.wp.x, o.wp.y] as const), raster: opts.raster });
  for (const leg of legs) drawActiveLeg({ g: opts.g, labelLayer: opts.labelLayer, raster: opts.raster, leg, color: opts.color });
  drawActiveStopMarkers({ ...opts, ovWps });
}

function drawSubtleLeg(opts: { readonly g: Graphics; readonly raster: TownRaster; readonly leg: PreviewRouteLeg; readonly color: number }): void {
  opts.leg.path.forEach((p, i) => {
    const xPx = p.x * TILE_PX;
    const yPx = p.y * TILE_PX - liftAt(opts.raster, p.x, p.y);
    if (i === 0) opts.g.moveTo(xPx, yPx);
    else opts.g.lineTo(xPx, yPx);
  });
  opts.g.stroke({ color: opts.leg.reachable ? opts.color : 0xef4444, width: 1.8, alpha: opts.leg.reachable ? 0.52 : 0.8 });
}

function drawSubtleNpcRoute(opts: {
  readonly g: Graphics; readonly labelLayer: Container; readonly raster: TownRaster;
  readonly npcId: string; readonly npcName: string; readonly routeKind: "day" | "night";
  readonly wps: readonly WaypointSpec[]; readonly color: number;
}): void {
  const ovWps = opts.wps.filter((wp) => wp.zoneId === "overworld");
  if (ovWps.length === 0) return;
  if (ovWps.length >= 2) {
    const legs = getCachedNpcRoutePreview({ npcId: opts.npcId, route: opts.routeKind, waypoints: ovWps.map((w) => [w.x, w.y] as const), raster: opts.raster });
    for (const leg of legs) drawSubtleLeg({ g: opts.g, raster: opts.raster, leg, color: opts.color });
  }
  ovWps.forEach((cur, i) => {
    const xPx = cur.x * TILE_PX;
    const yPx = cur.y * TILE_PX - liftAt(opts.raster, cur.x, cur.y);
    opts.g.circle(xPx, yPx, i === 0 ? 4.8 : 3.2).fill({ color: opts.color, alpha: 0.85 }).stroke({ color: 0x090f17, width: 1.2 });
    if (i === 0) addPinLabel({ layer: opts.labelLayer, text: opts.npcName, xPx, yPx: yPx + 1, color: opts.color });
  });
}

function drawBackgroundNpcRoutes(opts: {
  readonly g: Graphics; readonly labelLayer: Container; readonly raster: TownRaster;
  readonly roster: typeof CITY_NPC_ROSTER; readonly activeNpcId: string | undefined; readonly routeKind: "day" | "night";
}): void {
  opts.roster.forEach((npc, idx) => {
    if (npc.id === opts.activeNpcId) return;
    const wps = opts.routeKind === "day" ? npc.dayRoute : npc.nightRoute;
    drawSubtleNpcRoute({
      g: opts.g, labelLayer: opts.labelLayer, raster: opts.raster, npcId: npc.id, npcName: npc.name,
      routeKind: opts.routeKind, wps, color: NPC_ROUTE_PALETTE[idx % NPC_ROUTE_PALETTE.length]!,
    });
  });
}

function resolveRouteOverlayState(
  flags: OverlayFlags,
  selection: SelectionRef | null,
  waypointOpts?: WaypointToolOptions | undefined,
): { readonly activeNpcId: string | undefined; readonly activeRoute: "day" | "night"; readonly showAll: boolean } | null {
  if (flags.npcRoutes) {
    return {
      activeNpcId: waypointOpts ? waypointOpts.npcId : undefined,
      activeRoute: waypointOpts ? waypointOpts.route : "day",
      showAll: !(waypointOpts && waypointOpts.isolateSelected),
    };
  }
  if (selection?.kind === "npcWaypoint") {
    return { activeNpcId: selection.npcId, activeRoute: selection.route, showAll: false };
  }
  return null;
}

function drawNpcRoutes(opts: {
  readonly g: Graphics; readonly labelLayer: Container; readonly raster: TownRaster;
  readonly overrides: TownPointOverridesFile; readonly flags: OverlayFlags;
  readonly selection: SelectionRef | null; readonly waypointOpts?: WaypointToolOptions | undefined;
}): void {
  const cfg = resolveRouteOverlayState(opts.flags, opts.selection, opts.waypointOpts);
  if (!cfg) return;
  const roster = applyNpcWaypointOverrides(CITY_NPC_ROSTER, opts.overrides.npcWaypoints, opts.overrides.npcRoutes);
  if (cfg.showAll) {
    drawBackgroundNpcRoutes({ g: opts.g, labelLayer: opts.labelLayer, raster: opts.raster, roster, activeNpcId: cfg.activeNpcId, routeKind: cfg.activeRoute });
  }
  const activeNpc = cfg.activeNpcId ? roster.find((n) => n.id === cfg.activeNpcId) : undefined;
  if (!activeNpc) return;
  drawActiveAStarRoute({
    g: opts.g, labelLayer: opts.labelLayer, raster: opts.raster, npcId: activeNpc.id, npcName: activeNpc.name, routeKind: cfg.activeRoute,
    wps: cfg.activeRoute === "day" ? activeNpc.dayRoute : activeNpc.nightRoute,
    color: cfg.activeRoute === "day" ? 0x34d399 : 0xfbbf24, selection: opts.selection,
  });
}

function drawAnchorMarkers(opts: {
  readonly g: Graphics; readonly labelLayer: Container; readonly layout: TownLayoutSource;
  readonly raster: TownRaster; readonly includeCameraViews: boolean; readonly selection: SelectionRef | null;
}): void {
  for (const [key, [ax, ay]] of Object.entries(opts.layout.anchors)) {
    if (!opts.includeCameraViews && key.startsWith("view.")) continue;
    const xPx = ax * TILE_PX;
    const yPx = ay * TILE_PX - liftAt(opts.raster, ax, ay);
    const isSel = opts.selection?.kind === "anchor" && opts.selection.key === key;
    opts.g.poly([xPx, yPx - 7, xPx + 7, yPx, xPx, yPx + 7, xPx - 7, yPx]).fill(isSel ? 0x38bdf8 : 0xfacc15).stroke({ color: 0x090f17, width: 1.6 });
    addPinLabel({ layer: opts.labelLayer, text: key, xPx, yPx, color: isSel ? 0x38bdf8 : 0xfef08a });
  }
}

function drawReadableMarkers(opts: {
  readonly g: Graphics; readonly raster: TownRaster; readonly overrides: TownPointOverridesFile["readables"]; readonly selId: string | null;
}): void {
  for (const rd of applyZonePointOverrides(STATIC_TOWN_READABLES, opts.overrides).filter((r) => r.zoneId === "overworld")) {
    const xPx = rd.x * TILE_PX; const yPx = rd.y * TILE_PX - liftAt(opts.raster, rd.x, rd.y);
    opts.g.rect(xPx - 4.5, yPx - 4.5, 9, 9).fill(opts.selId === rd.id ? 0xffffff : 0x38bdf8).stroke({ color: 0x090f17, width: 1.4 });
  }
}

function drawSecretMarkers(opts: {
  readonly g: Graphics; readonly raster: TownRaster; readonly overrides: TownPointOverridesFile["secrets"]; readonly selId: string | null;
}): void {
  for (const sec of applyZonePointOverrides(CITY_SECRETS, opts.overrides).filter((s) => s.zoneId === "overworld")) {
    const xPx = sec.x * TILE_PX; const yPx = sec.y * TILE_PX - liftAt(opts.raster, sec.x, sec.y);
    const sel = opts.selId === sec.id;
    opts.g.circle(xPx, yPx, sel ? 6.5 : 5).fill(sel ? 0xffffff : 0xc084fc).stroke({ color: 0x090f17, width: 1.4 });
  }
}

function drawSelectedPropRing(opts: {
  readonly g: Graphics; readonly props: readonly KitPlacement[]; readonly flags: OverlayFlags; readonly selection: SelectionRef | null;
}): void {
  if (!opts.flags.props || opts.selection?.kind !== "prop") return;
  const selId = opts.selection.id;
  const p = opts.props.find((item) => item.id === selId);
  if (p) opts.g.circle(p.x * TILE_PX, p.y * TILE_PX - p.elevation * ELEVATION_LIFT_PX, 10).stroke({ color: 0x38bdf8, width: 2 });
}

const shouldShowAnchors = (flags: OverlayFlags, wp?: WaypointToolOptions | undefined): boolean =>
  flags.anchors && !(flags.npcRoutes && Boolean(wp?.isolateSelected));

export function drawPointOverlays(opts: {
  readonly g: Graphics; readonly labelLayer: Container; readonly layout: TownLayoutSource; readonly raster: TownRaster;
  readonly props: readonly KitPlacement[]; readonly pointOverrides: TownPointOverridesFile; readonly flags: OverlayFlags;
  readonly selection: SelectionRef | null; readonly waypointOpts?: WaypointToolOptions | undefined;
}): void {
  const { g, labelLayer, props, flags, selection, waypointOpts } = opts;
  g.clear();
  labelLayer.removeChildren().forEach((c) => c.destroy());
  drawSelectedPropRing({ g, props, flags, selection });
  if (shouldShowAnchors(flags, waypointOpts)) {
    drawAnchorMarkers({ g, labelLayer, layout: opts.layout, raster: opts.raster, includeCameraViews: flags.cameraViews, selection });
    drawReadableMarkers({ g, raster: opts.raster, overrides: opts.pointOverrides.readables, selId: selection?.kind === "readable" ? selection.id : null });
    drawSecretMarkers({ g, raster: opts.raster, overrides: opts.pointOverrides.secrets, selId: selection?.kind === "secret" ? selection.id : null });
  }
  drawNpcRoutes({ g, labelLayer, raster: opts.raster, overrides: opts.pointOverrides, flags, selection, waypointOpts });
}
