/** Searchable curated sprite palette built directly from loaded sprite-manifest kit assets. */
import { getAllLoadedSpriteAssets, type LoadedSpriteAsset } from "../../render/textures/spriteManifest.js";
import { el, makeButton, makeInput } from "./domHelpers.js";

type PaletteCategory = "all" | "props" | "foliage" | "arch";

const CAT_LABELS: readonly { readonly id: PaletteCategory; readonly label: string }[] = [
  { id: "all", label: "All" },
  { id: "props", label: "Props" },
  { id: "foliage", label: "Foliage" },
  { id: "arch", label: "Arch" },
];

export class SpritePalettePanel {
  readonly el = el("aside", "te-palette");
  private readonly grid = el("div", "te-palette-grid");
  private readonly catBtns = new Map<PaletteCategory, HTMLButtonElement>();
  private category: PaletteCategory = "all";
  private query = "";
  private activeKitPath: string | null = null;

  constructor(private readonly onPickKit: (kitPath: string | null) => void) {
    const header = el("div", "te-panel-head");
    header.append(el("strong", undefined, "Sprite Palette"));
    const cats = el("div", "te-group");
    for (const c of CAT_LABELS) {
      const btn = makeButton({
        label: c.label,
        className: "te-btn-mini",
        active: c.id === "all",
        onClick: () => { this.category = c.id; this.refresh(); },
      });
      this.catBtns.set(c.id, btn);
      cats.append(btn);
    }
    const search = makeInput({ type: "text", value: "", placeholder: "Filter kit sprites...", onChange: () => {} });
    search.addEventListener("input", () => { this.query = search.value.trim().toLowerCase(); this.refresh(); });
    this.el.append(header, cats, search, this.grid);
  }

  setActiveKit(kitPath: string | null): void {
    this.activeKitPath = kitPath;
    this.refresh();
  }

  setVisible(visible: boolean): void {
    this.el.hidden = !visible;
  }

  refresh(): void {
    for (const [id, btn] of this.catBtns) btn.dataset.active = String(id === this.category);
    const items = this.filteredAssets();
    this.grid.replaceChildren(...items.map((a) => this.buildCard(a)));
  }

  private filteredAssets(): readonly LoadedSpriteAsset[] {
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

  private buildCard(asset: LoadedSpriteAsset): HTMLButtonElement {
    const card = el("button", "te-kit-card");
    card.type = "button";
    card.dataset.active = String(this.activeKitPath === asset.id);
    const img = el("img", "te-kit-thumb");
    img.src = asset.path ?? "";
    img.loading = "lazy";
    img.alt = asset.id;
    const short = asset.id.replace(/^kit\/(props|foliage|arch)\//, "");
    card.append(img, el("span", "te-kit-label", short));
    card.addEventListener("click", () => {
      const next = this.activeKitPath === asset.id ? null : asset.id;
      this.activeKitPath = next;
      this.onPickKit(next);
      this.refresh();
    });
    return card;
  }
}
