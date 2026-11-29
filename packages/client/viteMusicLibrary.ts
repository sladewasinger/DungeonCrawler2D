/** Repo music library (`assets/music/`): served whole in dev, but only map-referenced tracks ship in production builds. */
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { basename, extname, resolve } from "node:path";
import { listTownAudioTracks, resolveTownAudioConfig } from "../content/src/maps/townAudio.js";
import type { TownMapDocument } from "../content/src/maps/townMapTypes.js";

export const MUSIC_LIBRARY_REL = "assets/music";
const MAP_REL = "packages/content/src/maps/newbury.dcmap.json";
const AUDIO_FILE = /\.(?:mp3|ogg|wav|m4a|flac)$/i;
const MIME: Readonly<Record<string, string>> = {
  ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".flac": "audio/flac",
};

/** Every audio file in the repo library (used and unused). */
export function listMusicLibrary(repositoryRoot: string): readonly string[] {
  const dir = resolve(repositoryRoot, MUSIC_LIBRARY_REL);
  return existsSync(dir) ? readdirSync(dir).filter((f) => AUDIO_FILE.test(f)).sort() : [];
}

/** Tracks the saved town map (or the shipped defaults) actually plays. */
export function listShippedMusic(repositoryRoot: string): readonly string[] {
  const doc = JSON.parse(readFileSync(resolve(repositoryRoot, MAP_REL), "utf8")) as TownMapDocument;
  return listTownAudioTracks(resolveTownAudioConfig(doc));
}

function parseRange(header: string | undefined, size: number): { readonly start: number; readonly end: number } | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!m) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
  return start <= end ? { start, end } : null;
}

/** Streams a library file with HTTP Range support (needed for `<audio>` seeking/duration). */
function serveMusicFile(req: IncomingMessage, res: ServerResponse, repositoryRoot: string): void {
  const file = basename(decodeURIComponent((req.url ?? "").split("?")[0] ?? ""));
  const abs = resolve(repositoryRoot, MUSIC_LIBRARY_REL, file);
  if (!AUDIO_FILE.test(file) || !existsSync(abs)) { res.statusCode = 404; res.end(); return; }
  const size = statSync(abs).size;
  const range = parseRange(req.headers.range, size);
  res.setHeader("Content-Type", MIME[extname(file).toLowerCase()] ?? "application/octet-stream");
  res.setHeader("Accept-Ranges", "bytes");
  if (!range) { res.setHeader("Content-Length", size); createReadStream(abs).pipe(res); return; }
  res.statusCode = 206;
  res.setHeader("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
  res.setHeader("Content-Length", range.end - range.start + 1);
  createReadStream(abs, range).pipe(res);
}

interface EmitContext {
  emitFile(file: { readonly type: "asset"; readonly fileName: string; readonly source: Uint8Array }): string;
  error(message: string): never;
}

export function musicLibraryPlugin(repositoryRoot: string) {
  return {
    name: "town-music-library",
    configureServer(server: { middlewares: { use: (path: string, fn: (req: IncomingMessage, res: ServerResponse) => void) => void } }) {
      server.middlewares.use("/assets/music", (req, res) => serveMusicFile(req, res, repositoryRoot));
    },
    generateBundle(this: EmitContext) {
      for (const file of listShippedMusic(repositoryRoot)) {
        const abs = resolve(repositoryRoot, MUSIC_LIBRARY_REL, file);
        if (!existsSync(abs)) this.error(`Town audio references missing track ${MUSIC_LIBRARY_REL}/${file}`);
        this.emitFile({ type: "asset", fileName: `assets/music/${file}`, source: readFileSync(abs) });
      }
    },
  };
}
