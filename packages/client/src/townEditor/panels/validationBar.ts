/** Bottom hover readout & live layout validation bar with clickable issue jumper. */
import { TOWN_SURFACES, WILDERNESS_SURFACE, rasterIndexOf, type LayoutPoint, type TownRaster } from "@dc2d/content";
import type { ValidationIssue, ValidationReport } from "../model/editorTypes.js";
import { el, makeButton } from "./domHelpers.js";

function formatTileHover(opts: { readonly tile: LayoutPoint; readonly raster: TownRaster; readonly buildingId: string | null; readonly zoom: number }): string {
  const tx = Math.floor(opts.tile[0]); const ty = Math.floor(opts.tile[1]);
  const ri = rasterIndexOf(opts.raster, tx, ty);
  if (ri < 0) return `Tile (${tx}, ${ty}) · outside · Zoom ${opts.zoom.toFixed(2)}×`;
  const si = opts.raster.surface[ri] ?? WILDERNESS_SURFACE;
  const sf = si === WILDERNESS_SURFACE ? "wilderness" : (TOWN_SURFACES[si] ?? "unassigned");
  const elev = opts.raster.inside[ri] === 1 ? (opts.raster.elevation[ri] ?? 0) : 0;
  return `Tile (${tx}, ${ty}) · Elev ${elev} · ${sf}${opts.buildingId ? ` · Bldg: ${opts.buildingId}` : ""} · Zoom ${opts.zoom.toFixed(2)}×`;
}
export class ValidationBar {
  readonly el = el("footer", "te-bottombar");
  private readonly hoverLabel = el("span", "te-hover-readout", "Tile: —");
  private readonly pillsHost = el("div", "te-group");
  private readonly popup = el("div", "te-issue-popup");
  private popupOpen = false;
  private lastReport: ValidationReport | null = null;

  constructor(private readonly onJumpToIssue: (issue: ValidationIssue) => void) {
    this.popup.hidden = true;
    this.el.append(this.hoverLabel, this.pillsHost, this.popup);
  }

  updateHover(opts: {
    readonly tile: LayoutPoint | null;
    readonly raster: TownRaster;
    readonly buildingId: string | null;
    readonly zoom: number;
  }): void {
    this.hoverLabel.textContent = opts.tile
      ? formatTileHover({ tile: opts.tile, raster: opts.raster, buildingId: opts.buildingId, zoom: opts.zoom })
      : `Zoom: ${opts.zoom.toFixed(2)}×`;
  }

  updateValidation(report: ValidationReport): void {
    this.lastReport = report;
    const specs = [
      { label: `Overlaps: ${report.overlaps}`, count: report.overlaps, kind: "overlap" as const },
      { label: `Blocked Doors: ${report.blockedDoors}`, count: report.blockedDoors, kind: "blocked-door" as const },
      { label: `Hidden Doors: ${report.hiddenDoors}`, count: report.hiddenDoors, kind: "hidden-door" as const },
      { label: `Unreachable: ${report.unreachable}`, count: report.unreachable, kind: "unreachable" as const },
    ];
    this.pillsHost.replaceChildren(...specs.map((s) => {
      const btn = makeButton({
        label: s.label,
        className: "te-val-pill",
        onClick: () => { this.popupOpen = !this.popupOpen && report.issues.length > 0; this.renderPopup(); },
      });
      btn.dataset.bad = String(s.count > 0);
      return btn;
    }));
    if (this.popupOpen) this.renderPopup();
  }

  private renderPopup(): void {
    const issues = this.lastReport?.issues ?? [];
    this.popup.hidden = !this.popupOpen || issues.length === 0;
    if (this.popup.hidden) return;
    this.popup.replaceChildren(
      el("div", "te-panel-head", `Validation Issues (${issues.length})`),
      ...issues.slice(0, 40).map((issue) => makeButton({
        label: `${issue.label} @ (${issue.x.toFixed(1)}, ${issue.y.toFixed(1)})`,
        className: "te-issue-row",
        onClick: () => { this.onJumpToIssue(issue); this.popupOpen = false; this.popup.hidden = true; },
      })),
    );
  }
}
