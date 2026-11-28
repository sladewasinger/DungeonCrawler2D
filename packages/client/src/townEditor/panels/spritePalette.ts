/** Expandable drag-and-drop Assets drawer (Props & Buildings) built from sprite-manifest & building catalog. */
import { listBuildingAssets, type BuildingAssetEntry } from "@dc2d/content";
import { getAllLoadedSpriteAssets, getLoadedSpriteAsset, type LoadedSpriteAsset } from "../../render/textures/spriteManifest.js";
import type { AssetDragPayload } from "../model/editorTypes.js";
import { el, makeButton, makeInput } from "./domHelpers.js";

type AssetTab = "props" | "buildings";
type PaletteCategory = "all" | "props" | "foliage" | "arch";
const MINI_BTN = "te-btn-mini";

const CAT_LABELS: readonly { readonly id: PaletteCategory; readonly label: string }[] = [
  { id: "all", label: "All" },
  { id: "props", label: "Props" },
  { id: "foliage", label: "Foliage" },
  { id: "arch", label: "Arch" },
];

export interface SpritePaletteCallbacks {
  readonly onClose: () => void;
  readonly onDragMove: (payload: AssetDragPayload, clientX: number, clientY: number) => void;
  readonly onDragEnd: (payload: AssetDragPayload, clientX: number, clientY: number) => void;
}

function createDragGhost(payload: AssetDragPayload): HTMLElement {
  const ghost = el("div", "te-drag-ghost");
  if (payload.thumbUrl) {
    const img = el("img", "te-drag-ghost-img");
    img.src = payload.thumbUrl;
    ghost.append(img);
  }
  ghost.append(el("span", "te-drag-ghost-lbl", payload.label));
  document.body.appendChild(ghost);
  return ghost;
}

function attachCardDrag(card: HTMLElement, payload: AssetDragPayload, cb: SpritePaletteCallbacks): void {
  card.addEventListener("pointerdown", (downEvt) => {
    if (downEvt.button !== 0) return;
    downEvt.preventDefault();
    const ox = downEvt.clientX;
    const oy = downEvt.clientY;
    let active = false;
    let ghost: HTMLElement | null = null;
    const onMove = (e: PointerEvent): void => {
      if (!active && Math.hypot(e.clientX - ox, e.clientY - oy) < 4) return;
      if (!active) { active = true; ghost = createDragGhost(payload); }
      if (ghost) { ghost.style.left = `${e.clientX + 12}px`; ghost.style.top = `${e.clientY + 12}px`; }
      cb.onDragMove(payload, e.clientX, e.clientY);
    };
    const onUp = (e: PointerEvent): void => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      ghost?.remove();
      if (active) cb.onDragEnd(payload, e.clientX, e.clientY);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  });
}

export class SpritePalettePanel {
  readonly el = el("aside", "te-drawer");
  private readonly grid = el("div", "te-palette-grid");
  private readonly tabPropsBtn: HTMLButtonElement;
  private readonly tabBldgsBtn: HTMLButtonElement;
  private readonly catRow = el("div", "te-group");
  private readonly catBtns = new Map<PaletteCategory, HTMLButtonElement>();
  private tab: AssetTab = "props";
  private category: PaletteCategory = "all";
  private query = "";

  constructor(private readonly cb: SpritePaletteCallbacks) {
    const head = el("div", "te-drawer-head");
    head.append(el("strong", "te-panel-head-title", "Assets"), makeButton({ label: "×", className: MINI_BTN, onClick: cb.onClose }));
    const tabs = el("div", "te-seg");
    this.tabPropsBtn = makeButton({ label: "Props", className: MINI_BTN, active: true, onClick: () => { this.tab = "props"; this.refresh(); } });
    this.tabBldgsBtn = makeButton({ label: "Buildings", className: MINI_BTN, active: false, onClick: () => { this.tab = "buildings"; this.refresh(); } });
    tabs.append(this.tabPropsBtn, this.tabBldgsBtn);
    this.buildCategories();
    const search = makeInput({ type: "text", value: "", placeholder: "Filter assets...", onChange: () => {} });
    search.addEventListener("input", () => { this.query = search.value.trim().toLowerCase(); this.refresh(); });
    this.el.append(head, tabs, el("div", "te-muted", "Drag an asset onto the map to place 1 copy."), this.catRow, search, this.grid);
    this.el.hidden = true;
  }

  private buildCategories(): void {
    for (const c of CAT_LABELS) {
      const btn = makeButton({ label: c.label, className: MINI_BTN, active: c.id === "all", onClick: () => { this.category = c.id; this.refresh(); } });
      this.catBtns.set(c.id, btn);
      this.catRow.append(btn);
    }
  }

  setVisible(visible: boolean): void {
    this.el.hidden = !visible;
  }

  refresh(): void {
    this.tabPropsBtn.dataset.active = String(this.tab === "props");
    this.tabBldgsBtn.dataset.active = String(this.tab === "buildings");
    this.catRow.hidden = this.tab !== "props";
    for (const [id, btn] of this.catBtns) btn.dataset.active = String(id === this.category);
    const cards = this.tab === "props"
      ? this.filteredProps().map((a) => this.buildPropCard(a))
      : this.filteredBuildings().map((b) => this.buildBuildingCard(b));
    this.grid.replaceChildren(...cards);
  }

  private filteredProps(): readonly LoadedSpriteAsset[] {
    return getAllLoadedSpriteAssets()
      .filter((a) => {
        if (!a.path) return false;
        const matchPrefix = this.category === "all"
          ? a.id.startsWith("kit/props/") || a.id.startsWith("kit/foliage/") || a.id.startsWith("kit/arch/")
          : a.id.startsWith(`kit/${this.category}/`);
        return matchPrefix && (!this.query || a.id.toLowerCase().includes(this.query));
      })
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  private filteredBuildings(): readonly BuildingAssetEntry[] {
    return [...listBuildingAssets()]
      .filter((b) => !this.query || b.label.toLowerCase().includes(this.query) || b.assetId.includes(this.query))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  private buildPropCard(asset: LoadedSpriteAsset): HTMLButtonElement {
    const label = asset.id.replace(/^kit\/(props|foliage|arch)\//, "");
    const thumbUrl = asset.path ?? "";
    const card = el("button", "te-kit-card");
    card.type = "button";
    card.title = `Drag onto map to place ${label}`;
    const img = el("img", "te-kit-thumb");
    img.src = thumbUrl; img.loading = "lazy"; img.alt = label; img.draggable = false;
    card.append(img, el("span", "te-kit-label", label));
    attachCardDrag(card, { kind: "prop", kitPath: asset.id, label, thumbUrl }, this.cb);
    return card;
  }

  private buildBuildingCard(b: BuildingAssetEntry): HTMLButtonElement {
    const thumbUrl = getLoadedSpriteAsset(b.spriteKey)?.path ?? "";
    const card = el("button", "te-kit-card");
    card.type = "button";
    card.title = `Drag onto map to place ${b.label}`;
    if (thumbUrl) {
      const img = el("img", "te-kit-thumb");
      img.src = thumbUrl; img.loading = "lazy"; img.alt = b.label; img.draggable = false;
      card.append(img);
    }
    card.append(el("span", "te-kit-label", `${b.label} (${b.widthTiles}×${b.depthTiles})`));
    attachCardDrag(card, { kind: "building", assetId: b.assetId, label: b.label, thumbUrl }, this.cb);
    return card;
  }
}
