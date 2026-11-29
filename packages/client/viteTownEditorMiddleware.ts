/** Loopback-secured Vite dev endpoints for saving town maps, catalog, dressing, and selective Blender rebakes. */
import { execFile } from "node:child_process";
import { writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { buildHavenholdRecipes } from "../content/src/city/buildings/havenholdRecipes.js";
import type { TownLayoutSource } from "../content/src/city/layout/layoutTypes.js";
import {
  handleImportBuildingBlend, handleSaveBuildingCatalog, handleSaveTownMap, handleScanBuildingBlends,
  isLoopbackAddress, readAuthorizedBody, readBuildingCatalogFile, sendBadRequest, sendJson,
} from "./viteTownMapEndpoints.js";
import { listMusicLibrary } from "./viteMusicLibrary.js";

const execFileAsync = promisify(execFile);
const MAX_BODY_BYTES = 8 * 1024 * 1024;
const VALID_BUILDING_ID = /^[a-z0-9-]+$/;

function isValidLayoutShape(value: unknown): value is TownLayoutSource {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  const arrayKeys = ["outline", "regions", "zones", "streets", "water", "walls", "buildings"] as const;
  return typeof v.version === "number" && Boolean(v.bounds) && Boolean(v.anchors)
    && arrayKeys.every((k) => Array.isArray(v[k]));
}

function writeLayoutAndRecipes(repositoryRoot: string, layout: TownLayoutSource) {
  const layoutRel = "packages/content/src/city/layout/havenholdLayout.json";
  const recipesRel = "packages/content/src/city/buildings/havenholdRecipes.json";
  const recipes = buildHavenholdRecipes(layout);
  writeFileSync(resolve(repositoryRoot, layoutRel), `${JSON.stringify(layout, null, 2)}\n`, "utf8");
  writeFileSync(resolve(repositoryRoot, recipesRel), `${JSON.stringify(recipes, null, 2)}\n`, "utf8");
  return { buildingCount: layout.buildings.length, recipeCount: recipes.length, layoutPath: layoutRel, recipesPath: recipesRel };
}

function handleSaveLayout(req: IncomingMessage, res: ServerResponse, repositoryRoot: string): void {
  readAuthorizedBody(req, res, (raw) => {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!isValidLayoutShape(parsed)) { sendJson(res, 400, { ok: false, error: "Invalid TownLayoutSource schema" }); return; }
      sendJson(res, 200, { ok: true, ...writeLayoutAndRecipes(repositoryRoot, parsed) });
    } catch (err) {
      sendBadRequest(res, err);
    }
  });
}

interface DressingPayload {
  readonly dressing?: { readonly version?: unknown; readonly golden?: unknown; readonly outer?: unknown };
  readonly pointOverrides?: unknown;
}

function hasDressingLists(d: DressingPayload["dressing"]): boolean {
  return Boolean(d && d.version === 1 && Array.isArray(d.golden) && Array.isArray(d.outer));
}

function commitDressingSave(parsed: DressingPayload, repositoryRoot: string, res: ServerResponse): void {
  if (!hasDressingLists(parsed.dressing)) {
    sendJson(res, 400, { ok: false, error: "Invalid CuratedDressingFile schema" });
    return;
  }
  const dressing = parsed.dressing!;
  const dressingRel = "packages/content/src/city/dressing/curatedDressing.json";
  writeFileSync(resolve(repositoryRoot, dressingRel), `${JSON.stringify(dressing, null, 2)}\n`, "utf8");
  if (parsed.pointOverrides && typeof parsed.pointOverrides === "object") {
    writeFileSync(resolve(repositoryRoot, "packages/content/src/city/dressing/pointOverrides.json"), `${JSON.stringify(parsed.pointOverrides, null, 2)}\n`, "utf8");
  }
  const count = (dressing.golden as unknown[]).length + (dressing.outer as unknown[]).length;
  sendJson(res, 200, { ok: true, propCount: count, dressingPath: dressingRel });
}

function handleSaveDressing(req: IncomingMessage, res: ServerResponse, repositoryRoot: string): void {
  readAuthorizedBody(req, res, (raw) => {
    try {
      commitDressingSave(JSON.parse(raw) as DressingPayload, repositoryRoot, res);
    } catch (err) {
      sendBadRequest(res, err);
    }
  });
}

function buildBakeArgs(opts: { readonly ids: readonly string[]; readonly forceProcedural?: boolean; readonly saveBlend?: boolean; readonly repositoryRoot: string }): string[] {
  const scriptPath = resolve(opts.repositoryRoot, "tools/sprite-studio/bake/bakeCityAssets.mjs");
  const args = [scriptPath, "--buildings-only", "--only", opts.ids.join(",")];
  if (opts.forceProcedural) args.push("--force-procedural");
  if (opts.saveBlend) args.push("--save-blend");
  return args;
}

async function runBuildingBake(opts: {
  readonly ids: readonly string[];
  readonly layout: unknown;
  readonly forceProcedural?: boolean;
  readonly saveBlend?: boolean;
  readonly repositoryRoot: string;
  readonly res: ServerResponse;
}): Promise<void> {
  if (opts.layout !== undefined) {
    if (!isValidLayoutShape(opts.layout)) { sendJson(opts.res, 400, { ok: false, error: "Invalid layout payload" }); return; }
    writeLayoutAndRecipes(opts.repositoryRoot, opts.layout);
  }
  try {
    const result = await execFileAsync(process.execPath, buildBakeArgs(opts), { cwd: opts.repositoryRoot, maxBuffer: MAX_BODY_BYTES });
    const catalog = readBuildingCatalogFile(opts.repositoryRoot);
    sendJson(opts.res, 200, { ok: true, exitCode: 0, ids: opts.ids, catalog, stdout: result.stdout, stderr: result.stderr });
  } catch (err) {
    const e = err as { code?: number; stdout?: string; stderr?: string; message?: string };
    sendJson(opts.res, 500, { ok: false, exitCode: e.code ?? 1, ids: opts.ids, stdout: e.stdout ?? "", stderr: e.stderr ?? e.message ?? "Bake failed" });
  }
}

function parseBakeIds(rawIds: unknown): string[] | null {
  if (!Array.isArray(rawIds) || rawIds.length === 0) return null;
  const ids = rawIds.filter((id): id is string => typeof id === "string" && VALID_BUILDING_ID.test(id));
  return ids.length === rawIds.length ? ids : null;
}

function handleBakeBuildings(req: IncomingMessage, res: ServerResponse, repositoryRoot: string): void {
  readAuthorizedBody(req, res, (raw) => {
    try {
      const parsed = JSON.parse(raw) as { ids?: unknown; layout?: unknown; forceProcedural?: unknown; saveBlend?: unknown };
      const ids = parseBakeIds(parsed.ids);
      if (!ids) { sendJson(res, 400, { ok: false, error: "Expected non-empty valid building ids array" }); return; }
      void runBuildingBake({
        ids, layout: parsed.layout, forceProcedural: parsed.forceProcedural === true,
        saveBlend: parsed.saveBlend === true, repositoryRoot, res,
      });
    } catch (err) {
      sendBadRequest(res, err);
    }
  });
}

function handleListAudioTracks(req: IncomingMessage, res: ServerResponse, repositoryRoot: string): void {
  if (req.method !== "GET") { sendJson(res, 405, { ok: false, error: "Method not allowed" }); return; }
  if (!isLoopbackAddress(req.socket.remoteAddress)) { sendJson(res, 403, { ok: false, error: "Forbidden" }); return; }
  sendJson(res, 200, { ok: true, files: listMusicLibrary(repositoryRoot) });
}

export function registerTownEditorMiddleware(
  server: { middlewares: { use: (path: string, fn: (req: IncomingMessage, res: ServerResponse) => void) => void } },
  repositoryRoot: string,
): void {
  server.middlewares.use("/__dev/list-audio-tracks", (req, res) => handleListAudioTracks(req, res, repositoryRoot));
  server.middlewares.use("/__dev/save-town-layout", (req, res) => handleSaveLayout(req, res, repositoryRoot));
  server.middlewares.use("/__dev/save-town-dressing", (req, res) => handleSaveDressing(req, res, repositoryRoot));
  server.middlewares.use("/__dev/bake-buildings", (req, res) => handleBakeBuildings(req, res, repositoryRoot));
  server.middlewares.use("/__dev/save-town-map", (req, res) => handleSaveTownMap(req, res, repositoryRoot));
  server.middlewares.use("/__dev/save-building-catalog", (req, res) => handleSaveBuildingCatalog(req, res, repositoryRoot));
  server.middlewares.use("/__dev/scan-building-blends", (req, res) => handleScanBuildingBlends(req, res, repositoryRoot));
  server.middlewares.use("/__dev/import-building-blend", (req, res) => handleImportBuildingBlend(req, res, repositoryRoot));
}
