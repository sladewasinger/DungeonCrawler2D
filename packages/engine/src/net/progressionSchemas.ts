/** Zod wire schemas for Crawler Progression, DCC Floor Collapse Clock, and Boss HUD. */
import { COLLAPSE_PHASES, MASTERY_KINDS } from "@dc2d/contracts";
import { z } from "zod";

export const MasteryEntrySchema = z.object({
  level: z.number().int().min(1).max(5),
  xp: z.number().int().nonnegative(),
});
export type MasteryEntrySnapshot = z.infer<typeof MasteryEntrySchema>;

export const PlayerProgressionSnapshotSchema = z.object({
  level: z.number().int().min(1).max(20),
  xp: z.number().int().nonnegative(),
  xpToNext: z.number().int().positive(),
  pendingDraftChoices: z.array(z.string().min(1).max(48)).max(3).readonly().optional(),
  chosenPerks: z.array(z.string().min(1).max(48)).readonly(),
  masteries: z.record(z.enum(MASTERY_KINDS), MasteryEntrySchema),
});
export type PlayerProgressionSnapshot = z.infer<typeof PlayerProgressionSnapshotSchema>;

export const FloorClockSnapshotSchema = z.object({
  floorNumber: z.number().int().min(1),
  remainingSec: z.number().nonnegative(),
  stormRemainingSec: z.number().nonnegative(),
  phase: z.enum(COLLAPSE_PHASES),
  hardcore: z.boolean(),
  stairwellX: z.number(),
  stairwellY: z.number(),
  stairwellUnlocked: z.boolean(),
});
export type FloorClockSnapshot = z.infer<typeof FloorClockSnapshotSchema>;

export const BossHudSnapshotSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  hp: z.number().nonnegative(),
  maxHp: z.number().positive(),
  phase: z.union([z.literal(1), z.literal(2)]),
});
export type BossHudSnapshot = z.infer<typeof BossHudSnapshotSchema>;

const SeqOpt = z.number().int().nonnegative().max(2_147_483_647).optional();

export const ClientPickPerkSchema = z.object({ t: z.literal("pickPerk"), perkId: z.string().min(1).max(48), seq: SeqOpt });
export const ClientDescendStairwellSchema = z.object({ t: z.literal("descendStairwell"), seq: SeqOpt });
export const ClientInsertKeystoneSchema = z.object({ t: z.literal("insertKeystone"), pedestalId: z.string().min(1).max(48), seq: SeqOpt });
export const PROGRESSION_CLIENT_MESSAGE_SCHEMAS = [
  ClientPickPerkSchema, ClientDescendStairwellSchema, ClientInsertKeystoneSchema,
] as const;
