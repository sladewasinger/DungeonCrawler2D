/** Persistent Discovery Index [K] state: spotted vs kills>=1 enemy unlocks, NPCs met, POIs, and player stats. */
import type { EntityKind, PlayerSnapshot, WorldEntitySnapshot, WorldEvent } from "@dc2d/engine";

const STORAGE_KEY = "dc2d_discovery_index_v1";

export interface EntityDiscoveryRecord {
  readonly spotted: boolean;
  readonly kills: number;
}

export interface DiscoveryPlayerStats {
  readonly steps: number;
  readonly kills: number;
  readonly goldEarned: number;
  readonly dialogs: number;
  readonly secretsFound: number;
}

export interface DiscoveryIndexState {
  readonly entities: Readonly<Record<string, EntityDiscoveryRecord>>;
  readonly npcs: readonly string[];
  readonly pois: readonly string[];
  readonly stats: DiscoveryPlayerStats;
}

const DEFAULT_STATS: DiscoveryPlayerStats = { steps: 0, kills: 0, goldEarned: 0, dialogs: 0, secretsFound: 0 };

function createEmptyState(): DiscoveryIndexState {
  return { entities: {}, npcs: [], pois: [], stats: { ...DEFAULT_STATS } };
}

function sanitizeStatVal(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
}

function asStringList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
}

function parseSavedState(raw: string | null): DiscoveryIndexState {
  if (!raw || raw.length > 16384) return createEmptyState();
  try {
    const data = JSON.parse(raw) as Partial<DiscoveryIndexState>;
    const s = data.stats ?? DEFAULT_STATS;
    return {
      entities: data.entities && typeof data.entities === "object" ? data.entities : {},
      npcs: asStringList(data.npcs),
      pois: asStringList(data.pois),
      stats: {
        steps: sanitizeStatVal(s.steps), kills: sanitizeStatVal(s.kills),
        goldEarned: sanitizeStatVal(s.goldEarned), dialogs: sanitizeStatVal(s.dialogs), secretsFound: sanitizeStatVal(s.secretsFound),
      },
    };
  } catch {
    return createEmptyState();
  }
}

export function loadDiscoveryIndex(): DiscoveryIndexState {
  if (typeof window === "undefined") return createEmptyState();
  try {
    return parseSavedState(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return createEmptyState();
  }
}

function saveDiscoveryIndex(state: DiscoveryIndexState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private mode failures.
  }
}

function isSpottedTarget(e: WorldEntitySnapshot, lx: number, ly: number): boolean {
  return !e.corpse && e.hp > 0 && Math.hypot(e.x - lx, e.y - ly) <= 13;
}

export class DiscoveryIndexStore {
  private state: DiscoveryIndexState = loadDiscoveryIndex();
  private lastPos: { x: number; y: number } | null = null;
  private stepRemainder = 0;
  private lastGold: number | null = null;
  private lastTalkNpc: string | null = null;
  private dirty = false;

  snapshot(): DiscoveryIndexState { return this.state; }

  reset(): void {
    this.state = createEmptyState();
    this.lastPos = null;
    this.stepRemainder = 0;
    this.lastGold = null;
    this.lastTalkNpc = null;
    this.dirty = false;
    saveDiscoveryIndex(this.state);
  }

  recordSpotted(kind: EntityKind | string): void {
    const prev = this.state.entities[kind];
    if (prev?.spotted) return;
    this.state = {
      ...this.state,
      entities: { ...this.state.entities, [kind]: { spotted: true, kills: prev?.kills ?? 0 } },
    };
    this.dirty = true;
  }

  recordKill(kind: EntityKind | string): void {
    const prev = this.state.entities[kind] ?? { spotted: true, kills: 0 };
    this.state = {
      ...this.state,
      entities: { ...this.state.entities, [kind]: { spotted: true, kills: prev.kills + 1 } },
      stats: { ...this.state.stats, kills: this.state.stats.kills + 1 },
    };
    this.dirty = true;
  }

  recordNpcTalk(npcId: string): void {
    const npcs = this.state.npcs.includes(npcId) ? this.state.npcs : [...this.state.npcs, npcId];
    this.state = {
      ...this.state,
      npcs,
      stats: { ...this.state.stats, dialogs: this.state.stats.dialogs + 1 },
    };
    this.dirty = true;
  }

  recordPoi(poiKindOrLabel: string): void {
    if (!poiKindOrLabel || this.state.pois.includes(poiKindOrLabel)) return;
    this.state = { ...this.state, pois: [...this.state.pois, poiKindOrLabel] };
    this.dirty = true;
  }

  private trackMovement(local: PlayerSnapshot | undefined): void {
    if (!local) return;
    if (this.lastPos) {
      const dist = Math.hypot(local.x - this.lastPos.x, local.y - this.lastPos.y);
      if (dist > 0.01 && dist < 8) {
        this.stepRemainder += dist;
        const whole = Math.floor(this.stepRemainder);
        if (whole >= 1) {
          this.stepRemainder -= whole;
          this.state = { ...this.state, stats: { ...this.state.stats, steps: this.state.stats.steps + whole } };
          this.dirty = true;
        }
      }
    }
    this.lastPos = { x: local.x, y: local.y };
  }

  private trackGoldAndSecrets(gold: number, secretsCount: number): void {
    if (this.lastGold !== null && gold > this.lastGold) {
      this.state = { ...this.state, stats: { ...this.state.stats, goldEarned: this.state.stats.goldEarned + (gold - this.lastGold) } };
      this.dirty = true;
    }
    this.lastGold = gold;
    if (secretsCount > this.state.stats.secretsFound) {
      this.state = { ...this.state, stats: { ...this.state.stats, secretsFound: secretsCount } };
      this.dirty = true;
    }
  }

  private recordNearbySpotted(local: PlayerSnapshot | undefined, entities: readonly WorldEntitySnapshot[]): void {
    const lx = local?.x ?? 0; const ly = local?.y ?? 0;
    for (const e of entities) {
      if (isSpottedTarget(e, lx, ly)) this.recordSpotted(e.kind);
    }
  }

  private recordFrameEvents(events: readonly WorldEvent[]): void {
    for (const ev of events) {
      if (ev.kind === "creatureVocal" && ev.vocalKind === "death" && ev.entityKind) this.recordKill(ev.entityKind);
      if (ev.kind === "poiDiscover" && ev.label) this.recordPoi(ev.label);
    }
  }

  observeFrame(opts: {
    readonly local?: PlayerSnapshot | undefined;
    readonly entities: readonly WorldEntitySnapshot[];
    readonly events: readonly WorldEvent[];
    readonly gold: number;
    readonly secretsCount: number;
    readonly activeTalkNpcId?: string | null | undefined;
  }): void {
    this.trackMovement(opts.local);
    this.trackGoldAndSecrets(opts.gold, opts.secretsCount);
    this.recordNearbySpotted(opts.local, opts.entities);
    this.recordFrameEvents(opts.events);
    if (opts.activeTalkNpcId && opts.activeTalkNpcId !== this.lastTalkNpc) this.recordNpcTalk(opts.activeTalkNpcId);
    this.lastTalkNpc = opts.activeTalkNpcId ?? null;
    if (this.dirty) { this.dirty = false; saveDiscoveryIndex(this.state); }
  }
}
