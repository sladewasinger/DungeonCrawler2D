/** Compact single-row top header: town selector, View overlays, time-of-day, Undo/Redo/Save & File menu. */
import { dayPhaseToHour } from "../../render/world/city/windowLightSchedule.js";
import { TOWN_TARGETS, type OverlayFlags } from "../model/editorTypes.js";
import { el, makeButton, makeSelect } from "./domHelpers.js";

export interface TopToolbarCallbacks {
  readonly onSelectTown: (townId: string) => void;
  readonly onToggleOverlay: (key: keyof OverlayFlags, val: boolean) => void;
  readonly onChangeDayPhase: (phase: number) => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onSaveMap: () => void;
  readonly onExportDcMap: () => void;
  readonly onImportDcMap: () => void;
  readonly onSyncBlends: () => void;
  readonly onImportBlend: () => void;
  readonly onReloadSprites: () => void;
  readonly onRebakeDirty: () => void;
}

type ToggleableViewKey = Exclude<keyof OverlayFlags, "cameraViews">;

const OVERLAY_SPECS: readonly { readonly key: ToggleableViewKey; readonly label: string }[] = [
  { key: "buildings", label: "Buildings" },
  { key: "props", label: "Props" },
  { key: "npcRoutes", label: "NPC Routes" },
  { key: "anchors", label: "Anchors" },
  { key: "bounds", label: "Bounds" },
  { key: "terrainGrid", label: "Grid" },
];

const TIME_PRESETS: readonly { readonly label: string; readonly phase: number }[] = [
  { label: "Dawn", phase: 0.29 }, { label: "Noon", phase: 0.5 },
  { label: "Dusk", phase: 0.77 }, { label: "Night", phase: 0.94 },
];

function formatClock(dayPhase: number): string {
  const hourFloat = dayPhaseToHour(dayPhase);
  const hh = Math.floor(hourFloat);
  const mm = Math.floor((hourFloat - hh) * 60);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export class TopToolbar {
  readonly el = el("header", "te-topbar");
  private readonly viewBtns = new Map<ToggleableViewKey, HTMLButtonElement>();
  private readonly viewState: Record<ToggleableViewKey, boolean>;
  private readonly undoBtn: HTMLButtonElement;
  private readonly redoBtn: HTMLButtonElement;
  private readonly saveMapBtn: HTMLButtonElement;
  private readonly rebakeBtn: HTMLButtonElement;
  private readonly filePopup = el("div", "te-menu-pop");
  private readonly timeSlider: HTMLInputElement;
  private readonly timeReadout: HTMLSpanElement;
  private readonly statusText = el("span", "te-toast", "");

  constructor(cb: TopToolbarCallbacks, initialOverlays: OverlayFlags) {
    this.viewState = {
      buildings: initialOverlays.buildings, props: initialOverlays.props, npcRoutes: initialOverlays.npcRoutes,
      anchors: initialOverlays.anchors, bounds: initialOverlays.bounds, terrainGrid: initialOverlays.terrainGrid,
    };
    this.timeSlider = el("input", "te-slider");
    this.timeReadout = el("span", "te-clock", formatClock(0.5));
    this.undoBtn = makeButton({ label: "Undo", onClick: cb.onUndo });
    this.redoBtn = makeButton({ label: "Redo", onClick: cb.onRedo });
    this.saveMapBtn = makeButton({ label: "Save Map", className: "te-btn te-btn-save", onClick: cb.onSaveMap });
    this.rebakeBtn = makeButton({ label: "Rebake (0)", className: "te-btn te-btn-warn", onClick: cb.onRebakeDirty });
    this.el.append(
      this.buildLeftGroup(cb),
      this.buildOverlayGroup(cb, initialOverlays),
      this.buildTimeGroup(cb),
      this.buildActionGroup(cb),
    );
    window.addEventListener("pointerdown", (e) => {
      if (!this.filePopup.hidden && !this.filePopup.parentElement?.contains(e.target as Node)) this.filePopup.hidden = true;
    });
  }

  private buildLeftGroup(cb: TopToolbarCallbacks): HTMLElement {
    const left = el("div", "te-group");
    left.append(
      el("span", "te-brand", "Town Editor"),
      makeSelect({ options: TOWN_TARGETS.map((t) => ({ value: t.id, label: t.label })), value: TOWN_TARGETS[0]!.id, onChange: cb.onSelectTown }),
    );
    return left;
  }

  private buildOverlayGroup(cb: TopToolbarCallbacks, initialOverlays: OverlayFlags): HTMLElement {
    const overlays = el("div", "te-group");
    overlays.append(el("span", "te-muted", "View:"));
    for (const ov of OVERLAY_SPECS) {
      const btn = makeButton({
        label: ov.label,
        className: "te-btn-mini",
        active: initialOverlays[ov.key],
        onClick: () => cb.onToggleOverlay(ov.key, !this.viewState[ov.key]),
      });
      this.viewBtns.set(ov.key, btn);
      overlays.append(btn);
    }
    return overlays;
  }

  private buildTimeGroup(cb: TopToolbarCallbacks): HTMLElement {
    const timeBox = el("div", "te-group");
    this.timeSlider.type = "range"; this.timeSlider.min = "0"; this.timeSlider.max = "1";
    this.timeSlider.step = "0.01"; this.timeSlider.value = "0.5";
    this.timeSlider.addEventListener("input", () => cb.onChangeDayPhase(Number(this.timeSlider.value)));
    timeBox.append(el("span", "te-muted", "Time"), this.timeSlider, this.timeReadout);
    for (const p of TIME_PRESETS) {
      timeBox.append(makeButton({ label: p.label, className: "te-btn-mini", onClick: () => cb.onChangeDayPhase(p.phase) }));
    }
    return timeBox;
  }

  private buildFileMenu(cb: TopToolbarCallbacks): HTMLElement {
    const wrap = el("div", "te-menu-wrap");
    const toggle = makeButton({
      label: "File ▾",
      onClick: () => { this.filePopup.hidden = !this.filePopup.hidden; },
    });
    this.filePopup.hidden = true;
    const item = (label: string, fn: () => void): HTMLButtonElement =>
      makeButton({ label, className: "te-menu-item", onClick: () => { this.filePopup.hidden = true; fn(); } });
    this.filePopup.append(
      item("Export .dcmap.json", cb.onExportDcMap),
      item("Import .dcmap.json", cb.onImportDcMap),
      item("Sync Modified .blends", cb.onSyncBlends),
      item("Import .blend Building", cb.onImportBlend),
      item("Reload Sprite Assets", cb.onReloadSprites),
    );
    wrap.append(toggle, this.filePopup);
    return wrap;
  }

  private buildActionGroup(cb: TopToolbarCallbacks): HTMLElement {
    const actions = el("div", "te-group");
    this.rebakeBtn.hidden = true;
    actions.append(this.undoBtn, this.redoBtn, this.saveMapBtn, this.rebakeBtn, this.buildFileMenu(cb), this.statusText);
    return actions;
  }

  sync(opts: {
    readonly overlays: OverlayFlags;
    readonly dayPhase: number;
    readonly canUndo: boolean;
    readonly canRedo: boolean;
    readonly mapDirty: boolean;
    readonly dirtyBuildingCount: number;
    readonly baking: boolean;
  }): void {
    for (const [key, btn] of this.viewBtns) {
      this.viewState[key] = opts.overlays[key];
      btn.dataset.active = String(opts.overlays[key]);
    }
    this.timeSlider.value = String(opts.dayPhase);
    this.timeReadout.textContent = formatClock(opts.dayPhase);
    this.undoBtn.disabled = !opts.canUndo;
    this.redoBtn.disabled = !opts.canRedo;
    this.saveMapBtn.textContent = opts.mapDirty ? "Save Map *" : "Save Map";
    this.rebakeBtn.hidden = opts.dirtyBuildingCount === 0 && !opts.baking;
    this.rebakeBtn.textContent = opts.baking ? "Baking..." : `Rebake (${opts.dirtyBuildingCount})`;
    this.rebakeBtn.disabled = opts.baking || opts.dirtyBuildingCount === 0;
  }

  setStatus(message: string, isError = false): void {
    this.statusText.textContent = message;
    this.statusText.dataset.error = String(isError);
  }
}
