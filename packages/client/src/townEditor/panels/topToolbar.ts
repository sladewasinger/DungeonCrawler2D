/** Top toolbar: town selector, tools, debug overlays, time slider, undo/redo, .dcmap I/O & .blend sync. */
import { dayPhaseToHour } from "../../render/world/city/windowLightSchedule.js";
import { TOWN_TARGETS, type EditorToolId, type OverlayFlags } from "../model/editorTypes.js";
import { el, makeButton, makeCheckbox, makeSelect } from "./domHelpers.js";

export interface TopToolbarCallbacks {
  readonly onSelectTown: (townId: string) => void;
  readonly onSelectTool: (tool: EditorToolId) => void;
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

const TOOL_SPECS: readonly { readonly id: EditorToolId; readonly label: string }[] = [
  { id: "select", label: "1 Select" }, { id: "terrain", label: "2 Terrain" },
  { id: "building", label: "3 Buildings" }, { id: "dressing", label: "4 Props" },
  { id: "geometry", label: "5 Polylines" },
];

const OVERLAY_SPECS: readonly { readonly key: keyof OverlayFlags; readonly label: string }[] = [
  { key: "footprints", label: "Footprints" }, { key: "overhangs", label: "Overhangs" },
  { key: "doors", label: "Doors" }, { key: "terrainGrid", label: "Grid & Lines" },
  { key: "worldPoints", label: "Points & NPCs" },
];

const TIME_PRESETS: readonly { readonly label: string; readonly phase: number }[] = [
  { label: "Dawn", phase: 0.02 }, { label: "Noon", phase: 0.25 },
  { label: "Dusk", phase: 0.52 }, { label: "Night", phase: 0.78 },
];

function formatClock(dayPhase: number): string {
  const hourFloat = dayPhaseToHour(dayPhase);
  const hh = Math.floor(hourFloat);
  const mm = Math.floor((hourFloat - hh) * 60);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export class TopToolbar {
  readonly el = el("header", "te-topbar");
  private readonly toolBtns = new Map<EditorToolId, HTMLButtonElement>();
  private readonly undoBtn: HTMLButtonElement;
  private readonly redoBtn: HTMLButtonElement;
  private readonly saveMapBtn: HTMLButtonElement;
  private readonly rebakeBtn: HTMLButtonElement;
  private readonly timeSlider: HTMLInputElement;
  private readonly timeReadout: HTMLSpanElement;
  private readonly statusText = el("span", "te-toast", "");

  constructor(cb: TopToolbarCallbacks, initialOverlays: OverlayFlags) {
    this.timeSlider = el("input", "te-slider");
    this.timeReadout = el("span", "te-clock", formatClock(0.25));
    this.undoBtn = makeButton({ label: "Undo", onClick: cb.onUndo });
    this.redoBtn = makeButton({ label: "Redo", onClick: cb.onRedo });
    this.saveMapBtn = makeButton({ label: "Save Map", className: "te-btn te-btn-save", onClick: cb.onSaveMap });
    this.rebakeBtn = makeButton({ label: "Rebake Dirty (0)", className: "te-btn te-btn-warn", onClick: cb.onRebakeDirty });
    this.el.append(
      this.buildLeftGroup(cb),
      this.buildToolGroup(cb),
      this.buildOverlayGroup(cb, initialOverlays),
      this.buildTimeGroup(cb),
      this.buildActionGroup(cb),
    );
  }

  private buildLeftGroup(cb: TopToolbarCallbacks): HTMLElement {
    const left = el("div", "te-group");
    left.append(
      el("span", "te-brand", "Town Editor"),
      makeSelect({ options: TOWN_TARGETS.map((t) => ({ value: t.id, label: t.label })), value: TOWN_TARGETS[0]!.id, onChange: cb.onSelectTown }),
    );
    return left;
  }

  private buildToolGroup(cb: TopToolbarCallbacks): HTMLElement {
    const tools = el("div", "te-group");
    for (const spec of TOOL_SPECS) {
      const btn = makeButton({ label: spec.label, onClick: () => cb.onSelectTool(spec.id), active: spec.id === "select" });
      this.toolBtns.set(spec.id, btn);
      tools.append(btn);
    }
    return tools;
  }

  private buildOverlayGroup(cb: TopToolbarCallbacks, initialOverlays: OverlayFlags): HTMLElement {
    const overlays = el("div", "te-group");
    for (const ov of OVERLAY_SPECS) {
      overlays.append(makeCheckbox({ label: ov.label, checked: initialOverlays[ov.key], onChange: (val) => cb.onToggleOverlay(ov.key, val) }));
    }
    return overlays;
  }

  private buildTimeGroup(cb: TopToolbarCallbacks): HTMLElement {
    const timeBox = el("div", "te-group");
    this.timeSlider.type = "range"; this.timeSlider.min = "0"; this.timeSlider.max = "1";
    this.timeSlider.step = "0.01"; this.timeSlider.value = "0.25";
    this.timeSlider.addEventListener("input", () => cb.onChangeDayPhase(Number(this.timeSlider.value)));
    timeBox.append(el("span", "te-muted", "Time"), this.timeSlider, this.timeReadout);
    for (const p of TIME_PRESETS) {
      timeBox.append(makeButton({ label: p.label, className: "te-btn-mini", onClick: () => cb.onChangeDayPhase(p.phase) }));
    }
    return timeBox;
  }

  private buildActionGroup(cb: TopToolbarCallbacks): HTMLElement {
    const actions = el("div", "te-group");
    actions.append(
      this.undoBtn, this.redoBtn, this.saveMapBtn,
      makeButton({ label: "Export .dcmap", onClick: cb.onExportDcMap }),
      makeButton({ label: "Import .dcmap", onClick: cb.onImportDcMap }),
      makeButton({ label: "Sync .blends", className: "te-btn te-btn-play", onClick: cb.onSyncBlends }),
      makeButton({ label: "Import .blend", onClick: cb.onImportBlend }),
      makeButton({ label: "Reload Sprites", onClick: cb.onReloadSprites }),
      this.rebakeBtn, this.statusText,
    );
    return actions;
  }

  sync(opts: {
    readonly activeTool: EditorToolId;
    readonly dayPhase: number;
    readonly canUndo: boolean;
    readonly canRedo: boolean;
    readonly mapDirty: boolean;
    readonly dirtyBuildingCount: number;
    readonly baking: boolean;
  }): void {
    for (const [id, btn] of this.toolBtns) btn.dataset.active = String(id === opts.activeTool);
    this.timeSlider.value = String(opts.dayPhase);
    this.timeReadout.textContent = formatClock(opts.dayPhase);
    this.undoBtn.disabled = !opts.canUndo;
    this.redoBtn.disabled = !opts.canRedo;
    this.saveMapBtn.textContent = opts.mapDirty ? "Save Map *" : "Save Map";
    this.rebakeBtn.textContent = opts.baking ? "Baking..." : `Rebake Dirty (${opts.dirtyBuildingCount})`;
    this.rebakeBtn.disabled = opts.baking || opts.dirtyBuildingCount === 0;
  }

  setStatus(message: string, isError = false): void {
    this.statusText.textContent = message;
    this.statusText.dataset.error = String(isError);
  }
}
