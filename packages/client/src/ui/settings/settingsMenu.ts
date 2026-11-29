/** Unified desktop & mobile Pause-style tabbed Settings modal (Home, Graphics, Gameplay, Audio, Controls). */
import { type QualityPresetId } from "@dc2d/content";
import type { AudioEngine } from "../../audio/audioEngine.js";
import type { AudioPrefs } from "../../audio/audioPrefs.js";
import { loadGoreLevel, saveGoreLevel, type GoreLevel } from "../../render/combat/gore/gorePrefs.js";
import { isFullscreenActive, onFullscreenChange } from "../fullscreen.js";
import { formatRelativeZoom, sanitizeCameraZoom } from "./cameraZoom.js";
import { makeNode, makePillBtn, makeSection, makeSliderRow, type makeChoiceRow } from "./settingsControls.js";
import { loadSettingsPrefs, saveSettingsPrefs, type SettingsPrefs } from "./settingsPrefs.js";
import { ensureSettingsStyles } from "./settingsStyles.js";
import {
  buildConfirmRespawnPanel, buildControlsPanel, buildGameplayPanel,
  buildGraphicsPanel, buildHomePausePanel, type SettingsViewId,
} from "./settingsTabs.js";

export interface SettingsCallbacks {
  readonly audio: AudioEngine;
  readonly isLocalDebug: boolean;
  readonly initialQuality: QualityPresetId;
  readonly initialZoom: number;
  readonly onSetQuality: (preset: QualityPresetId) => void;
  readonly onSetGoreLevel: (level: GoreLevel) => void;
  readonly onZoom: (factor: number) => number;
  readonly onToggleCharacter: () => void;
  readonly onRespawn: () => void;
  readonly onReturnToTitle: () => void;
  readonly onResetLocalWorld?: (() => void) | undefined;
  readonly onPrefsChange: (prefs: SettingsPrefs) => void;
  readonly onOpenChange?: ((open: boolean) => void) | undefined;
}

export class SettingsMenu {
  private readonly backdrop: HTMLDivElement;
  private readonly modal: HTMLElement;
  private readonly navTabs: HTMLDivElement;
  private readonly bodySlot: HTMLDivElement;
  private prefs: SettingsPrefs = loadSettingsPrefs();
  private readonly muteBtn: HTMLButtonElement;
  private readonly fsBtn: HTMLButtonElement | null;
  private readonly zoomValEl: HTMLSpanElement;
  private readonly musicRow: ReturnType<typeof makeSliderRow>;
  private readonly ambientRow: ReturnType<typeof makeSliderRow>;
  private readonly sfxRow: ReturnType<typeof makeSliderRow>;
  private readonly qualityChoice: ReturnType<typeof makeChoiceRow<QualityPresetId>>;
  private readonly panels: Readonly<Record<SettingsViewId, HTMLElement>>;
  private readonly tabButtons = new Map<SettingsViewId, HTMLButtonElement>();
  private open = false;

  constructor(host: HTMLElement, private readonly cb: SettingsCallbacks) {
    ensureSettingsStyles();
    this.backdrop = makeNode("div", "ow-settings-backdrop"); this.backdrop.hidden = true;
    this.modal = makeNode("section", "ow-settings-modal");
    this.modal.setAttribute("aria-label", "Settings");

    const hooks = this.makeHooks();
    const gfx = buildGraphicsPanel(hooks);
    this.qualityChoice = gfx.qualityChoice; this.fsBtn = gfx.fsBtn; this.zoomValEl = gfx.zoomVal;
    const game = buildGameplayPanel(hooks);
    const aud = this.buildAudioSection();
    this.muteBtn = aud.muteBtn; this.musicRow = aud.musicRow; this.ambientRow = aud.ambientRow; this.sfxRow = aud.sfxRow;

    this.panels = {
      home: buildHomePausePanel(hooks),
      graphics: gfx.sec,
      gameplay: game.sec,
      audio: aud.sec,
      controls: buildControlsPanel(),
      confirmRespawn: buildConfirmRespawnPanel(hooks),
    };
    this.navTabs = this.buildTabStrip();
    this.bodySlot = makeNode("div", "ow-settings-body");
    const shell = makeNode("div", "ow-settings-shell");
    shell.append(this.navTabs, this.bodySlot);
    this.modal.append(this.buildHeader(), shell);
    this.backdrop.append(this.modal);
    this.backdrop.addEventListener("pointerdown", (e) => { if (e.target === this.backdrop) this.setOpen(false); });
    host.append(this.backdrop);
    onFullscreenChange(() => this.syncFs());
    this.syncAudioUi(cb.audio.getPrefs());
    this.syncFs();
    this.showView("home");
  }

  private makeHooks() {
    const resetBtn = this.cb.isLocalDebug
      ? makeResetWorldButton(() => { this.cb.onResetLocalWorld?.(); this.setOpen(false); })
      : null;
    return {
      prefs: () => this.prefs, goreLevel: () => loadGoreLevel(), isLocalDebug: this.cb.isLocalDebug,
      initialZoom: this.cb.initialZoom, parentHost: this.backdrop, resetBtn,
      onUpdatePrefs: (p: Partial<SettingsPrefs>) => this.updatePrefs(p),
      onSetQuality: this.cb.onSetQuality,
      onSetGoreLevel: (l: GoreLevel) => { saveGoreLevel(l); this.cb.onSetGoreLevel(l); },
      onZoom: this.cb.onZoom,
      onNavigate: (v: SettingsViewId) => this.showView(v),
      onResume: () => this.setOpen(false),
      onToggleCharacter: this.cb.onToggleCharacter,
      onReturnToTitle: this.cb.onReturnToTitle,
      onRespawn: this.cb.onRespawn,
    };
  }

  private buildHeader(): HTMLDivElement {
    const head = makeNode("div", "ow-settings-head");
    const title = makeNode("span", ""); title.textContent = "Pause & Settings";
    head.append(title, makePillBtn("Close", () => this.setOpen(false)));
    return head;
  }

  private buildTabStrip(): HTMLDivElement {
    const strip = makeNode("div", "ow-settings-tabs");
    const homeBtn = makePillBtn("Overview", () => this.showView("home"), "ow-settings-tab");
    this.tabButtons.set("home", homeBtn);
    strip.append(homeBtn);
    for (const [id, label] of [["graphics", "Graphics"], ["gameplay", "Gameplay"], ["audio", "Audio"], ["controls", "Controls"]] as const) {
      const b = makePillBtn(label, () => this.showView(id), "ow-settings-tab");
      this.tabButtons.set(id, b);
      strip.append(b);
    }
    return strip;
  }

  private showView(next: SettingsViewId): void {
    for (const [id, btn] of this.tabButtons) btn.dataset.active = String(id === next || (next === "confirmRespawn" && id === "home"));
    this.bodySlot.replaceChildren(this.panels[next]);
  }

  currentPrefs(): SettingsPrefs { return this.prefs; }
  isOpen(): boolean { return this.open; }
  toggle(): void { this.setOpen(!this.open); }

  setOpen(next: boolean): void {
    const changed = this.open !== next;
    this.open = next;
    this.backdrop.hidden = !next;
    if (next) { this.showView("home"); this.syncAudioUi(this.cb.audio.getPrefs()); }
    if (changed) this.cb.onOpenChange?.(next);
  }

  syncExternalState(quality: QualityPresetId, zoom: number, baseline?: number): void {
    this.qualityChoice.setActive(quality);
    this.zoomValEl.textContent = formatRelativeZoom(zoom, baseline);
    this.syncFs();
  }

  syncZoomPref(zoom: number): void {
    const clean = sanitizeCameraZoom(zoom);
    if (this.prefs.cameraZoom === clean) return;
    this.prefs = { ...this.prefs, cameraZoom: clean };
    saveSettingsPrefs(this.prefs);
  }

  private buildAudioSection() {
    const sec = makeSection("Audio");
    const prefs = this.cb.audio.getPrefs();
    const row = makeNode("div", "ow-settings-row");
    const lbl = makeNode("span", ""); lbl.textContent = "Sound";
    const muteBtn = makePillBtn("Mute All", () => {
      const cur = this.cb.audio.getPrefs();
      this.updateAudio({ muted: !cur.muted });
    });
    row.append(lbl, muteBtn);
    const musicRow = makeSliderRow("Music", prefs.music, (v) => this.updateAudio({ music: v }));
    const ambientRow = makeSliderRow("Ambient", prefs.ambient, (v) => this.updateAudio({ ambient: v }));
    const sfxRow = makeSliderRow("SFX", prefs.sfx, (v) => this.updateAudio({ sfx: v }));
    sec.append(row, musicRow.row, ambientRow.row, sfxRow.row);
    return { sec, muteBtn, musicRow, ambientRow, sfxRow };
  }

  private updateAudio(patch: Partial<AudioPrefs>): void {
    const next = { ...this.cb.audio.getPrefs(), ...patch };
    this.cb.audio.setPrefs(next);
    this.syncAudioUi(next);
  }

  private syncAudioUi(prefs: AudioPrefs): void {
    this.muteBtn.dataset.active = String(prefs.muted);
    this.muteBtn.textContent = prefs.muted ? "Muted" : "Mute All";
    this.musicRow.sync(prefs.music);
    this.ambientRow.sync(prefs.ambient);
    this.sfxRow.sync(prefs.sfx);
  }

  private updatePrefs(patch: Partial<SettingsPrefs>): void {
    this.prefs = { ...this.prefs, ...patch };
    saveSettingsPrefs(this.prefs);
    this.cb.onPrefsChange(this.prefs);
  }

  private syncFs(): void {
    if (!this.fsBtn) return;
    const active = isFullscreenActive();
    this.fsBtn.dataset.active = String(active);
    this.fsBtn.textContent = active ? "Exit FS" : "Enter FS";
  }
}

const RESET_WORLD_LABEL = "Reset Local World";

export function makeResetWorldButton(onConfirm: () => void): HTMLButtonElement {
  let armed = false;
  let timer: number | null = null;
  const btn = makePillBtn(RESET_WORLD_LABEL, () => {
    if (!armed) {
      armed = true; btn.textContent = "Confirm Reset?";
      timer = window.setTimeout(() => { armed = false; btn.textContent = RESET_WORLD_LABEL; }, 4000);
      return;
    }
    if (timer !== null) window.clearTimeout(timer);
    armed = false; btn.textContent = RESET_WORLD_LABEL;
    onConfirm();
  }, "ow-settings-danger ow-reset-world-btn");
  return btn;
}