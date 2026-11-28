/** Static archetype stats and sensory tuning table for all wildlife and POI enemies [ARCH-05]. */
import { STYLE_CHUNK, STYLE_DRIP, type WildlifeKind } from "@dc2d/contracts";
import type { GoreStyle, GoreSubstance } from "@dc2d/engine";

export interface CreatureSensorySpec {
  readonly scentRadius: number;
  readonly scentMaxAgeSec: number;
  readonly searchDurationSec: number;
  readonly postChaseSearchSec: number;
  readonly scentPatienceCapSec: number;
}

export interface CreatureArchetypeSpec {
  readonly kind: WildlifeKind;
  readonly hp: number;
  readonly speed: number;
  readonly damage: number;
  readonly range: number;
  readonly windupSec: number;
  readonly cooldownSec: number;
  readonly visionRange: number;
  readonly hearRange: number;
  readonly substance: GoreSubstance;
  readonly goreStyle: GoreStyle;
  readonly fatalStyle: GoreStyle;
  readonly scavenger: boolean;
  readonly sentryIdle: boolean;
  readonly territorialGuard: boolean;
  readonly knockbackResist: number;
  readonly sensory: CreatureSensorySpec;
}

const GORE_BLOOD: GoreSubstance = "blood";
const GORE_BONE: GoreSubstance = "bone";
const STYLE_SPLAT: GoreStyle = "splatter";
const STYLE_EXPLODE: GoreStyle = "explode-away";

export const CREATURE_SPECS: Readonly<Record<WildlifeKind, CreatureArchetypeSpec>> = {
  wolf: {
    kind: "wolf", hp: 52, speed: 4.3, damage: 11, range: 1.35, windupSec: 0.35, cooldownSec: 1.15,
    visionRange: 9.0, hearRange: 4.0, substance: GORE_BLOOD, goreStyle: STYLE_SPLAT, fatalStyle: STYLE_SPLAT,
    scavenger: true, sentryIdle: false, territorialGuard: false, knockbackResist: 0.2,
    sensory: { scentRadius: 4.2, scentMaxAgeSec: 25, searchDurationSec: 9.0, postChaseSearchSec: 15.0, scentPatienceCapSec: 24.0 },
  },
  bear: {
    kind: "bear", hp: 115, speed: 3.1, damage: 20, range: 1.65, windupSec: 0.55, cooldownSec: 1.5,
    visionRange: 8.5, hearRange: 3.6, substance: GORE_BLOOD, goreStyle: STYLE_SPLAT, fatalStyle: STYLE_CHUNK,
    scavenger: true, sentryIdle: false, territorialGuard: false, knockbackResist: 0.65,
    sensory: { scentRadius: 4.5, scentMaxAgeSec: 24, searchDurationSec: 8.0, postChaseSearchSec: 12.0, scentPatienceCapSec: 20.0 },
  },
  spider: {
    kind: "spider", hp: 42, speed: 4.1, damage: 10, range: 1.35, windupSec: 0.28, cooldownSec: 1.1,
    visionRange: 6.2, hearRange: 2.8, substance: "ichor", goreStyle: STYLE_DRIP, fatalStyle: STYLE_SPLAT,
    scavenger: false, sentryIdle: false, territorialGuard: false, knockbackResist: 0.25,
    sensory: { scentRadius: 0, scentMaxAgeSec: 0, searchDurationSec: 6.5, postChaseSearchSec: 8.0, scentPatienceCapSec: 0 },
  },
  boar: {
    kind: "boar", hp: 72, speed: 3.5, damage: 16, range: 1.45, windupSec: 0.65, cooldownSec: 1.6,
    visionRange: 8.2, hearRange: 3.4, substance: GORE_BLOOD, goreStyle: STYLE_SPLAT, fatalStyle: STYLE_CHUNK,
    scavenger: false, sentryIdle: false, territorialGuard: false, knockbackResist: 0.45,
    sensory: { scentRadius: 3.6, scentMaxAgeSec: 22, searchDurationSec: 9.0, postChaseSearchSec: 14.0, scentPatienceCapSec: 22.0 },
  },
  slime: {
    kind: "slime", hp: 38, speed: 2.3, damage: 8, range: 1.2, windupSec: 0.35, cooldownSec: 1.35,
    visionRange: 6.5, hearRange: 2.4, substance: "slime", goreStyle: STYLE_SPLAT, fatalStyle: STYLE_EXPLODE,
    scavenger: false, sentryIdle: false, territorialGuard: false, knockbackResist: 0.1,
    sensory: { scentRadius: 0, scentMaxAgeSec: 0, searchDurationSec: 4.5, postChaseSearchSec: 5.5, scentPatienceCapSec: 0 },
  },
  goblin: {
    kind: "goblin", hp: 58, speed: 3.6, damage: 11, range: 1.5, windupSec: 0.42, cooldownSec: 1.25,
    visionRange: 8.8, hearRange: 3.6, substance: GORE_BLOOD, goreStyle: STYLE_SPLAT, fatalStyle: STYLE_SPLAT,
    scavenger: false, sentryIdle: false, territorialGuard: false, knockbackResist: 0.25,
    sensory: { scentRadius: 0, scentMaxAgeSec: 0, searchDurationSec: 8.0, postChaseSearchSec: 10.0, scentPatienceCapSec: 0 },
  },
  orc: {
    kind: "orc", hp: 105, speed: 2.9, damage: 18, range: 1.75, windupSec: 0.62, cooldownSec: 1.55,
    visionRange: 9.0, hearRange: 3.8, substance: GORE_BLOOD, goreStyle: STYLE_SPLAT, fatalStyle: STYLE_CHUNK,
    scavenger: false, sentryIdle: false, territorialGuard: true, knockbackResist: 0.55,
    sensory: { scentRadius: 0, scentMaxAgeSec: 0, searchDurationSec: 8.5, postChaseSearchSec: 10.5, scentPatienceCapSec: 0 },
  },
  skeleton: {
    kind: "skeleton", hp: 50, speed: 3.3, damage: 12, range: 1.55, windupSec: 0.45, cooldownSec: 1.3,
    visionRange: 8.8, hearRange: 3.4, substance: GORE_BONE, goreStyle: STYLE_CHUNK, fatalStyle: STYLE_CHUNK,
    scavenger: false, sentryIdle: false, territorialGuard: false, knockbackResist: 0.3,
    sensory: { scentRadius: 0, scentMaxAgeSec: 0, searchDurationSec: 6.5, postChaseSearchSec: 7.5, scentPatienceCapSec: 0 },
  },
  golem: {
    kind: "golem", hp: 145, speed: 2.2, damage: 24, range: 1.85, windupSec: 0.78, cooldownSec: 1.9,
    visionRange: 8.0, hearRange: 3.2, substance: "stone", goreStyle: STYLE_CHUNK, fatalStyle: STYLE_CHUNK,
    scavenger: false, sentryIdle: true, territorialGuard: true, knockbackResist: 0.85,
    sensory: { scentRadius: 0, scentMaxAgeSec: 0, searchDurationSec: 5.5, postChaseSearchSec: 6.5, scentPatienceCapSec: 0 },
  },
  "warden-boss": {
    kind: "warden-boss", hp: 650, speed: 2.35, damage: 28, range: 2.5, windupSec: 1.0, cooldownSec: 2.4,
    visionRange: 11.5, hearRange: 5.0, substance: "stone", goreStyle: STYLE_CHUNK, fatalStyle: STYLE_CHUNK,
    scavenger: false, sentryIdle: true, territorialGuard: true, knockbackResist: 0.92,
    sensory: { scentRadius: 0, scentMaxAgeSec: 0, searchDurationSec: 8.0, postChaseSearchSec: 10.0, scentPatienceCapSec: 0 },
  },
};
