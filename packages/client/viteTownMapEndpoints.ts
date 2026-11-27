/** Loopback-secured Vite dev endpoints for newbury.dcmap.json, buildingCatalog.json, and .blend scan/import. */
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { isValidTownMapDocument } from "../content/src/maps/townMapCodec.js";

const execFileAsync = promisify(execFile);
const DEFAULT_MAX_BYTES = 8 * 1024 * 1024;
const BLEND_UPLOAD_MAX_BYTES = 32 * 1024 * 1024;
const VALID_ASSET_ID = /^[a-z0-9-]+$/;
const CATALOG_REL = "packages/content/src/maps/buildingCatalog.json";
const MAP_REL = "packages/content/src/maps/newbury.dcmap.json";
const BLEND_DIR_REL = "tools/sprite-studio/buildings";
const WEBP_DIR_REL = "packages/client/public/assets/city/kit/buildings";
const BAKE_SCRIPT_REL = "tools/sprite-studio/bake/bakeCityAssets.mjs";

export function isLoopbackAddress(addr: string | undefined): boolean {
  return addr === "127.0.0.1" || addr === "::1" || addr === "::ffff:127.0.0.1";
}

export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

export function sendBadRequest(res: ServerResponse, err: unknown, fallback = "Invalid JSON"): void {
  sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : fallback });
}

function isAuthorizedPost(req: IncomingMessage): boolean {
  return isLoopbackAddress(req.socket.remoteAddress)
    && req.headers["sec-fetch-site"] === "same-origin"
    && req.headers["x-dc2d-dev-save"] === "1";
}

function readBodyWithLimit(opts: {
  readonly req: IncomingMessage;
  readonly res: ServerResponse;
  readonly onBody: (raw: string) => void;
  readonly maxBytes: number;
}): void {
  const { req, res, onBody, maxBytes } = opts;
  if (req.method !== "POST") { sendJson(res, 405, { ok: false, error: "Method not allowed" }); return; }
  if (!isAuthorizedPost(req)) { sendJson(res, 403, { ok: false, error: "Forbidden" }); return; }
  let raw = "";
  let tooLarge = false;
  req.setEncoding("utf8");
  req.on("data", (chunk: string) => {
    if (raw.length + chunk.length > maxBytes) { tooLarge = true; return; }
    raw += chunk;
  });
  req.on("end", () => {
    if (tooLarge) { sendJson(res, 413, { ok: false, error: "Payload too large" }); return; }
    onBody(raw);
  });
}

export function readAuthorizedBody(req: IncomingMessage, res: ServerResponse, onBody: (raw: string) => void): void {
  readBodyWithLimit({ req, res, onBody, maxBytes: DEFAULT_MAX_BYTES });
}

export function readBuildingCatalogFile(repositoryRoot: string): { version: number; assets: Record<string, unknown> } {
  const abs = resolve(repositoryRoot, CATALOG_REL);
  if (!existsSync(abs)) return { version: 1, assets: {} };
  return JSON.parse(readFileSync(abs, "utf8")) as { version: number; assets: Record<string, unknown> };
}

export function handleSaveTownMap(req: IncomingMessage, res: ServerResponse, repositoryRoot: string): void {
  readAuthorizedBody(req, res, (raw) => {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!isValidTownMapDocument(parsed)) {
        sendJson(res, 400, { ok: false, error: "Invalid dc2d-town-map document schema" });
        return;
      }
      writeFileSync(resolve(repositoryRoot, MAP_REL), `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
      sendJson(res, 200, {
        ok: true,
        mapPath: MAP_REL,
        buildingCount: parsed.buildings.length,
        propCount: parsed.props.length,
        decalCount: parsed.decals.length,
      });
    } catch (err) {
      sendBadRequest(res, err);
    }
  });
}

export function handleSaveBuildingCatalog(req: IncomingMessage, res: ServerResponse, repositoryRoot: string): void {
  readAuthorizedBody(req, res, (raw) => {
    try {
      const parsed = JSON.parse(raw) as { version?: unknown; assets?: unknown };
      if (parsed.version !== 1 || !parsed.assets || typeof parsed.assets !== "object") {
        sendJson(res, 400, { ok: false, error: "Invalid BuildingAssetCatalog schema" });
        return;
      }
      writeFileSync(resolve(repositoryRoot, CATALOG_REL), `${JSON.stringify(parsed, null, 2)}\n`, "utf8");
      sendJson(res, 200, { ok: true, catalogPath: CATALOG_REL, assetCount: Object.keys(parsed.assets).length });
    } catch (err) {
      sendBadRequest(res, err);
    }
  });
}

function classifyBlendFile(opts: {
  readonly id: string;
  readonly blendPath: string;
  readonly webpDir: string;
  readonly assets: Record<string, unknown>;
}): "ok" | "new" | "modified" {
  const webpPath = resolve(opts.webpDir, `${opts.id}.webp`);
  if (!opts.assets[opts.id] || !existsSync(webpPath)) return "new";
  return statSync(opts.blendPath).mtimeMs > statSync(webpPath).mtimeMs + 1000 ? "modified" : "ok";
}

export function handleScanBuildingBlends(req: IncomingMessage, res: ServerResponse, repositoryRoot: string): void {
  if (req.method !== "GET") { sendJson(res, 405, { ok: false, error: "Method not allowed" }); return; }
  if (!isLoopbackAddress(req.socket.remoteAddress)) { sendJson(res, 403, { ok: false, error: "Forbidden" }); return; }
  const blendDir = resolve(repositoryRoot, BLEND_DIR_REL);
  const webpDir = resolve(repositoryRoot, WEBP_DIR_REL);
  const catalog = readBuildingCatalogFile(repositoryRoot);
  const files = existsSync(blendDir) ? readdirSync(blendDir).filter((f) => f.endsWith(".blend")).sort() : [];
  const blends: string[] = [];
  const newBlends: string[] = [];
  const modifiedBlends: string[] = [];
  for (const file of files) {
    const id = file.slice(0, -6);
    if (!VALID_ASSET_ID.test(id)) continue;
    blends.push(id);
    const state = classifyBlendFile({ id, blendPath: resolve(blendDir, file), webpDir, assets: catalog.assets });
    if (state === "new") newBlends.push(id);
    else if (state === "modified") modifiedBlends.push(id);
  }
  sendJson(res, 200, { ok: true, catalog, blends, newBlends, modifiedBlends });
}

async function runSingleAssetBakeAndRespond(opts: {
  readonly assetId: string;
  readonly repositoryRoot: string;
  readonly res: ServerResponse;
}): Promise<void> {
  const args = [resolve(opts.repositoryRoot, BAKE_SCRIPT_REL), "--buildings-only", "--only", opts.assetId];
  try {
    const result = await execFileAsync(process.execPath, args, { cwd: opts.repositoryRoot, maxBuffer: BLEND_UPLOAD_MAX_BYTES });
    const catalog = readBuildingCatalogFile(opts.repositoryRoot);
    sendJson(opts.res, 200, {
      ok: true,
      assetId: opts.assetId,
      asset: catalog.assets[opts.assetId],
      catalog,
      stdout: result.stdout,
      stderr: result.stderr,
    });
  } catch (err) {
    const e = err as { stderr?: string; message?: string };
    sendJson(opts.res, 500, { ok: false, assetId: opts.assetId, stderr: e.stderr ?? e.message ?? "Blend bake failed" });
  }
}

export function handleImportBuildingBlend(req: IncomingMessage, res: ServerResponse, repositoryRoot: string): void {
  readBodyWithLimit({
    req,
    res,
    maxBytes: BLEND_UPLOAD_MAX_BYTES,
    onBody: (raw) => {
      try {
        const parsed = JSON.parse(raw) as { assetId?: unknown; blendBase64?: unknown };
        if (typeof parsed.assetId !== "string" || !VALID_ASSET_ID.test(parsed.assetId) || typeof parsed.blendBase64 !== "string") {
          sendJson(res, 400, { ok: false, error: "Expected valid lowercase slug assetId and blendBase64" });
          return;
        }
        const bytes = Buffer.from(parsed.blendBase64, "base64");
        if (bytes.byteLength < 16 || bytes.byteLength > 24 * 1024 * 1024) {
          sendJson(res, 400, { ok: false, error: "Invalid .blend binary size (must be 16 B .. 24 MB)" });
          return;
        }
        const blendDir = resolve(repositoryRoot, BLEND_DIR_REL);
        mkdirSync(blendDir, { recursive: true });
        writeFileSync(resolve(blendDir, `${parsed.assetId}.blend`), bytes);
        void runSingleAssetBakeAndRespond({ assetId: parsed.assetId, repositoryRoot, res });
      } catch (err) {
        sendBadRequest(res, err);
      }
    },
  });
}
