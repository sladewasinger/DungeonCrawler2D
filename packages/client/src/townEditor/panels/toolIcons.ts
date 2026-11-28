/** Crisp inline SVG icon builder for Photoshop/Blender-style Town Editor tools (no innerHTML). */

export type ToolIconId =
  | "select"
  | "brush"
  | "eyedropper"
  | "raise"
  | "lower"
  | "stairs"
  | "shape"
  | "materials"
  | "assets";

const SVG_NS = "http://www.w3.org/2000/svg";

const ICON_PATHS: Readonly<Record<ToolIconId, readonly string[]>> = {
  select: ["M5 3l12 7.5-5.2 1.4 3 5.3-2 1-3-5.3L6 16.8V3z"],
  brush: [
    "M14.5 3.5l2 2-7.5 7.5-2-2 7.5-7.5z",
    "M7 11c-2.2 0-3.5 1.6-3.5 3.4 0 1-.4 1.6-1 2.1 1.4.6 3.5.7 5-.4.9-.7 1.5-1.8 1.5-3.1L7 11z",
  ],
  eyedropper: [
    "M14.8 3.2a2.1 2.1 0 0 1 3 3l-2.3 2.3 1 1-1.3 1.3-4-4 1.3-1.3 1 1 2.3-2.3z",
    "M10.2 7.8L4 14v3.5h3.5l6.2-6.2",
  ],
  raise: ["M4 16h12v2H4z", "M10 3l5 5h-3.2v5H8.2V8H5l5-5z"],
  lower: ["M4 3h12v2H4z", "M10 17l-5-5h3.2V7h3.6v5H15l-5 5z"],
  stairs: ["M3 16h4v-3.5h3.5V9H14V5.5h3v10.5H3z"],
  shape: [
    "M5 4h10l3 6-4 6H6L3 9l2-5z",
    "M4 4h2v2H4z",
    "M14 4h2v2h-2z",
    "M5 14h2v2H5z",
  ],
  materials: [
    "M3 3h6v6H3z",
    "M11 3h6v6h-6z",
    "M3 11h6v6H3z",
    "M11 11h6v6h-6z",
  ],
  assets: [
    "M10 2.5L17 6.5v7l-7 4-7-4v-7l7-4z",
    "M3.3 6.7L10 10.5l6.7-3.8",
    "M10 10.5v7",
  ],
};

function appendSvgPath(svg: SVGSVGElement, d: string): void {
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", d);
  path.setAttribute("fill", "currentColor");
  svg.appendChild(path);
}

export function makeToolIcon(id: ToolIconId, size = 18): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("aria-hidden", "true");
  for (const d of ICON_PATHS[id]) appendSvgPath(svg, d);
  return svg;
}
