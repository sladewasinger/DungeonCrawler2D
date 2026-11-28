/** Per-session AOI-scoped incremental chunk delta sync replacing full-world broadcasts [SCALE-04]. */
import { chunkKey, worldToChunkCoord, type ChunkWorldDelta, type WorldChunkCache, type WorldDeltaPatch } from "@dc2d/engine";
import type { WorldSim } from "../sim/worldSim.js";
import type { ClientSession } from "./wsSession.js";

const DELTA_AOI_RADIUS_CHUNKS = 4;
const DELTA_EVICT_RADIUS_CHUNKS = 6;

const isChunkDeltaEmpty = (d: ChunkWorldDelta): boolean =>
  d.depleted.length === 0 && d.structures.length === 0 && (!d.litBraziers || d.litBraziers.length === 0);

function evictFarChunkRevs(sent: Map<string, number>, pcx: number, pcy: number): void {
  for (const key of sent.keys()) {
    const [cxStr, cyStr] = key.split(",");
    if (Math.max(Math.abs(Number(cxStr) - pcx), Math.abs(Number(cyStr) - pcy)) > DELTA_EVICT_RADIUS_CHUNKS) {
      sent.delete(key);
    }
  }
}

function scanChunkCell(opts: {
  readonly cx: number; readonly cy: number;
  readonly cache: WorldChunkCache; readonly sent: Map<string, number>; readonly out: ChunkWorldDelta[];
}): void {
  const key = chunkKey(opts.cx, opts.cy);
  const rev = opts.cache.chunkRevision(opts.cx, opts.cy);
  const prev = opts.sent.get(key);
  if (prev === rev) return;
  opts.sent.set(key, rev);
  const delta = opts.cache.chunkWorldDelta(opts.cx, opts.cy);
  if (prev !== undefined || !isChunkDeltaEmpty(delta)) opts.out.push(delta);
}

function collectDirtyAoiChunks(opts: {
  readonly cache: WorldChunkCache; readonly sent: Map<string, number>; readonly pcx: number; readonly pcy: number;
}): ChunkWorldDelta[] {
  const chunks: ChunkWorldDelta[] = [];
  for (let dcy = -DELTA_AOI_RADIUS_CHUNKS; dcy <= DELTA_AOI_RADIUS_CHUNKS; dcy++) {
    for (let dcx = -DELTA_AOI_RADIUS_CHUNKS; dcx <= DELTA_AOI_RADIUS_CHUNKS; dcx++) {
      scanChunkCell({ cx: opts.pcx + dcx, cy: opts.pcy + dcy, cache: opts.cache, sent: opts.sent, out: chunks });
    }
  }
  return chunks;
}

function resetDeltaTrackingIfZoneChanged(session: ClientSession, zoneId: string): boolean {
  if (session.sentDeltaZoneId === zoneId) return false;
  session.sentDeltaZoneId = zoneId;
  session.sentChunkDeltaRevs.clear();
  session.sentGlobalDeltaSig = "";
  return true;
}

function syncGlobalDeltaFlags(cache: WorldChunkCache, session: ClientSession) {
  const unlocked = cache.isStairwellUnlocked();
  const pedestals = cache.pedestalsLitCount();
  const sig = `${unlocked ? 1 : 0}:${pedestals}`;
  if (sig === session.sentGlobalDeltaSig) return null;
  session.sentGlobalDeltaSig = sig;
  return { stairwellUnlocked: unlocked, pedestalsLit: pedestals };
}

const zoneCacheFor = (sim: WorldSim, zoneId: string): WorldChunkCache => sim.zones.getZone(zoneId)?.cache ?? sim.cache;

export function buildSessionDeltaPatch(opts: {
  readonly sim: WorldSim; readonly session: ClientSession; readonly zoneId: string;
}): WorldDeltaPatch | undefined {
  const p = opts.sim.getPlayer(opts.session.playerId);
  if (!p) return undefined;
  const cache = zoneCacheFor(opts.sim, opts.zoneId);
  const reset = resetDeltaTrackingIfZoneChanged(opts.session, opts.zoneId);
  const pcx = worldToChunkCoord(Math.floor(p.x));
  const pcy = worldToChunkCoord(Math.floor(p.y));
  evictFarChunkRevs(opts.session.sentChunkDeltaRevs, pcx, pcy);
  const chunks = collectDirtyAoiChunks({ cache, sent: opts.session.sentChunkDeltaRevs, pcx, pcy });
  const globals = syncGlobalDeltaFlags(cache, opts.session);
  if (!reset && chunks.length === 0 && !globals) return undefined;
  return Object.assign({ chunks }, reset ? { reset: true as const } : {}, globals ?? {});
}
