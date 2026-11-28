/** Renders the Havenhold layout raster to color-coded overview & street-graph PNGs (`npm run town:overview`). */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { encodePng } from "../sprite-studio/bake/pngCodec.mjs";
import { HAVENHOLD_LAYOUT, getHavenholdRaster } from "../../packages/content/src/city/layout/havenholdLayout.ts";
import { TOWN_SURFACES, WILDERNESS_SURFACE, type LayoutPoint, type StreetKind, type TownRaster } from "../../packages/content/src/city/layout/layoutTypes.ts";

type Rgb = readonly [number, number, number];

const SCALE = 8;
const FALLBACK_RGB: Rgb = [255, 0, 255];
const WILDERNESS_RGB: Rgb = [34, 62, 40];
const SURFACE_RGB: Readonly<Record<string, Rgb>> = {
  "high-street-cobble": [150, 146, 140], "lane-cobble": [128, 124, 120], "plaza-flagstone": [222, 210, 180],
  "herringbone-brick": [184, 104, 78], "garden-gravel": [205, 198, 170], "packed-dirt": [140, 110, 78],
  boardwalk: [160, 118, 70], "iron-grate": [70, 78, 84], "garden-lawn": [88, 160, 72], "flower-bed": [196, 92, 150],
  "stair-stone": [240, 236, 220], embankment: [170, 168, 158], "river-water": [48, 98, 168], "canal-water": [64, 128, 186],
  building: FALLBACK_RGB, "town-wall": [96, 90, 86],
};

const STREET_KIND_RGB: Readonly<Record<StreetKind, Rgb>> = {
  "high-street": [250, 204, 21],
  lane: [56, 189, 248],
  alley: [244, 114, 182],
  stair: [255, 255, 255],
  ramp: [163, 230, 53],
  funicular: [192, 132, 252],
  bridge: [251, 146, 60],
  pier: [217, 119, 6],
};

function hexToRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shade(c: Rgb, f: number): Rgb {
  return [Math.min(255, c[0] * f), Math.min(255, c[1] * f), Math.min(255, c[2] * f)];
}

function buildingRoofRgb(bi: number): Rgb {
  const hex = HAVENHOLD_LAYOUT.buildings[bi]?.roofColor;
  return hex ? hexToRgb(hex) : FALLBACK_RGB;
}

function surfaceRgb(s: number): Rgb {
  const name = TOWN_SURFACES[s];
  return (name ? SURFACE_RGB[name] : undefined) ?? FALLBACK_RGB;
}

function tileColor(r: TownRaster, idx: number): Rgb {
  const s = r.surface[idx] ?? WILDERNESS_SURFACE;
  if (s === WILDERNESS_SURFACE) return WILDERNESS_RGB;
  const bi = r.building[idx] ?? -1;
  const base = bi >= 0 ? buildingRoofRgb(bi) : surfaceRgb(s);
  return shade(base, 0.78 + (r.elevation[idx] ?? 0) * 0.12);
}

function putPx(buf: Uint8Array, w: number, p: { readonly x: number; readonly y: number; readonly c: Rgb }): void {
  const o = (p.y * w + p.x) * 4;
  buf[o] = p.c[0]; buf[o + 1] = p.c[1]; buf[o + 2] = p.c[2]; buf[o + 3] = 255;
}

function isEdgeTile(r: TownRaster, idx: number): boolean {
  const bi = r.building[idx] ?? -1;
  if (bi < 0) return false;
  const x = idx % r.width;
  const ns = [x > 0 ? idx - 1 : -1, x < r.width - 1 ? idx + 1 : -1, idx - r.width, idx + r.width];
  return ns.some((n) => n < 0 || n >= r.building.length || r.building[n] !== bi);
}

interface TilePixelStyle {
  readonly base: Rgb;
  readonly edge: boolean;
  readonly stairs: boolean;
}

function isOuterPixel(px: number, py: number): boolean {
  const onX = px === 0 || px === SCALE - 1;
  const onY = py === 0 || py === SCALE - 1;
  return onX || onY;
}

function pixelColor(style: TilePixelStyle, px: number, py: number): Rgb {
  if (style.stairs && (px + py) % 3 === 0) return [255, 255, 255];
  if (style.edge && isOuterPixel(px, py)) return shade(style.base, 0.55);
  if (px === 0 || py === 0) return shade(style.base, 0.92);
  return style.base;
}

function paintTile(buf: Uint8Array, r: TownRaster, idx: number): void {
  const tx = idx % r.width;
  const ty = Math.floor(idx / r.width);
  const style: TilePixelStyle = { base: tileColor(r, idx), edge: isEdgeTile(r, idx), stairs: (r.stairs[idx] ?? 0) === 1 };
  for (let py = 0; py < SCALE; py++) {
    for (let px = 0; px < SCALE; px++) {
      putPx(buf, r.width * SCALE, { x: tx * SCALE + px, y: ty * SCALE + py, c: pixelColor(style, px, py) });
    }
  }
}

function paintMarker(buf: Uint8Array, r: TownRaster, m: { readonly wx: number; readonly wy: number; readonly c: Rgb; readonly size: number }): void {
  const cx = Math.round((m.wx - r.minX) * SCALE);
  const cy = Math.round((m.wy - r.minY) * SCALE);
  const w = r.width * SCALE;
  for (let d = -m.size; d <= m.size; d++) {
    for (const [x, y] of [[cx + d, cy], [cx, cy + d]] as const) {
      if (x >= 0 && y >= 0 && x < w && y < r.height * SCALE) putPx(buf, w, { x, y, c: m.c });
    }
  }
}

function paintDoorMarkers(buf: Uint8Array, r: TownRaster): void {
  for (const b of HAVENHOLD_LAYOUT.buildings) {
    const c: Rgb = b.enterable ? [255, 220, 40] : [220, 40, 40];
    for (const d of b.doors) paintMarker(buf, r, { wx: d.x + 0.5, wy: d.y + 0.5, c, size: 3 });
  }
}

function paintAnchorMarkers(buf: Uint8Array, r: TownRaster): void {
  for (const [name, [x, y]] of Object.entries(HAVENHOLD_LAYOUT.anchors)) {
    const isView = name.startsWith("view.");
    paintMarker(buf, r, { wx: x, wy: y, c: isView ? [40, 240, 255] : [255, 255, 255], size: isView ? 6 : 2 });
  }
}

function streetShadeRgb(streetIdx: number): Rgb {
  const street = HAVENHOLD_LAYOUT.streets[streetIdx];
  return shade(STREET_KIND_RGB[street ? street.kind : "lane"], 0.42);
}

function graphBaseRgb(r: TownRaster, idx: number): Rgb {
  const s = r.surface[idx] as number;
  if (s === WILDERNESS_SURFACE) return [18, 26, 22];
  if ((r.building[idx] as number) >= 0) return [36, 40, 50];
  const si = r.street[idx] as number;
  if (si >= 0) return streetShadeRgb(si);
  const name = TOWN_SURFACES[s];
  return name && name.endsWith("water") ? [26, 52, 92] : [48, 52, 46];
}

function paintLine(buf: Uint8Array, r: TownRaster, opts: { readonly a: LayoutPoint; readonly b: LayoutPoint; readonly c: Rgb }): void {
  const ax = (opts.a[0] - r.minX) * SCALE; const ay = (opts.a[1] - r.minY) * SCALE;
  const bx = (opts.b[0] - r.minX) * SCALE; const by = (opts.b[1] - r.minY) * SCALE;
  const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
  const w = r.width * SCALE;
  for (let i = 0; i <= steps; i++) {
    const px = Math.round(ax + ((bx - ax) * i) / steps);
    const py = Math.round(ay + ((by - ay) * i) / steps);
    for (const [ox, oy] of [[0, 0], [1, 0], [0, 1]] as const) {
      if (px + ox >= 0 && py + oy >= 0 && px + ox < w && py + oy < r.height * SCALE) {
        putPx(buf, w, { x: px + ox, y: py + oy, c: opts.c });
      }
    }
  }
}

function paintStreetEdges(buf: Uint8Array, r: TownRaster): void {
  for (const st of HAVENHOLD_LAYOUT.streets) {
    const c = STREET_KIND_RGB[st.kind];
    for (let i = 1; i < st.points.length; i++) {
      paintLine(buf, r, { a: st.points[i - 1] as LayoutPoint, b: st.points[i] as LayoutPoint, c });
    }
    for (const pt of st.points) paintMarker(buf, r, { wx: pt[0], wy: pt[1], c: [255, 255, 255], size: 2 });
  }
}

function renderStreetGraph(r: TownRaster): Uint8Array {
  const buf = new Uint8Array(r.width * SCALE * r.height * SCALE * 4);
  for (let idx = 0; idx < r.surface.length; idx++) {
    const tx = idx % r.width;
    const ty = Math.floor(idx / r.width);
    const c = graphBaseRgb(r, idx);
    for (let py = 0; py < SCALE; py++) {
      for (let px = 0; px < SCALE; px++) putPx(buf, r.width * SCALE, { x: tx * SCALE + px, y: ty * SCALE + py, c });
    }
  }
  paintStreetEdges(buf, r);
  return buf;
}

function writePng(outPath: string, img: { readonly w: number; readonly h: number; readonly buf: Uint8Array }): void {
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, encodePng(img.w, img.h, img.buf));
  console.log(`[town:overview] wrote ${outPath} (${img.w}x${img.h})`);
}

function main(): void {
  const r = getHavenholdRaster();
  const w = r.width * SCALE;
  const h = r.height * SCALE;
  const overview = new Uint8Array(w * h * 4);
  for (let idx = 0; idx < r.surface.length; idx++) paintTile(overview, r, idx);
  paintDoorMarkers(overview, r);
  paintAnchorMarkers(overview, r);
  const out = resolve(process.argv[2] ?? "artifacts/town-gates/G1/overview.png");
  writePng(out, { w, h, buf: overview });
  writePng(resolve(dirname(out), "street-graph.png"), { w, h, buf: renderStreetGraph(r) });
}

main();
