/** Shared supersampled world-space Pixi Text factory guaranteeing crisp sans-serif rendering at any camera zoom [REQ-P14-52]. */
import { Text, type TextStyleAlign, type TextStyleFontWeight } from "pixi.js";

const DEFAULT_FONT_FAMILY = "system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif";
const BASE_RENDER_FONT_PX = 28;
const TEXT_RESOLUTION = 2;

export interface CrispWorldTextOpts {
  readonly text: string;
  readonly fill: string | number;
  readonly worldSizePx?: number | undefined;
  readonly fontWeight?: TextStyleFontWeight | undefined;
  readonly fontFamily?: string | undefined;
  readonly strokeColor?: string | number | undefined;
  readonly strokeWidth?: number | undefined;
  readonly anchorX?: number | undefined;
  readonly anchorY?: number | undefined;
  readonly wordWrap?: boolean | undefined;
  readonly wordWrapWidth?: number | undefined;
  readonly align?: TextStyleAlign | undefined;
}

function buildWrapFields(opts: CrispWorldTextOpts) {
  return {
    ...(opts.wordWrap !== undefined ? { wordWrap: opts.wordWrap } : {}),
    ...(opts.wordWrapWidth !== undefined ? { wordWrapWidth: opts.wordWrapWidth } : {}),
    ...(opts.align !== undefined ? { align: opts.align } : {}),
  };
}

function buildCrispTextStyle(opts: CrispWorldTextOpts, scale: number) {
  const strokeW = opts.strokeWidth ?? 1.45;
  const stroke = strokeW > 0
    ? { color: opts.strokeColor ?? 0x090d14, width: Math.max(2, Math.round(strokeW / scale)), join: "round" as const }
    : undefined;
  return {
    fontSize: BASE_RENDER_FONT_PX,
    fontWeight: opts.fontWeight ?? "800",
    fill: opts.fill,
    fontFamily: opts.fontFamily ?? DEFAULT_FONT_FAMILY,
    ...(stroke ? { stroke } : {}),
    ...buildWrapFields(opts),
  };
}

export function createCrispWorldText(opts: CrispWorldTextOpts): Text {
  const scale = (opts.worldSizePx ?? 6.72) / BASE_RENDER_FONT_PX;
  const txt = new Text({
    text: opts.text,
    resolution: TEXT_RESOLUTION,
    roundPixels: false,
    textureStyle: { scaleMode: "linear" },
    style: buildCrispTextStyle(opts, scale),
  });
  txt.scale.set(scale);
  if (opts.anchorX !== undefined || opts.anchorY !== undefined) {
    txt.anchor.set(opts.anchorX ?? 0.5, opts.anchorY ?? 0.5);
  }
  return txt;
}
