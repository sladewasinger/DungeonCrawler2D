/** Shared shopkeeper duty-zone rules for dialogue choices, server validation, and counter reach. */
import type { NpcKind } from "@dc2d/contracts";
import type { DialogueServiceAction } from "./dialogueTrees.js";
import type { CityNpcDef } from "./npcRoster.js";

const SHOP_DIALOGUE_ACTIONS = new Set<DialogueServiceAction>([
  "openMerchant",
  "openBlacksmith",
  "openTavern",
  "openArtisanCraft",
  "townService",
]);

const INTERIOR_SHOP_ROLES = new Set<NpcKind>([
  "merchant",
  "blacksmith",
  "barkeep",
  "artisan",
]);

export function isShopDialogueAction(action: DialogueServiceAction): boolean {
  return SHOP_DIALOGUE_ACTIONS.has(action);
}

export function isNpcInOwnShop(
  npc: Pick<CityNpcDef, "homeZone">,
  currentZoneId: string | undefined,
): boolean {
  return Boolean(currentZoneId && currentZoneId === npc.homeZone);
}

export function isInteriorShopOwnerInShop(
  npc: Pick<CityNpcDef, "homeZone" | "role">,
  currentZoneId: string | undefined,
): boolean {
  return Boolean(
    currentZoneId
    && npc.homeZone.startsWith("interior:")
    && currentZoneId === npc.homeZone
    && INTERIOR_SHOP_ROLES.has(npc.role),
  );
}
