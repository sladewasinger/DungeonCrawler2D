/** Town Editor audio inspectors: town / wilderness / combat / boss soundtrack panel and per-building interior audio. */
import {
  DEFAULT_TOWN_AUDIO, findBuildingIdForInterior, listTownAudioTracks,
  type AudioPlaylist, type PlacedTownBuilding, type TownAudioConfig, type TownMapDocument,
} from "@dc2d/content";
import { readTargetPlaylist, writeTargetPlaylist, type TownAudioTarget } from "../../model/townAudioOps.js";
import { el, makeButton } from "../domHelpers.js";
import { renderPlaylistEditor, stopAudioPreview } from "./audioPlaylistEditor.js";

export interface TownAudioInspectorCallbacks {
  readonly onChange: (next: TownAudioConfig) => void;
}

interface AudioPanelCtx {
  readonly config: TownAudioConfig;
  readonly tracks: readonly string[];
  readonly cb: TownAudioInspectorCallbacks;
}

const SECTION_TITLE_CLASS = "te-section-title";
/** Falls back to the default playlists until the dev endpoint lists the full `assets/music/` library. */
let trackLibrary: readonly string[] = listTownAudioTracks(DEFAULT_TOWN_AUDIO);

/** Replaces the selectable track list (e.g. after scanning the repo `assets/music/` library). */
export function setAudioTrackLibrary(files: readonly string[]): void {
  if (files.length > 0) trackLibrary = [...files].sort((a, b) => a.localeCompare(b));
}

function playlistCard(ctx: AudioPanelCtx, opts: { readonly title: string; readonly hint?: string; readonly target: TownAudioTarget }): HTMLElement {
  return renderPlaylistEditor({
    title: opts.title,
    hint: opts.hint,
    playlist: readTargetPlaylist(ctx.config, opts.target),
    availableTracks: ctx.tracks,
    onChange: (next: AudioPlaylist | undefined) => ctx.cb.onChange(writeTargetPlaylist(ctx.config, opts.target, next)),
  });
}

function buildingAudioSummary(doc: TownMapDocument, config: TownAudioConfig): readonly string[] {
  return doc.buildings.flatMap((b) => {
    const scene = config.buildings?.[b.id];
    const parts = [scene?.music ? "music" : "", scene?.ambience ? "ambience" : ""].filter(Boolean);
    return parts.length > 0 ? [`${b.name}: ${parts.join(" + ")}`] : [];
  });
}

const sectionTitle = (text: string): HTMLElement => el("div", SECTION_TITLE_CLASS, text);

export function renderTownAudioInspector(opts: {
  readonly host: HTMLElement;
  readonly doc: TownMapDocument;
  readonly config: TownAudioConfig;
  readonly cb: TownAudioInspectorCallbacks;
  readonly onBack: () => void;
}): void {
  const ctx: AudioPanelCtx = { config: opts.config, tracks: trackLibrary, cb: opts.cb };
  const head = el("div", "te-panel-head", "Town Music & Sound");
  const back = makeButton({ label: "← Back", className: "te-btn te-btn-mini", onClick: () => { stopAudioPreview(); opts.onBack(); } });
  opts.host.append(
    head, back,
    el("div", "te-muted", "★ = primary track (always plays first); the rest are queued randomly with seamless crossfades. Saved with Save Map."),
    sectionTitle("Inside Town"),
    playlistCard(ctx, { title: "Town Music", target: { kind: "scene", scene: "town", channel: "music" } }),
    playlistCard(ctx, { title: "Town Ambient Sound", target: { kind: "scene", scene: "town", channel: "ambience" } }),
    sectionTitle("Outside Town (Exploration)"),
    playlistCard(ctx, { title: "Exploration Music", target: { kind: "scene", scene: "wilderness", channel: "music" } }),
    playlistCard(ctx, { title: "Exploration Ambient Sound", target: { kind: "scene", scene: "wilderness", channel: "ambience" } }),
    sectionTitle("Fights"),
    playlistCard(ctx, { title: "Combat Music", hint: "Plays while hostiles chase/attack you (silent = keep exploration music).", target: { kind: "mood", mood: "combat" } }),
    playlistCard(ctx, { title: "Boss Music", hint: "Plays while a boss health bar is up.", target: { kind: "mood", mood: "boss" } }),
    sectionTitle("Building Interiors"),
    el("div", "te-muted", "Select a building on the map to edit its interior music & sound."),
    ...buildingAudioSummary(opts.doc, opts.config).map((line) => el("div", "te-metric", line)),
  );
}

function interiorHint(placed: PlacedTownBuilding | undefined, doc: TownMapDocument): string {
  const interiorId = placed?.doors.find((d) => d.interiorId)?.interiorId;
  if (!interiorId) return "This building has no Interior ID on its doors yet — audio plays once a door links to an interior.";
  const owner = findBuildingIdForInterior(doc, interiorId);
  return owner === placed?.id ? `Plays inside ${interiorId}. Empty slots fall back to the town audio.` : `${interiorId} is claimed by ${owner}; its audio wins.`;
}

/** Appends the per-building interior music + ambience cards beneath the Building Inspector. */
export function appendBuildingAudioSection(opts: {
  readonly host: HTMLElement;
  readonly doc: TownMapDocument;
  readonly buildingId: string;
  readonly config: TownAudioConfig;
  readonly cb: TownAudioInspectorCallbacks;
}): void {
  const ctx: AudioPanelCtx = { config: opts.config, tracks: trackLibrary, cb: opts.cb };
  const placed = opts.doc.buildings.find((b) => b.id === opts.buildingId);
  opts.host.append(
    sectionTitle("Interior Music & Sound"),
    el("div", "te-muted", interiorHint(placed, opts.doc)),
    playlistCard(ctx, { title: "Interior Music", target: { kind: "building", buildingId: opts.buildingId, channel: "music" } }),
    playlistCard(ctx, { title: "Interior Ambient Sound", target: { kind: "building", buildingId: opts.buildingId, channel: "ambience" } }),
  );
}
