/** Zod wire schemas for Havenhold City NPCs, Pocket Interiors, Mysteries, Housing, and Minigames. */
import { INTERIOR_IDS, NPC_KINDS, PROP_KIND_VALUES } from "@dc2d/contracts";
import { z } from "zod";
import { CharacterAppearanceSchema } from "../character/appearance.js";
import { TOTAL_INVENTORY_SLOTS } from "../inventory/slotModel.js";

const IdStr = z.string().min(1).max(64);

export const InteriorIdSchema = z.enum(INTERIOR_IDS);

export const CityNpcSnapshotSchema = z.object({
  id: IdStr,
  name: z.string().min(1).max(40),
  title: z.string().min(1).max(40),
  role: z.enum(NPC_KINDS),
  x: z.number(),
  y: z.number(),
  facingX: z.number(),
  facingY: z.number(),
  moving: z.boolean(),
  zoneId: z.string().min(1).max(48),
  appearance: CharacterAppearanceSchema,
  ambientLine: z.string().max(160).optional(),
  voiceId: z.string().min(1).max(48),
  affinity: z.number().int().min(0).max(100).optional(),
});

export type CityNpcSnapshot = z.infer<typeof CityNpcSnapshotSchema>;

export const PlacedFurnitureRecordSchema = z.object({
  instanceId: IdStr,
  decorId: IdStr,
  propKind: z.enum(PROP_KIND_VALUES),
  x: z.number().min(1).max(17),
  y: z.number().min(1).max(13),
});

export type PlacedFurnitureRecord = z.infer<typeof PlacedFurnitureRecordSchema>;

export const MinigameStateSnapshotSchema = z.object({
  kind: z.enum(["dice", "archery", "sparring"]),
  active: z.boolean(),
  remainingSec: z.number().nonnegative().optional(),
  hits: z.number().int().nonnegative().optional(),
  wager: z.number().int().nonnegative().optional(),
  phase: z.enum(["rolled", "resolved"]).optional(),
  playerDice: z.tuple([z.number().int(), z.number().int(), z.number().int()]).optional(),
  houseDice: z.tuple([z.number().int(), z.number().int(), z.number().int()]).optional(),
  rerolled: z.boolean().optional(),
  doubled: z.boolean().optional(),
  outcome: z.enum(["win", "loss", "tie", "jackpot"]).optional(),
  payout: z.number().int().nonnegative().optional(),
});

export type MinigameStateSnapshot = z.infer<typeof MinigameStateSnapshotSchema>;

export const MysteryProgressEntrySchema = z.object({
  stage: z.number().int().min(0).max(10),
  completed: z.boolean(),
});

export const CityProgressSnapshotSchema = z.object({
  affinities: z.record(z.string(), z.number().int().min(0).max(100)),
  mysteries: z.record(z.string(), MysteryProgressEntrySchema),
  discoveredSecrets: z.array(IdStr),
  ownsCottage: z.boolean(),
  cottageFurniture: z.array(PlacedFurnitureRecordSchema),
  activeMinigame: MinigameStateSnapshotSchema.optional(),
});

export type CityProgressSnapshot = z.infer<typeof CityProgressSnapshotSchema>;

export const ClientEnterDoorSchema = z.object({ t: z.literal("enterDoor"), interiorId: InteriorIdSchema });
export const ClientExitInteriorSchema = z.object({ t: z.literal("exitInterior") });
export const ClientDialogueActionSchema = z.object({
  t: z.literal("dialogueAction"),
  npcId: IdStr,
  action: z.string().min(1).max(32),
  payload: z.string().max(64).optional(),
});
export const ClientTavernBuySchema = z.object({
  t: z.literal("tavernBuy"),
  offerId: IdStr,
  count: z.number().int().min(1).max(16).default(1),
});
export const ClientTavernRestSchema = z.object({ t: z.literal("tavernRest") });
export const ClientGiftNpcSchema = z.object({
  t: z.literal("giftNpc"),
  npcId: IdStr,
  slotIndex: z.number().int().min(0).max(TOTAL_INVENTORY_SLOTS - 1),
});
export const ClientClaimSecretSchema = z.object({ t: z.literal("claimSecret"), secretId: IdStr });
export const ClientMinigameActionSchema = z.object({
  t: z.literal("minigameAction"),
  game: z.enum(["dice", "archery", "sparring"]),
  op: z.enum(["start", "reroll", "doubleDown", "stand", "cancel"]),
  wager: z.number().int().nonnegative().optional(),
  value: z.number().int().nonnegative().optional(),
});
export const ClientBuyCottageSchema = z.object({ t: z.literal("buyCottage") });
export const ClientPlaceCottageDecorSchema = z.object({
  t: z.literal("placeCottageDecor"),
  decorId: IdStr,
  x: z.number().min(2).max(15),
  y: z.number().min(2).max(10),
});
export const ClientRemoveCottageDecorSchema = z.object({ t: z.literal("removeCottageDecor"), instanceId: IdStr });
export const ClientNpcFocusSchema = z.object({ t: z.literal("npcFocus"), npcId: IdStr.nullable() });

export const CITY_CLIENT_MESSAGE_SCHEMAS = [
  ClientEnterDoorSchema,
  ClientExitInteriorSchema,
  ClientDialogueActionSchema,
  ClientTavernBuySchema,
  ClientTavernRestSchema,
  ClientGiftNpcSchema,
  ClientClaimSecretSchema,
  ClientMinigameActionSchema,
  ClientBuyCottageSchema,
  ClientPlaceCottageDecorSchema,
  ClientRemoveCottageDecorSchema,
  ClientNpcFocusSchema,
] as const;
