/** Per-session Fog-of-War delta streaming, Stash/Bounty/Quest sync, and Hub message routing. */
import type { ClientMessage } from "@dc2d/engine";
import { toPublicZoneId } from "../sim/city/interiorZoneBridge.js";
import type { WorldSim } from "../sim/worldSim.js";
import type { ClientSession } from "./wsSession.js";

function resolveSessionHubState(sim: WorldSim, session: ClientSession) {
  const p = sim.getPlayer(session.playerId);
  if (!p) return {};
  const cityProgress = sim.city.progressSnapshot(p.accountId);
  const changed = p.hubRev !== session.lastHubRev || Boolean(cityProgress.activeMinigame);
  if (!changed) return {};
  session.lastHubRev = p.hubRev;
  const hubState = sim.hubs.exportAccountExtras(p.accountId);
  return {
    selfStash: hubState.stashSlots,
    selfBounties: hubState.bounties,
    selfQuests: hubState.quests,
    selfCityProgress: cityProgress,
  };
}

function resolveSessionProgressionState(sim: WorldSim, session: ClientSession) {
  const p = sim.getPlayer(session.playerId);
  if (!p || p.progressionRev === session.lastProgRev) return {};
  session.lastProgRev = p.progressionRev;
  return { selfProgression: p.progression };
}

export function buildHubSnapshotExtras(sim: WorldSim, session: ClientSession) {
  const selfFogDelta = session.hasInitialFogSent
    ? sim.drainFogDeltas(session.playerId)
    : sim.fullFogDeltas(session.playerId);
  session.hasInitialFogSent = true;
  const zoneId = toPublicZoneId(sim.zones.zoneIdForPlayer(session.playerId));
  const cityNpcs = sim.city.npcsForPlayer(session.playerId, session.accountId);
  const floorState = sim.floor.clock;
  const bossHud = sim.bossHudFor(session.playerId);
  return {
    zoneId,
    floorState,
    ...(bossHud ? { bossHud } : {}),
    ...(cityNpcs.length > 0 ? { cityNpcs } : {}),
    ...(selfFogDelta.length > 0 ? { selfFogDelta } : {}),
    ...resolveSessionHubState(sim, session),
    ...resolveSessionProgressionState(sim, session),
  };
}

export function buildHubMessageHandlers(ctx: {
  readonly msg: ClientMessage; readonly session: ClientSession; readonly sim: WorldSim;
}) {
  const { msg, session, sim } = ctx;
  const pid = session.playerId;
  const adm = session.isAdmin;
  return {
    interactNpc: () => msg.t === "interactNpc" && sim.handleHubMessage(pid, msg),
    merchantBuy: () => msg.t === "merchantBuy" && sim.handleHubMessage(pid, msg),
    merchantSell: () => msg.t === "merchantSell" && sim.handleHubMessage(pid, msg),
    blacksmithReforge: () => msg.t === "blacksmithReforge" && sim.handleHubMessage(pid, msg),
    blacksmithUpgrade: () => msg.t === "blacksmithUpgrade" && sim.handleHubMessage(pid, msg),
    bountyAccept: () => msg.t === "bountyAccept" && sim.handleHubMessage(pid, msg),
    bountyClaim: () => msg.t === "bountyClaim" && sim.handleHubMessage(pid, msg),
    questAccept: () => msg.t === "questAccept" && sim.handleHubMessage(pid, msg),
    questClaim: () => msg.t === "questClaim" && sim.handleHubMessage(pid, msg),
    stashTransfer: () => msg.t === "stashTransfer" && sim.handleHubMessage(pid, msg),
    stashQuickMove: () => msg.t === "stashQuickMove" && sim.handleHubMessage(pid, msg),
    stashTakeAll: () => msg.t === "stashTakeAll" && sim.handleHubMessage(pid, msg),
    enterDoor: () => msg.t === "enterDoor" && sim.handleCityMessage(pid, msg, adm),
    exitInterior: () => msg.t === "exitInterior" && sim.handleCityMessage(pid, msg, adm),
    dialogueAction: () => msg.t === "dialogueAction" && sim.handleCityMessage(pid, msg, adm),
    tavernBuy: () => msg.t === "tavernBuy" && sim.handleCityMessage(pid, msg, adm),
    tavernRest: () => msg.t === "tavernRest" && sim.handleCityMessage(pid, msg, adm),
    giftNpc: () => msg.t === "giftNpc" && sim.handleCityMessage(pid, msg, adm),
    claimSecret: () => msg.t === "claimSecret" && sim.handleCityMessage(pid, msg, adm),
    minigameAction: () => msg.t === "minigameAction" && sim.handleCityMessage(pid, msg, adm),
    buyCottage: () => msg.t === "buyCottage" && sim.handleCityMessage(pid, msg, adm),
    placeCottageDecor: () => msg.t === "placeCottageDecor" && sim.handleCityMessage(pid, msg, adm),
    removeCottageDecor: () => msg.t === "removeCottageDecor" && sim.handleCityMessage(pid, msg, adm),
    pickPerk: () => msg.t === "pickPerk" && sim.handleFloorMessage(pid, msg),
    descendStairwell: () => msg.t === "descendStairwell" && sim.handleFloorMessage(pid, msg),
    insertKeystone: () => msg.t === "insertKeystone" && sim.handleFloorMessage(pid, msg),
  } as const;
}
