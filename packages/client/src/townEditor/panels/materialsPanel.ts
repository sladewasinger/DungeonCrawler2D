/** Visual grid picker panel for Town Editor terrain textures with live pixel-art swatches. */
import type { TownSurface } from "@dc2d/content";
import type { TerrainTileAtlas } from "../../render/textures/terrainTextures.js";
import { el, makeButton, makeInput } from "./domHelpers.js";
import { TERRAIN_MATERIALS, renderMaterialSwatchDataUrl, type MaterialCategory } from "./terrainMaterialCatalog.js";

type FilterCategory = "all" | MaterialCategory;

const CATEGORIES: readonly { readonly id: FilterCategory; readonly label: string }[] = [
  { id: "all", label: "All" },
  { id: "paved", label: "Paved" },
  { id: "natural", label: "Natural" },
  { id: "structure", label: "Struct" },
];

export class MaterialsPanel {
  readonly el = el("aside", "te-drawer");
  private readonly grid = el("div", "te-mat-grid");
  private readonly catBtns = new Map<FilterCategory, HTMLButtonElement>();
  private atlas: TerrainTileAtlas | null = null;
  private category: FilterCategory = "all";
  private query = "";
  private activeSurface: TownSurface | "keep" = "garden-lawn";

  constructor(private readonly opts: {
    readonly onPickSurface: (surface: TownSurface | "keep") => void;
    readonly onClose: () => void;
  }) {
    const head = el("div", "te-drawer-head");
    head.append(
      el("strong", "te-panel-head-title", "Terrain Materials"),
      makeButton({ label: "×", className: "te-btn-mini", onClick: opts.onClose }),
    );
    const cats = el("div", "te-group");
    for (const c of CATEGORIES) {
      const btn = makeButton({
        label: c.label,
        className: "te-btn-mini",
        active: c.id === "all",
        onClick: () => { this.category = c.id; this.refresh(); },
      });
      this.catBtns.set(c.id, btn);
      cats.append(btn);
    }
    const search = makeInput({ type: "text", value: "", placeholder: "Filter surfaces...", onChange: () => {} });
    search.addEventListener("input", () => { this.query = search.value.trim().toLowerCase(); this.refresh(); });
    this.el.append(head, cats, search, this.grid);
    this.el.hidden = true;
  }

  setAtlas(atlas: TerrainTileAtlas): void {
    this.atlas = atlas;
    this.refresh();
  }

  setVisible(visible: boolean): void {
    this.el.hidden = !visible;
  }

  setActiveSurface(surface: TownSurface | "keep"): void {
    this.activeSurface = surface;
    this.refresh();
  }

  refresh(): void {
    for (const [id, btn] of this.catBtns) btn.dataset.active = String(id === this.category);
    if (!this.atlas) return;
    const cards: HTMLButtonElement[] = [];
    if (this.category === "all" && !this.query) {
      cards.push(this.buildCard("keep", "(Keep Surface)"));
    }
    for (const item of this.filteredMaterials()) {
      cards.push(this.buildCard(item.surface, item.label));
    }
    this.grid.replaceChildren(...cards);
  }

  private filteredMaterials() {
    return TERRAIN_MATERIALS.filter((m) => {
      const catOk = this.category === "all" || m.category === this.category;
      const qOk = !this.query || m.label.toLowerCase().includes(this.query) || m.surface.includes(this.query);
      return catOk && qOk;
    });
  }

  private buildCard(surface: TownSurface | "keep", label: string): HTMLButtonElement {
    const card = el("button", "te-mat-card");
    card.type = "button";
    card.dataset.active = String(this.activeSurface === surface);
    card.title = `${label} (${surface})`;
    const img = el("img", "te-mat-swatch");
    img.src = this.atlas ? renderMaterialSwatchDataUrl(this.atlas, surface) : "";
    img.alt = label;
    card.append(img, el("span", "te-kit-label", label));
    card.addEventListener("click", () => {
      this.activeSurface = surface;
      this.opts.onPickSurface(surface);
      this.refresh();
    });
    return card;
  }
}
