/** Discovery Index / Codex [K]: Bestiary (spotted vs >=1 kill), Wildlife, Townsfolk, Landmarks & Stats. */
import { CITY_NPC_ROSTER, getAffinityTier } from "@dc2d/content";
import { POI_CATALOG_LIST, type CityProgressSnapshot } from "@dc2d/engine";
import { isCompactPaginationViewport, renderPagedSection } from "../dom/pagedGrid.js";
import { domNode } from "../hud/slotRenderer.js";
import type { DiscoveryIndexState } from "./discoveryIndexStore.js";
import { ensureDiscoveryIndexStyles } from "./discoveryIndexStyles.js";

type CodexIndexTab = "bestiary" | "wildlife" | "townsfolk" | "landmarks" | "stats";

interface CreatureMeta { readonly kind: string; readonly name: string; readonly sigil: string; readonly lore: string }

const WILDLIFE_META: readonly CreatureMeta[] = [
  { kind: "wolf", name: "Timber Wolf", sigil: "W", lore: "Pack stalker that flanks torches along forest clearings." },
  { kind: "bear", name: "Briar Bear", sigil: "B", lore: "Heavy territorial bruiser; telegraphed lunges deal crushing impact." },
  { kind: "spider", name: "Gloomweaver Spider", sigil: "S", lore: "Spits binding silk webs and ambushes travelers in bogs." },
  { kind: "boar", name: "Tusked Boar", sigil: "R", lore: "Charges down dirt lanes when startled at close range." },
  { kind: "slime", name: "Verdant Slime", sigil: "O", lore: "Gelatinous ooze that absorbs blunt blows and drops sticky gel." },
];

const BESTIARY_META: readonly CreatureMeta[] = [
  { kind: "goblin", name: "Raider Goblin", sigil: "G", lore: "Nimble camp skirmisher wielding rusty iron and crude torches." },
  { kind: "orc", name: "Highland Orc", sigil: "K", lore: "Armored brute leading frontier warbands near stone rings." },
  { kind: "skeleton", name: "Risen Sentinel", sigil: "X", lore: "Undead ruin guard that patrols sunken stonework." },
  { kind: "golem", name: "Runic Golem", sigil: "M", lore: "Stone-forged guardian defending ancient wilderness anvils." },
  { kind: "warden-boss", name: "The Ironbound Warden", sigil: "♛", lore: "Master guardian holding the keystones to deeper floors." },
];

function makeCard(opts: { readonly title: string; readonly sub: string; readonly sigil: string; readonly tier: "locked" | "spotted" | "full" }): HTMLElement {
  const card = domNode("div", "ow-codex-card");
  card.dataset.tier = opts.tier;
  const sig = domNode("div", "ow-codex-sigil"); sig.textContent = opts.sigil;
  const txt = domNode("div", "ow-hub-text");
  const t = domNode("div", "ow-hub-title"); t.textContent = opts.title;
  const s = domNode("div", "ow-hub-sub"); s.textContent = opts.sub;
  txt.append(t, s);
  card.append(sig, txt);
  return card;
}

function makeStatCard(label: string, value: number): HTMLElement {
  const card = domNode("div", "ow-codex-card");
  card.dataset.tier = "full";
  const val = domNode("div", "ow-codex-stat-val"); val.textContent = value.toLocaleString();
  const lbl = domNode("div", "ow-hub-title"); lbl.textContent = label;
  card.append(val, lbl);
  return card;
}

function creatureCardEntry(c: CreatureMeta, rec: { readonly spotted: boolean; readonly kills: number } | undefined): HTMLElement {
  const spotted = rec?.spotted ?? false;
  const kills = rec?.kills ?? 0;
  if (!spotted && kills === 0) {
    return makeCard({ title: "??? Unknown Creature", sub: "Spot in the wilds to register silhouette.", sigil: "?", tier: "locked" });
  }
  if (kills < 1) {
    return makeCard({ title: `${c.name} (Silhouette)`, sub: "Spotted! Defeat 1 to unlock full field notes.", sigil: c.sigil, tier: "spotted" });
  }
  return makeCard({ title: `${c.name} · Slain ${kills}`, sub: c.lore, sigil: c.sigil, tier: "full" });
}

function buildCreatureCards(list: readonly CreatureMeta[], state: DiscoveryIndexState): HTMLElement[] {
  return list.map((c) => creatureCardEntry(c, state.entities[c.kind]));
}

export class DiscoveryIndexModal {
  readonly el: HTMLElement;
  private readonly tabsEl: HTMLDivElement;
  private readonly bodyEl: HTMLDivElement;
  private tab: CodexIndexTab = "bestiary";
  private page = 0;
  private open = false;
  private lastFp = "";
  private lastSync: { readonly state: DiscoveryIndexState; readonly progress?: CityProgressSnapshot | undefined } | null = null;

  constructor(host: HTMLElement, onClose: () => void) {
    ensureDiscoveryIndexStyles();
    this.el = domNode("section", "ow-modal ow-hub-modal ow-discovery-index-modal");
    this.el.hidden = true;
    const head = domNode("div", "ow-modal-head");
    const title = domNode("span"); title.textContent = "Discovery Index / Codex [K]";
    const close = domNode("button", "ow-pill"); close.type = "button"; close.textContent = "Close";
    close.addEventListener("click", onClose);
    head.append(title, close);
    this.tabsEl = domNode("div", "ow-hub-tabs");
    this.bodyEl = domNode("div", "ow-hub-scroll");
    this.el.append(head, this.tabsEl, this.bodyEl);
    host.append(this.el);
  }

  isOpen(): boolean { return this.open; }
  setOpen(next: boolean): void {
    if (this.open === next) return;
    this.open = next; this.el.hidden = !next; if (next) this.lastFp = "";
  }
  toggle(): void { this.setOpen(!this.open); }

  sync(state: DiscoveryIndexState, progress?: CityProgressSnapshot | undefined): void {
    this.el.hidden = !this.open;
    if (!this.open) return;
    this.lastSync = { state, progress };
    const fp = `${this.tab}:${this.page}:${JSON.stringify(state)}:${Object.keys(progress?.affinities ?? {}).length}`;
    if (fp === this.lastFp) return;
    this.lastFp = fp;
    this.renderTabs();
    const cards = this.buildCardsForTab(state, progress);
    this.page = renderPagedSection({
      container: this.bodyEl, items: cards, page: this.page,
      pageSize: isCompactPaginationViewport() ? 4 : 6,
      renderItem: (c) => c,
      onPageChange: (next) => { this.page = next; this.lastFp = ""; if (this.lastSync) this.sync(this.lastSync.state, this.lastSync.progress); },
    });
  }

  private renderTabs(): void {
    const tabs: readonly [CodexIndexTab, string][] = [
      ["bestiary", "Bestiary"], ["wildlife", "Wildlife"], ["townsfolk", "Townsfolk"],
      ["landmarks", "Landmarks"], ["stats", "Stats"],
    ];
    this.tabsEl.replaceChildren(...tabs.map(([id, label]) => {
      const b = domNode("button", "ow-pill ow-hub-tab"); b.type = "button"; b.textContent = label;
      b.dataset.active = String(this.tab === id);
      b.addEventListener("click", () => {
        this.tab = id; this.page = 0; this.lastFp = "";
        if (this.lastSync) this.sync(this.lastSync.state, this.lastSync.progress);
      });
      return b;
    }));
  }

  private buildCardsForTab(state: DiscoveryIndexState, progress?: CityProgressSnapshot | undefined): HTMLElement[] {
    if (this.tab === "bestiary") return buildCreatureCards(BESTIARY_META, state);
    if (this.tab === "wildlife") return buildCreatureCards(WILDLIFE_META, state);
    if (this.tab === "townsfolk") {
      return CITY_NPC_ROSTER.map((n) => {
        const known = state.npcs.includes(n.id) || (progress?.affinities[n.id] ?? 0) > 0;
        if (!known) return makeCard({ title: "??? Townsfolk", sub: `Speak with residents near ${n.homeZone} to meet.`, sigil: "?", tier: "locked" });
        const aff = progress?.affinities[n.id] ?? 0;
        return makeCard({ title: `${n.name} (${n.title})`, sub: `${getAffinityTier(aff)} · ${n.homeZone} · Likes: ${n.favoriteGifts.join(", ")}`, sigil: n.name.slice(0, 1), tier: "full" });
      });
    }
    if (this.tab === "landmarks") {
      return POI_CATALOG_LIST.map((p) => {
        const found = state.pois.includes(p.kind) || state.pois.includes(p.displayName);
        if (!found) return makeCard({ title: "??? Frontier Site", sub: "Discover this landmark in the wilds to chart it.", sigil: "?", tier: "locked" });
        return makeCard({ title: p.displayName, sub: p.flavor, sigil: "✦", tier: "full" });
      });
    }
    const st = state.stats;
    return [
      makeStatCard("Tiles Explored", st.steps),
      makeStatCard("Foes Defeated", st.kills),
      makeStatCard("Gold Earned", st.goldEarned),
      makeStatCard("Townsfolk Spoken To", state.npcs.length),
      makeStatCard("Landmarks Discovered", state.pois.length),
      makeStatCard("Secrets Uncovered", st.secretsFound),
    ];
  }
}
