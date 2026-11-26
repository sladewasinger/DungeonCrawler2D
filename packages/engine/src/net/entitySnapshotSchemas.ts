/** Zod wire schemas for projectiles, world entities, POI chests, ground loot, and spiderwebs. */
import { z } from "zod";
import { AI_STATES, ENTITY_KINDS } from "../combat/aiSensing.js";
import { SlotItemSchema } from "./inventorySchemas.js";
import { GoreSubstanceSchema } from "./worldEventSchemas.js";

export const ProjectileSnapshotSchema = z.object({
  id: z.string(),
  ownerId: z.string(),
  kind: z.enum(["arrow", "pebble", "web"]),
  x: z.number(),
  y: z.number(),
  z: z.number().optional(),
  vx: z.number(),
  vy: z.number(),
  elevation: z.number(),
  charge: z.number(),
  element: z.enum(["none", "fire", "frost", "poison"]).optional(),
});

export type ProjectileSnapshot = z.infer<typeof ProjectileSnapshotSchema>;

export const WorldEntitySnapshotSchema = z.object({
  id: z.string(),
  kind: z.enum(ENTITY_KINDS),
  substance: GoreSubstanceSchema,
  x: z.number(),
  y: z.number(),
  elevation: z.number(),
  jumpZ: z.number().optional(),
  facingX: z.number(),
  facingY: z.number(),
  hp: z.number(),
  maxHp: z.number(),
  hitTimer: z.number(),
  staggerTimer: z.number(),
  bleedTimer: z.number(),
  telegraphProgress: z.number(),
  attackProgress: z.number().optional(),
  aiState: z.enum(AI_STATES).optional(),
  suspicion: z.number().optional(),
  stunned: z.boolean().optional(),
  howling: z.boolean().optional(),
  bluffing: z.boolean().optional(),
  spottedPop: z.boolean().optional(),
  sniffing: z.boolean().optional(),
  burning: z.boolean().optional(),
  parried: z.boolean().optional(),
  corpse: z.boolean().optional(),
  inWater: z.boolean().optional(),
  inDeepWater: z.boolean().optional(),
  isElite: z.boolean().optional(),
  title: z.string().max(40).optional(),
  dangerTier: z.number().int().min(1).max(5).optional(),
});

export type WorldEntitySnapshot = z.infer<typeof WorldEntitySnapshotSchema>;

export const WorldChestSnapshotSchema = z.object({
  id: z.string(),
  poiKind: z.string().min(1),
  x: z.number(),
  y: z.number(),
  elevation: z.number(),
  opened: z.boolean(),
  sealed: z.boolean().optional(),
  braziersLit: z.number().int().nonnegative().optional(),
  braziersTotal: z.number().int().nonnegative().optional(),
  slots: z.array(SlotItemSchema.nullable()).length(27),
});

export type WorldChestSnapshot = z.infer<typeof WorldChestSnapshotSchema>;

export const GroundLootSnapshotSchema = z.object({
  id: z.string(),
  itemId: z.string(),
  count: z.number().int().min(1),
  prefixId: z.string().min(1).max(32).optional(),
  x: z.number(),
  y: z.number(),
  elevation: z.number(),
  ageSec: z.number(),
  manualPickup: z.boolean().optional(),
  angle: z.number().optional(),
  stuck: z.boolean().optional(),
});

export type GroundLootSnapshot = z.infer<typeof GroundLootSnapshotSchema>;

const WebNodeSnapshotSchema = z.object({ id: z.number().int(), x: z.number(), y: z.number(), pinned: z.boolean(), fire: z.number().optional() });
const WebStrandSnapshotSchema = z.object({ a: z.number().int(), b: z.number().int(), fire: z.number().optional() });
export const WorldWebSnapshotSchema = z.object({ nodes: z.array(WebNodeSnapshotSchema), strands: z.array(WebStrandSnapshotSchema) });
export type WorldWebSnapshot = z.infer<typeof WorldWebSnapshotSchema>;
