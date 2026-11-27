/** Custom larger-than-OS 2D pixel-art cursor manager overriding ALL built-in HTML cursors. */
import { getItemDef, isBowItem } from "@dc2d/content";

export type GameCursorMode = "default" | "bow" | "melee" | "consumable" | "interact";

export function isUsableHeldItem(itemId: string | null | undefined): boolean {
  if (!itemId) return false;
  const def = getItemDef(itemId);
  return Boolean(def && (def.healHp || def.buffEffect || def.curesStatuses));
}

export function resolveGameCursorMode(opts: {
  readonly heldItem: string | null | undefined;
  readonly hoverInteractable?: boolean | undefined;
  readonly modalOpen?: boolean | undefined;
}): GameCursorMode {
  if (opts.modalOpen) return "default";
  if (opts.hoverInteractable) return "interact";
  if (!opts.heldItem) return "default";
  if (isBowItem(opts.heldItem)) return "bow";
  if (isUsableHeldItem(opts.heldItem)) return "consumable";
  const def = getItemDef(opts.heldItem);
  return def?.weaponArchetype ? "melee" : "default";
}

function encodeCursorSvg(body: string, hx: number, hy: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 18 18" shape-rendering="crispEdges">${body}</svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") ${hx} ${hy}, auto`;
}

const DEFAULT_ARROW_BODY = `<path d="M2 2h2v1h2v1h2v1h2v2H8v1h1v2H8v2H6v-2H5v-2H4v3H2V2z" fill="#0f172a"/><path d="M3 3v8h1V8h2v2h1v1h1V9H7V7h2V6H7V5H5V4H4V3H3z" fill="#fde68a"/><rect x="4" y="4" width="2" height="2" fill="#ffffff"/>`;
const RED_RETICLE_BODY = `<circle cx="9" cy="9" r="6" fill="none" stroke="#0f172a" stroke-width="2.4"/><circle cx="9" cy="9" r="6" fill="none" stroke="#ef4444" stroke-width="1.3"/><rect x="8" y="1" width="2" height="3" fill="#0f172a"/><rect x="8" y="14" width="2" height="3" fill="#0f172a"/><rect x="1" y="8" width="3" height="2" fill="#0f172a"/><rect x="14" y="8" width="3" height="2" fill="#0f172a"/><rect x="8" y="1" width="2" height="2" fill="#ef4444"/><rect x="8" y="15" width="2" height="2" fill="#ef4444"/><rect x="1" y="8" width="2" height="2" fill="#ef4444"/><rect x="15" y="8" width="2" height="2" fill="#ef4444"/><circle cx="9" cy="9" r="1.7" fill="#0f172a"/><circle cx="9" cy="9" r="1.2" fill="#ef4444"/>`;
const HAND_CURSOR_BODY = `<path d="M7 1h2v5h2v1h2v1h2v5l-1 3H6l-2-3V9h2V7h1V1z" fill="#0f172a"/><rect x="7" y="2" width="2" height="6" fill="#fef3c7"/><rect x="6" y="7" width="7" height="7" fill="#fde68a"/><rect x="9" y="7" width="2" height="3" fill="#f59e0b"/><rect x="11" y="8" width="2" height="3" fill="#f59e0b"/><rect x="5" y="9" width="2" height="3" fill="#fde68a"/><rect x="7" y="13" width="5" height="2" fill="#d97706"/>`;
const TEXT_BEAM_BODY = `<rect x="5" y="2" width="8" height="3" fill="#0f172a"/><rect x="5" y="13" width="8" height="3" fill="#0f172a"/><rect x="7" y="3" width="4" height="12" fill="#0f172a"/><rect x="6" y="3" width="6" height="1" fill="#fde68a"/><rect x="6" y="14" width="6" height="1" fill="#fde68a"/><rect x="8" y="4" width="2" height="10" fill="#fde68a"/>`;

const CURSOR_URIS: Readonly<Record<GameCursorMode, string>> = {
  default: encodeCursorSvg(DEFAULT_ARROW_BODY, 4, 4),
  bow: encodeCursorSvg(RED_RETICLE_BODY, 18, 18),
  melee: encodeCursorSvg(RED_RETICLE_BODY, 18, 18),
  consumable: encodeCursorSvg(
    `<rect x="4" y="2" width="10" height="14" rx="2" fill="#0f172a"/><rect x="5" y="3" width="8" height="12" fill="#fef3c7"/><rect x="8" y="5" width="2" height="8" fill="#16a34a"/><rect x="5" y="8" width="8" height="2" fill="#16a34a"/>`,
    18, 18,
  ),
  interact: encodeCursorSvg(HAND_CURSOR_BODY, 15, 4),
};

const TEXT_CURSOR_URI = encodeCursorSvg(TEXT_BEAM_BODY, 18, 18);

function ensureCustomCursorStyles(): void {
  if (typeof document === "undefined" || document.getElementById("ow-custom-cursor-css")) return;
  const root = document.documentElement.style;
  root.setProperty("--ow-cursor-default", CURSOR_URIS.default);
  root.setProperty("--ow-cursor-pointer", CURSOR_URIS.interact);
  root.setProperty("--ow-cursor-text", TEXT_CURSOR_URI);
  root.setProperty("--ow-cursor-active", CURSOR_URIS.default);
  const style = document.createElement("style");
  style.id = "ow-custom-cursor-css";
  style.textContent = `
    body:not(.ow-touch-mode), body:not(.ow-touch-mode) * { cursor: var(--ow-cursor-active) !important; }
    body:not(.ow-touch-mode) :is(.ow-modal, .ow-dlg-box, .ow-settings-modal, .ow-readable-modal, .ow-bounty-backdrop, .ow-bounty-board, .ow-hotbar, .ow-hud, .ow-title-card) {
      cursor: var(--ow-cursor-default) !important;
    }
    body:not(.ow-touch-mode) :is(button, a, [role="button"], input[type="range"], input[type="checkbox"], select, summary, .ow-dlg-btn, .ow-dlg-text, .ow-slot, .ow-settings-tab, .ow-use-held-btn, .ow-zoom-btn, .ow-readable-close, .ow-bounty-action-btn, .ow-bounty-close-btn) {
      cursor: var(--ow-cursor-pointer) !important;
    }
    body:not(.ow-touch-mode) :is(input[type="text"], input[type="search"], textarea) {
      cursor: var(--ow-cursor-text) !important;
    }
  `;
  document.head.appendChild(style);
}

export class GameCursorController {
  private lastMode: GameCursorMode | null = null;
  private activeTouch = false;

  sync(opts: {
    readonly host: HTMLElement;
    readonly heldItem: string | null | undefined;
    readonly hoverInteractable?: boolean | undefined;
    readonly modalOpen?: boolean | undefined;
    readonly touch: boolean;
  }): void {
    ensureCustomCursorStyles();
    if (opts.touch) {
      if (!this.activeTouch) {
        this.activeTouch = true;
        document.body.classList.add("ow-touch-mode");
        opts.host.style.cursor = "";
        this.lastMode = null;
      }
      return;
    }
    if (this.activeTouch) {
      this.activeTouch = false;
      document.body.classList.remove("ow-touch-mode");
    }
    const mode = resolveGameCursorMode({ heldItem: opts.heldItem, hoverInteractable: opts.hoverInteractable, modalOpen: opts.modalOpen });
    if (mode === this.lastMode) return;
    this.lastMode = mode;
    const uri = CURSOR_URIS[mode];
    document.documentElement.style.setProperty("--ow-cursor-active", uri);
    opts.host.style.cursor = uri;
  }
}
