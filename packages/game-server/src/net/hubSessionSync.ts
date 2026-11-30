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
  const floorState = sim.floor.clock;
  const cityNpcs = zoneId === "overworld" && floorState.floorNumber !== 1 ? [] : sim.city.npcsForPlayer(session.playerId, session.accountId);
  const bossHud = sim.bossHudFor(session.playerId);
  return {
    zoneId,
    floorState,
    ...(bossHud ? { bossHud } : {}),
    ...(cityNpcs.length > 0 || floorState.floorNumber !== 1 ? { cityNpcs } : {}),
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
  const city = (m: ClientMessage) => sim.handleCityMessage(pid, m, adm);
  const hub = (m: ClientMessage) => sim.handleHubMessage(pid, m);
  const floor = (m: ClientMessage) => sim.handleFloorMessage(pid, m);
  return {
    interactNpc: () => msg.t === "interactNpc" && hub(msg), merchantBuy: () => msg.t === "merchantBuy" && hub(msg),
    merchantSell: () => msg.t === "merchantSell" && hub(msg), blacksmithReforge: () => msg.t === "blacksmithReforge" && hub(msg),
    blacksmithUpgrade: () => msg.t === "blacksmithUpgrade" && hub(msg), bountyAccept: () => msg.t === "bountyAccept" && hub(msg),
    bountyClaim: () => msg.t === "bountyClaim" && hub(msg), questAccept: () => msg.t === "questAccept" && hub(msg),
    questClaim: () => msg.t === "questClaim" && hub(msg), stashTransfer: () => msg.t === "stashTransfer" && hub(msg),
    stashQuickMove: () => msg.t === "stashQuickMove" && hub(msg), stashTakeAll: () => msg.t === "stashTakeAll" && hub(msg),
    enterDoor: () => msg.t === "enterDoor" && city(msg), exitInterior: () => msg.t === "exitInterior" && city(msg),
    dialogueAction: () => msg.t === "dialogueAction" && city(msg), npcFocus: () => msg.t === "npcFocus" && city(msg),
    tavernBuy: () => msg.t === "tavernBuy" && city(msg), tavernRest: () => msg.t === "tavernRest" && city(msg),
    giftNpc: () => msg.t === "giftNpc" && city(msg), claimSecret: () => msg.t === "claimSecret" && city(msg),
    minigameAction: () => msg.t === "minigameAction" && city(msg), buyCottage: () => msg.t === "buyCottage" && city(msg),
    placeCottageDecor: () => msg.t === "placeCottageDecor" && city(msg), removeCottageDecor: () => msg.t === "removeCottageDecor" && city(msg),
    pickPerk: () => msg.t === "pickPerk" && floor(msg), descendStairwell: () => msg.t === "descendStairwell" && floor(msg),
    insertKeystone: () => msg.t === "insertKeystone" && floor(msg),
  } as const;
}
