/** Reusable Town Editor playlist card: primary track, random queue, add/remove, preview, and volume. */
import type { AudioPlaylist } from "@dc2d/content";
import { townAudioTrackUrl } from "@dc2d/content";
import {
  addPlaylistTrack, removePlaylistTrack, setPlaylistPrimary, setPlaylistVolume,
} from "../../model/townAudioOps.js";
import { el, makeButton, makeField, makeSelect } from "../domHelpers.js";

export interface PlaylistEditorOptions {
  readonly title: string;
  readonly hint?: string | undefined;
  readonly playlist: AudioPlaylist | undefined;
  readonly availableTracks: readonly string[];
  readonly onChange: (next: AudioPlaylist | undefined) => void;
}

let previewAudio: HTMLAudioElement | null = null;
let previewTrack: string | null = null;

/** Toggles a single shared editor preview player (one track audible at a time). */
function togglePreview(track: string, btn: HTMLButtonElement): void {
  previewAudio ??= new Audio();
  if (previewTrack === track && !previewAudio.paused) {
    previewAudio.pause();
    previewTrack = null;
    btn.textContent = "▶";
    return;
  }
  previewAudio.src = townAudioTrackUrl(track);
  previewTrack = track;
  void previewAudio.play().catch(() => {});
  btn.textContent = "■";
}

export function stopAudioPreview(): void {
  previewAudio?.pause();
  previewTrack = null;
}

function makePreviewButton(track: string): HTMLButtonElement {
  const btn = makeButton({ label: "▶", className: "te-btn te-btn-mini", onClick: () => togglePreview(track, btn) });
  if (previewTrack === track && previewAudio && !previewAudio.paused) btn.textContent = "■";
  btn.title = `Preview ${track}`;
  return btn;
}

function makeTrackRow(opts: { readonly track: string; readonly primary: boolean; readonly o: PlaylistEditorOptions }): HTMLElement {
  const { track, primary, o } = opts;
  const row = el("div", "te-audio-track");
  row.style.cssText = "display:flex;gap:4px;align-items:center;";
  const name = el("span", primary ? "te-metric" : "te-muted", `${primary ? "★ " : ""}${track}`);
  name.style.cssText = "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
  name.title = primary ? `${track} (always plays first)` : track;
  row.append(name, makePreviewButton(track));
  if (!primary) {
    const star = makeButton({ label: "★", className: "te-btn te-btn-mini", onClick: () => o.onChange(setPlaylistPrimary(o.playlist, track)) });
    star.title = "Make primary (plays first)";
    row.append(star);
  }
  const del = makeButton({ label: "✕", className: "te-btn te-btn-mini te-btn-danger", onClick: () => o.onChange(removePlaylistTrack(o.playlist, track)) });
  del.title = "Remove from playlist";
  row.append(del);
  return row;
}

function makeAddTrackSelect(o: PlaylistEditorOptions): HTMLSelectElement {
  const used = new Set([o.playlist?.primary, ...(o.playlist?.tracks ?? [])]);
  const options = [{ value: "", label: "+ Add track…" }, ...o.availableTracks.filter((t) => !used.has(t)).map((t) => ({ value: t, label: t }))];
  return makeSelect({ options, value: "", onChange: (v) => { if (v) o.onChange(addPlaylistTrack(o.playlist, v)); } });
}

function makeVolumeSlider(o: PlaylistEditorOptions): HTMLElement {
  const wrap = el("div", "te-audio-volume");
  wrap.style.cssText = "display:flex;gap:6px;align-items:center;";
  const input = el("input", "te-slider");
  input.type = "range"; input.min = "0"; input.max = "100"; input.step = "5";
  input.value = String(Math.round((o.playlist?.volume ?? 1) * 100));
  const readout = el("span", "te-muted", `${input.value}%`);
  input.addEventListener("input", () => { readout.textContent = `${input.value}%`; });
  input.addEventListener("change", () => o.onChange(setPlaylistVolume(o.playlist, Number(input.value) / 100)));
  wrap.append(input, readout);
  return wrap;
}

function appendTrackRows(card: HTMLElement, o: PlaylistEditorOptions): void {
  const p = o.playlist;
  const primary = p?.primary;
  const queued = p?.tracks ?? [];
  if (primary) card.append(makeTrackRow({ track: primary, primary: true, o }));
  for (const track of queued) card.append(makeTrackRow({ track, primary: false, o }));
  if (!primary && queued.length === 0) card.append(el("div", "te-muted", "(silent — add a track)"));
}

export function renderPlaylistEditor(o: PlaylistEditorOptions): HTMLElement {
  const card = el("div", "te-subcard");
  card.append(el("div", "te-section-title", o.title));
  if (o.hint) card.append(el("div", "te-muted", o.hint));
  appendTrackRows(card, o);
  card.append(makeAddTrackSelect(o));
  if (o.playlist) card.append(makeField("Volume", makeVolumeSlider(o)));
  return card;
}
