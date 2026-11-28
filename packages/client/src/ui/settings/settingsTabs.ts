/** Pause-style Home & Tabbed view builders for SettingsMenu (Graphics, Gameplay, Audio, Controls, Respawn confirm). */
import { QUALITY_PRESETS, type QualityPresetId } from "@dc2d/content";
import type { GoreLevel } from "../../render/combat/gore/gorePrefs.js";
import { isFullscreenSupported, toggleFullscreen } from "../fullscreen.js";
import { formatRelativeZoom } from "./cameraZoom.js";
import { showParentCensorPrompt } from "./parentCensorModal.js";
import { makeChoiceRow, makeNode, makePillBtn, makeSection, makeToggleRow } from "./settingsControls.js";
import type { SettingsPrefs } from "./settingsPrefs.js";

export type SettingsViewId = "home" | "graphics" | "gameplay" | "audio" | "controls" | "confirmRespawn";

const CLS_TILE = "ow-settings-tile";
const CLS_NAV_GRID = "ow-settings-nav-grid";
const CLS_ROW = "ow-settings-row";
const CLS_ACTIONS = "ow-settings-actions";

const QUALITY_CHOICES: readonly { readonly id: QualityPresetId; readonly label: string }[] = [
  { id: "high", label: QUALITY_PRESETS.high.label },
  { id: "balanced", label: QUALITY_PRESETS.balanced.label },
  { id: "performance", label: QUALITY_PRESETS.performance.label },
];

const GORE_CHOICES: readonly { readonly id: GoreLevel; readonly label: string }[] = [
  { id: "full", label: "Full" }, { id: "reduced", label: "Reduced" }, { id: "off", label: "Off" },
];

const CROUCH_CHOICES: readonly { readonly id: "toggle" | "hold"; readonly label: string }[] = [
  { id: "toggle", label: "Toggle (C)" }, { id: "hold", label: "Hold (C)" },
];

const CONTROL_LINES: readonly [string, string][] = [
  ["Move", "WASD / Arrows (Kid Mode)"],
  ["Interact / Talk", "E / Enter / Tap"],
  ["Use Held Item", "F / HUD Button"],
  ["Torch · Crouch", "T · C"],
  ["Journal · Codex", "J · K"],
  ["World Map · Bag", "M · Tab"],
  ["Kid Auto-Action", "Ctrl / Cmd (with Arrows)"],
  ["Settings / Back", "Esc"],
];

export interface SettingsTabsHooks {
  readonly prefs: () => SettingsPrefs;
  readonly goreLevel: () => GoreLevel;
  readonly isLocalDebug: boolean;
  readonly initialZoom: number;
  readonly onUpdatePrefs: (patch: Partial<SettingsPrefs>) => void;
  readonly onSetQuality: (q: QualityPresetId) => void;
  readonly onSetGoreLevel: (g: GoreLevel) => void;
  readonly onZoom: (factor: number) => number;
  readonly onNavigate: (view: SettingsViewId) => void;
  readonly onResume: () => void;
  readonly onToggleCharacter: () => void;
  readonly onReturnToTitle: () => void;
  readonly onRespawn: () => void;
  readonly onResetLocalWorld?: () => void;
  readonly resetBtn: HTMLButtonElement | null;
  readonly parentHost: HTMLElement;
}

export function buildHomePausePanel(hooks: SettingsTabsHooks): HTMLDivElement {
  const wrap = makeNode("div", "ow-settings-home");
  const resume = makePillBtn("Resume Adventure", hooks.onResume, "ow-settings-primary ow-settings-full");
  const grid = makeNode("div", CLS_NAV_GRID);
  for (const [id, lbl] of [["graphics", "Graphics"], ["gameplay", "Gameplay"], ["audio", "Audio"], ["controls", "Controls"]] as const) {
    const b = makePillBtn(lbl, () => hooks.onNavigate(id), CLS_TILE);
    b.dataset.testid = `settings-tab-${id}`;
    grid.append(b);
  }
  const sessionRow = makeNode("div", CLS_NAV_GRID);
  const heroBtn = makePillBtn("Change Hero", () => { hooks.onResume(); hooks.onToggleCharacter(); }, CLS_TILE);
  const titleBtn = makePillBtn("Title Screen", () => { hooks.onResume(); hooks.onReturnToTitle(); }, CLS_TILE);
  sessionRow.append(heroBtn, titleBtn);

  const respawnBtn = makePillBtn("Respawn at Hearth", () => hooks.onNavigate("confirmRespawn"), "ow-settings-danger ow-settings-full");
  respawnBtn.dataset.testid = "settings-respawn-btn";
  wrap.append(resume, grid, sessionRow, respawnBtn);

  if (hooks.isLocalDebug) {
    const devRow = makeNode("div", CLS_NAV_GRID);
    const hb = makeToggleRow("Debug Hitboxes", hooks.prefs().showHitboxes, (v) => hooks.onUpdatePrefs({ showHitboxes: v }));
    hb.row.className = `ow-pill ${CLS_TILE}`;
    if (hooks.resetBtn) hooks.resetBtn.classList.add(CLS_TILE);
    devRow.append(hb.row, ...(hooks.resetBtn ? [hooks.resetBtn] : []));
    wrap.append(devRow);
  }
  return wrap;
}

export function buildGraphicsPanel(hooks: SettingsTabsHooks) {
  const sec = makeSection("Video & Graphics");
  const qualityChoice = makeChoiceRow({
    label: "Quality", choices: QUALITY_CHOICES, activeId: hooks.prefs().quality,
    onSelect: (id) => { hooks.onUpdatePrefs({ quality: id }); hooks.onSetQuality(id); },
  });
  const goreChoice = makeChoiceRow({
    label: "Gore", choices: GORE_CHOICES, activeId: hooks.goreLevel(),
    onSelect: (lvl) => hooks.onSetGoreLevel(lvl),
  });
  const zRow = makeNode("div", CLS_ROW);
  const zLbl = makeNode("span", ""); zLbl.textContent = "Camera Zoom";
  const zGrp = makeNode("div", CLS_ACTIONS);
  const zoomVal = makeNode("span", "ow-settings-zoom-val");
  zoomVal.textContent = formatRelativeZoom(hooks.initialZoom);
  zGrp.append(
    makePillBtn("−", () => { const next = hooks.onZoom(1 / 1.18); hooks.onUpdatePrefs({ cameraZoom: next }); }, "ow-zoom-btn"),
    zoomVal,
    makePillBtn("+", () => { const next = hooks.onZoom(1.18); hooks.onUpdatePrefs({ cameraZoom: next }); }, "ow-zoom-btn"),
  );
  zRow.append(zLbl, zGrp);

  const fps = makeToggleRow("Show FPS", hooks.prefs().showFps, (val) => hooks.onUpdatePrefs({ showFps: val }));
  const ping = makeToggleRow("Show Ping", hooks.prefs().showPing, (val) => hooks.onUpdatePrefs({ showPing: val }));
  sec.append(qualityChoice.row, goreChoice.row, zRow, fps.row, ping.row);

  let fsBtn: HTMLButtonElement | null = null;
  if (isFullscreenSupported()) {
    const fRow = makeNode("div", CLS_ROW);
    const fLbl = makeNode("span", ""); fLbl.textContent = "Fullscreen";
    fsBtn = makePillBtn("Toggle", () => void toggleFullscreen());
    fRow.append(fLbl, fsBtn);
    sec.append(fRow);
  }
  return { sec, qualityChoice, zoomVal, fsBtn };
}

export function buildGameplayPanel(hooks: SettingsTabsHooks) {
  const sec = makeSection("Gameplay & Family Safety");
  const censorRow = makeNode("div", CLS_ROW);
  const cLbl = makeNode("span", ""); cLbl.textContent = "Censor Nudity (Kid-Friendly)";
  const censorBtn = makePillBtn(hooks.prefs().censorNudity ? "On" : "Off", () => {
    const currentlyOn = hooks.prefs().censorNudity;
    if (currentlyOn) {
      showParentCensorPrompt(hooks.parentHost, () => {
        hooks.onUpdatePrefs({ censorNudity: false });
        censorBtn.dataset.active = "false"; censorBtn.textContent = "Off";
      });
      return;
    }
    hooks.onUpdatePrefs({ censorNudity: true });
    censorBtn.dataset.active = "true"; censorBtn.textContent = "On";
  });
  censorBtn.dataset.active = String(hooks.prefs().censorNudity);
  censorBtn.dataset.testid = "censor-nudity-toggle";
  censorRow.append(cLbl, censorBtn);

  const autoAim = makeToggleRow("Mobile / Kid Auto-Aim", hooks.prefs().autoAim, (v) => hooks.onUpdatePrefs({ autoAim: v }));
  const crouchChoice = makeChoiceRow({
    label: "Crouch Key", choices: CROUCH_CHOICES, activeId: hooks.prefs().crouchMode,
    onSelect: (mode) => { crouchChoice.setActive(mode); hooks.onUpdatePrefs({ crouchMode: mode }); },
  });
  sec.append(censorRow, autoAim.row, crouchChoice.row);
  return { sec, censorBtn };
}

export function buildControlsPanel(): HTMLDivElement {
  const sec = makeSection("Controls & Shortcuts");
  const grid = makeNode("div", "ow-controls-grid");
  for (const [label, keys] of CONTROL_LINES) {
    const item = makeNode("div", "ow-controls-item");
    const l = makeNode("span", ""); l.textContent = label;
    const k = makeNode("span", "ow-controls-key"); k.textContent = keys;
    item.append(l, k);
    grid.append(item);
  }
  sec.append(grid);
  return sec;
}

export function buildConfirmRespawnPanel(hooks: SettingsTabsHooks): HTMLDivElement {
  const sec = makeSection("Confirm Respawn");
  const msg = makeNode("p", "ow-censor-desc");
  msg.textContent = "Return to the Newbury Sanctuary Hearth? You may drop carried Frontier spoils outside town.";
  const row = makeNode("div", CLS_ACTIONS);
  const back = makePillBtn("Keep Playing", () => hooks.onNavigate("home"), CLS_TILE);
  const confirm = makePillBtn("Confirm Respawn", () => { hooks.onResume(); hooks.onRespawn(); }, `ow-settings-danger ${CLS_TILE}`);
  confirm.dataset.testid = "confirm-respawn-btn";
  row.append(back, confirm);
  sec.append(msg, row);
  return sec;
}
