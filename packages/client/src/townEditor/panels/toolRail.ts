/** Photoshop/Blender-style left vertical tool rail with icons, shortcuts, and drawer toggles. */
import type { EditorToolId, LeftDrawerId } from "../model/editorTypes.js";
import { el } from "./domHelpers.js";
import { makeToolIcon, type ToolIconId } from "./toolIcons.js";

export interface ToolRailCallbacks {
  readonly onSelectTool: (tool: EditorToolId) => void;
  readonly onToggleDrawer: (drawer: Exclude<LeftDrawerId, null>) => void;
}

interface RailToolSpec {
  readonly id: EditorToolId;
  readonly icon: ToolIconId;
  readonly keyHint: string;
  readonly title: string;
}

const TOOL_SPECS: readonly RailToolSpec[] = [
  { id: "select", icon: "select", keyHint: "V", title: "Select & Move (V)" },
  { id: "brush", icon: "brush", keyHint: "B", title: "Terrain Brush (B)" },
  { id: "eyedropper", icon: "eyedropper", keyHint: "I", title: "Eyedropper — Pick Tile Material (I)" },
  { id: "raise", icon: "raise", keyHint: "R", title: "Raise Elevation +1 (R)" },
  { id: "lower", icon: "lower", keyHint: "L", title: "Lower Elevation -1 (L)" },
  { id: "stairs", icon: "stairs", keyHint: "S", title: "Paint Stairs (S)" },
  { id: "shape", icon: "shape", keyHint: "P", title: "Shape Polygon / Street / Water / Wall (P)" },
];

const DRAWER_SPECS: readonly {
  readonly id: Exclude<LeftDrawerId, null>;
  readonly icon: ToolIconId;
  readonly keyHint: string;
  readonly title: string;
}[] = [
  { id: "materials", icon: "materials", keyHint: "M", title: "Terrain Materials Picker (M)" },
  { id: "assets", icon: "assets", keyHint: "A", title: "Assets Drawer — Drag Props & Buildings (A)" },
];

function buildRailButton(opts: {
  readonly icon: ToolIconId;
  readonly keyHint: string;
  readonly title: string;
  readonly onClick: () => void;
}): HTMLButtonElement {
  const btn = el("button", "te-rail-btn");
  btn.type = "button";
  btn.title = opts.title;
  btn.setAttribute("aria-label", opts.title);
  btn.append(makeToolIcon(opts.icon, 18), el("span", "te-rail-key", opts.keyHint));
  btn.addEventListener("click", opts.onClick);
  return btn;
}

export class ToolRail {
  readonly el = el("nav", "te-toolrail");
  private readonly toolBtns = new Map<EditorToolId, HTMLButtonElement>();
  private readonly drawerBtns = new Map<Exclude<LeftDrawerId, null>, HTMLButtonElement>();

  constructor(cb: ToolRailCallbacks) {
    for (const spec of TOOL_SPECS) {
      const btn = buildRailButton({ ...spec, onClick: () => cb.onSelectTool(spec.id) });
      this.toolBtns.set(spec.id, btn);
      this.el.append(btn);
    }
    this.el.append(el("div", "te-rail-sep"));
    for (const d of DRAWER_SPECS) {
      const btn = buildRailButton({ ...d, onClick: () => cb.onToggleDrawer(d.id) });
      this.drawerBtns.set(d.id, btn);
      this.el.append(btn);
    }
  }

  sync(activeTool: EditorToolId, activeDrawer: LeftDrawerId): void {
    for (const [id, btn] of this.toolBtns) btn.dataset.active = String(id === activeTool);
    for (const [id, btn] of this.drawerBtns) btn.dataset.drawerOpen = String(id === activeDrawer);
  }
}
