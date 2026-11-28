/** HUD action builders, settings mount, input wiring, and world-tap / [E] interaction handlers. */
import { ModalRouter } from "../app/modalRouter.js";
import type { AudioEngine } from "../audio/audioEngine.js";
import type { WorldClient } from "../net/worldClient.js";
import { findManualLootInReach, resolveTapInteractTarget } from "../render/combat/pickups/lootViewHelpers.js";
import { setNudityCensorEnabled } from "../render/character/characterSprites.js";
import type { WorldScene } from "../render/world/worldScene.js";
import type { AtmosphereToolbar } from "../ui/atmosphereToolbar.js";
import type { ChatOverlay } from "../ui/chat/chatOverlay.js";
import type { DiscoveryOverlay } from "../ui/discovery/discoveryOverlay.js";
import type { ReadableModal } from "../ui/discovery/readableModal.js";
import { findNearestDismantleableProp, resolveWorldInteractPrompt, sealedVaultHint } from "../ui/discovery/poiPromptHelper.js";
import type { HubModalController, HubStationKind } from "../ui/hubs/hubModalController.js";
import type { HudRoot } from "../ui/hud/hudRoot.js";
import type { ItemUseHoldController } from "../ui/hud/itemUseHold.js";
import type { HudActions } from "../ui/hud/slotRenderer.js";
import { SettingsMenu } from "../ui/settings/settingsMenu.js";
import { isLocalDebugOrigin, type SettingsPrefs } from "../ui/settings/settingsPrefs.js";
import { isUsableHeldItem } from "../ui/dom/gameCursor.js";
import { completeConsumableUse, tryHandleSimpleCityPrompt } from "./cityPromptActions.js";
import { InputController } from "./controller.js";
import { isTouchInputActive } from "./inputMode.js";

export function buildClientHudActions(opts: {
  readonly client: WorldClient; readonly audio: AudioEngine; readonly toggleTorch: () => void;
  readonly onUseHoldStart?: (slot?: number) => boolean; readonly onUseHoldEnd?: () => void;
}): HudActions {
  const { client, audio, toggleTorch, onUseHoldStart, onUseHoldEnd } = opts;
  return {
    onSelectHotbar: (slot) => { client.selectHotbar(slot); audio.playUi("click"); },
    onMoveSlot: (move) => client.moveSlot(move),
    onEquipArmor: (req) => { client.equipArmor(req); audio.playUi("equip"); }, onUnequipArmor: (req) => { client.unequipArmor(req); audio.playUi("equip"); },
    onChestTransfer: (req) => { if (!req.chestId) return false; const ok = client.chestTransfer({ ...req, chestId: req.chestId }); audio.playUi("click"); return ok; },
    onChestTakeAll: (chestId) => { const ok = client.chestTakeAll(chestId); audio.playUi("equip"); return ok; },
    onCraft: (recipeId) => { client.craftRecipe(recipeId); audio.playUi("craft"); }, onDropItem: (req) => { client.dropItem(req); audio.playUi("click"); },
    onUseItem: (slot) => { client.useItem(slot); audio.playUi("equip"); },
    onUseHoldStart: (slot) => { onUseHoldStart?.(slot); }, onUseHoldEnd: () => { onUseHoldEnd?.(); },
    onSetCharacter: (req) => client.setCharacter(req),
    onToggleTorch: toggleTorch, onMapToggled: () => audio.playUi("open"), onPickPerk: (perkId) => { client.hubs().pickPerk(perkId); audio.playUi("discover"); },
  };
}

export function stepItemUseHoldFrame(opts: {
  readonly dt: number; readonly useHold: ItemUseHoldController; readonly client: WorldClient;
  readonly hud: HudRoot; readonly scene: WorldScene; readonly audio: AudioEngine; readonly modalOpen: boolean;
  readonly local?: { readonly id: string; readonly x: number; readonly y: number; readonly elevation: number } | undefined;
}): void {
  const inv = opts.client.snapshot().inventory;
  const res = opts.useHold.step(opts.dt, {
    currentSlot: inv.selectedHotbar, currentItemId: inv.slots[inv.selectedHotbar]?.itemId, modalOpen: opts.modalOpen,
  });
  opts.hud.setUseProgress(res.slot, res.progress);
  if (opts.local) opts.scene.setLocalItemUseAnim(opts.local.id, res.kind && res.completedSlot === null ? { kind: res.kind, progress: res.progress } : null);
  if (res.cueDue) opts.audio.playItemUseCue(res.cueDue, false);
  completeConsumableUse({ completedSlot: res.completedSlot, kind: res.kind, client: opts.client, audio: opts.audio, scene: opts.scene, local: opts.local });
}

function tryTapWorldInteract(opts: {
  readonly clientX: number; readonly clientY: number; readonly scene: WorldScene;
  readonly client: WorldClient; readonly hud: HudRoot; readonly discovery: DiscoveryOverlay; readonly audio: AudioEngine;
  readonly onInteractWorld: (lootId?: string) => void;
}): void {
  const world = opts.scene.screenToWorldTile(opts.clientX, opts.clientY);
  if (opts.scene.hitsActivePromptTarget(world)) { opts.onInteractWorld(); return; }
  const snap = opts.client.snapshot();
  const me = snap.players.find((p) => p.id === snap.localPlayerId);
  const hit = resolveTapInteractTarget({ chests: snap.chests, groundLoot: snap.groundLoot, world, me });
  if (!hit) return;
  if (hit.kind !== "chest") { opts.client.pickupLoot(hit.id); opts.audio.playUi("equip"); return; }
  const targetChest = snap.chests.find((c) => c.id === hit.id);
  if (targetChest?.sealed) { opts.discovery.showNotice("Vault Sealed", sealedVaultHint(targetChest)); return; }
  opts.client.openChest(hit.id); opts.hud.openChest(hit.id); opts.audio.playUi("open");
}

function handleNearestChestInteract(opts: { readonly client: WorldClient; readonly hud: HudRoot; readonly discovery: DiscoveryOverlay; readonly audio: AudioEngine }): boolean {
  const near = opts.client.nearestChest();
  if (!near) return false;
  if (!near.sealed) {
    opts.client.openChest(near.id); opts.hud.openChest(near.id); opts.audio.playUi("open");
    return true;
  }
  opts.discovery.showNotice("Vault Sealed", sealedVaultHint(near));
  return false;
}
const HUB_PROMPT_KINDS = new Set<string>(["merchant", "blacksmith", "bounty-board", "guide", "stash", "housing"]);
function tryHandleFloorPromptAction(opts: { readonly prompt: NonNullable<ReturnType<typeof resolveWorldInteractPrompt>>; readonly client: WorldClient; readonly audio: AudioEngine }): boolean {
  if (opts.prompt.kind === "seal-pedestal" && opts.prompt.prop) { opts.client.hubs().insertKeystone(opts.prompt.prop.id); opts.audio.playUi("equip"); return true; }
  if (opts.prompt.kind === "descend-stairwell") { opts.client.hubs().descendStairwell(); opts.audio.playUi("discover"); return true; }
  return false;
}

function tryHandleCityPromptAction(opts: {
  readonly prompt: NonNullable<ReturnType<typeof resolveWorldInteractPrompt>>;
  readonly client: WorldClient; readonly scene: WorldScene; readonly hubs: HubModalController; readonly discovery: DiscoveryOverlay;
  readonly readableModal: ReadableModal; readonly audio: AudioEngine; readonly snap: ReturnType<WorldClient["snapshot"]>;
  readonly me?: { readonly id: string; readonly x: number; readonly y: number; readonly elevation: number } | undefined;
}): boolean {
  const { prompt, client, hubs, audio, snap } = opts;
  if (prompt.kind === "city-npc" && prompt.cityNpc) {
    hubs.openDialogue({ npcId: prompt.cityNpc.id, pos: { x: prompt.cityNpc.x, y: prompt.cityNpc.y }, zoneId: snap.cache.zoneId, progress: snap.cityProgress, inv: snap.inventory });
    audio.playUi("open"); return true;
  }
  return tryHandleSimpleCityPrompt(opts) || tryHandleFloorPromptAction({ prompt, client, audio });
}

function tryHandleCampPrompt(opts: {
  readonly prompt: NonNullable<ReturnType<typeof resolveWorldInteractPrompt>>;
  readonly client: WorldClient; readonly hud: HudRoot; readonly audio: AudioEngine;
}): boolean {
  if (opts.prompt.kind === "workbench" || opts.prompt.kind === "campfire") {
    opts.hud.openCraftingAt(opts.prompt.prop ? { x: opts.prompt.prop.x, y: opts.prompt.prop.y } : null);
    opts.audio.playUi("open");
    return true;
  }
  if (opts.prompt.kind === "bed" && opts.prompt.prop) {
    opts.client.setRespawnBed(opts.prompt.prop.id); opts.audio.playUi("equip"); return true;
  }
  return false;
}

function handlePromptKindAction(opts: {
  readonly prompt: NonNullable<ReturnType<typeof resolveWorldInteractPrompt>>;
  readonly client: WorldClient; readonly scene: WorldScene; readonly hud: HudRoot; readonly hubs: HubModalController;
  readonly discovery: DiscoveryOverlay; readonly readableModal: ReadableModal; readonly audio: AudioEngine;
  readonly snap: ReturnType<WorldClient["snapshot"]>;
  readonly me?: { readonly id: string; readonly x: number; readonly y: number; readonly elevation: number } | undefined;
}): boolean {
  const { prompt, client, hubs, audio } = opts;
  if (tryHandleCampPrompt(opts) || tryHandleCityPromptAction(opts)) return true;
  if (!HUB_PROMPT_KINDS.has(prompt.kind)) return false;
  client.interactNpc(prompt.prop?.id ?? prompt.kind);
  hubs.openStation(prompt.kind as HubStationKind, prompt.prop ? { x: prompt.prop.x, y: prompt.prop.y } : null, opts.snap.cache.zoneId);
  audio.playUi("open");
  return true;
}

function closeOpenInteractModal(opts: { readonly hud: HudRoot; readonly hubs: HubModalController; readonly readableModal: ReadableModal }): boolean {
  if (opts.hubs.dialogue.isOpen()) { opts.hubs.dialogue.close(); return true; }
  if (opts.readableModal.isOpen()) { opts.readableModal.close(); return true; }
  if (opts.hubs.isOpen()) { opts.hubs.close(); return true; }
  if (opts.hud.activePanel() === "chest") { opts.hud.closePanels(); return true; }
  return false;
}

export function handleWorldInteract(opts: {
  readonly client: WorldClient; readonly scene: WorldScene; readonly hud: HudRoot; readonly hubs: HubModalController;
  readonly discovery: DiscoveryOverlay; readonly readableModal: ReadableModal; readonly audio: AudioEngine; readonly lootId?: string | undefined;
}): boolean {
  const { client, scene, hud, hubs, discovery, readableModal, audio, lootId } = opts;
  if (closeOpenInteractModal(opts)) return true;
  if (lootId) { client.pickupLoot(lootId); audio.playUi("equip"); return true; }
  if (handleNearestChestInteract(opts)) return true;
  const snap = client.snapshot();
  const me = snap.players.find((p) => p.id === snap.localPlayerId);
  const manual = me ? findManualLootInReach(snap.groundLoot, me) : undefined;
  if (manual) { client.pickupLoot(manual.id); audio.playUi("equip"); return true; }
  const prompt = resolveWorldInteractPrompt({
    nearestChest: undefined, nearestLoot: undefined, local: me, cache: snap.cache,
    cityNpcs: snap.cityNpcs, cityProgress: snap.cityProgress, touch: isTouchInputActive(), timeSec: performance.now() / 1000,
  });
  return prompt ? handlePromptKindAction({ prompt, client, scene, hud, hubs, discovery, readableModal, audio, snap, me }) : false;
}

function handleWorldDismantle(opts: { readonly client: WorldClient; readonly audio: AudioEngine }): void {
  const snap = opts.client.snapshot(); const me = snap.players.find((p) => p.id === snap.localPlayerId);
  const target = findNearestDismantleableProp(snap.cache, me);
  if (target) { opts.client.dismantleStructure(target.id); opts.audio.playUi("click"); }
}

function handlePlaceGhost(opts: { readonly scene: WorldScene; readonly client: WorldClient; readonly discovery: DiscoveryOverlay; readonly audio: AudioEngine }): boolean {
  const target = opts.scene.currentPlacementTarget();
  if (!target) return false;
  if (!target.valid) { opts.discovery.showNotice("Cannot Place", target.reason ?? "Blocked"); return true; }
  opts.client.placeStructure({ itemId: target.itemId, x: target.x, y: target.y, rotation: target.rotation });
  opts.audio.playUi("equip"); return true;
}

function applySettingsPrefs(opts: { readonly prefs: SettingsPrefs; readonly toolbar: AtmosphereToolbar; readonly scene: WorldScene; readonly onCrouchMode?: ((mode: "toggle" | "hold") => void) | undefined }): void {
  opts.toolbar.setFpsVisible(opts.prefs.showFps); opts.toolbar.setPingVisible(opts.prefs.showPing);
  if (opts.scene.qualityPreset() !== opts.prefs.quality) opts.scene.setQualityPreset(opts.prefs.quality);
  opts.scene.setShowHitboxes(opts.prefs.showHitboxes && isLocalDebugOrigin());
  setNudityCensorEnabled(opts.prefs.censorNudity);
  opts.onCrouchMode?.(opts.prefs.crouchMode);
}

export function createOverworldModalRouter(opts: { readonly hud: HudRoot; readonly hubs: HubModalController; readonly readableModal: ReadableModal; readonly chat: ChatOverlay; readonly settings: SettingsMenu }): ModalRouter {
  const { hud, hubs, readableModal, chat, settings } = opts;
  const router = new ModalRouter();
  router.register("inventory", { isOpen: () => hud.activePanel() === "inventory", open: () => hud.toggleInventory(), close: () => hud.closePanels() });
  router.register("crafting", { isOpen: () => hud.activePanel() === "crafting", open: () => hud.toggleCrafting(), close: () => hud.closePanels() });
  router.register("character", { isOpen: () => hud.activePanel() === "character", open: () => hud.toggleCharacter(), close: () => hud.closePanels() });
  router.register("chest", { isOpen: () => hud.activePanel() === "chest", open: () => {}, close: () => hud.closePanels() });
  router.register("readable", { isOpen: () => readableModal.isOpen(), open: () => {}, close: () => readableModal.close() });
  router.register("hub", { isOpen: () => hubs.isOpen(), open: () => {}, close: () => hubs.close() });
  router.register("codex", { isOpen: () => hubs.activeStation() === "codex", open: () => hubs.openStation("codex"), close: () => hubs.close() });
  router.register("discoveryIndex", { isOpen: () => hubs.activeStation() === "discoveryIndex", open: () => hubs.openStation("discoveryIndex"), close: () => hubs.close() });
  router.register("dialogue", { isOpen: () => hubs.dialogue.isOpen(), open: () => {}, close: () => hubs.dialogue.close() });
  router.register("minimap", { isOpen: () => hud.isMapOpen(), open: () => hud.toggleMap(), close: () => { if (hud.isMapOpen()) hud.toggleMap(); } });
  router.register("settings", { isOpen: () => settings.isOpen(), open: () => settings.setOpen(true), close: () => settings.setOpen(false) });
  router.register("chat", { isOpen: () => chat.isOpen(), open: () => chat.openInput(), close: () => chat.closeInput() });
  chat.setOpenListener((open) => {
    if (!open) return;
    hud.closePanels(); hubs.close();
    readableModal.close(); settings.setOpen(false);
  });
  return router;
}

export function mountSettingsForUi(opts: {
  readonly host: HTMLElement; readonly scene: WorldScene; readonly client: WorldClient; readonly audio: AudioEngine;
  readonly toolbar: AtmosphereToolbar; readonly hud: HudRoot; readonly onReturnToTitle: () => void;
  readonly onResetExtra?: () => void;
  readonly onCrouchMode?: (mode: "toggle" | "hold") => void; readonly onOpenChange?: (open: boolean) => void;
}): SettingsMenu {
  const { host, scene, client, audio, toolbar, hud, onReturnToTitle, onResetExtra, onCrouchMode, onOpenChange } = opts;
  const settings = new SettingsMenu(host, {
    audio, isLocalDebug: isLocalDebugOrigin(), initialQuality: scene.qualityPreset(), initialZoom: scene.currentZoom(),
    onSetQuality: (q) => scene.setQualityPreset(q), onSetGoreLevel: (lvl) => scene.setGoreLevel(lvl),
    onZoom: (f) => { scene.adjustZoom(f); return scene.normalizedZoomPref(); },
    onToggleCharacter: () => { hud.toggleCharacter(); audio.playUi("open"); }, onRespawn: () => { client.respawn(); audio.playUi("open"); },
    onReturnToTitle: () => { hud.closePanels(); onReturnToTitle(); },
    onResetLocalWorld: () => { client.resetLocalWorld(); onResetExtra?.(); hud.closePanels(); audio.playUi("open"); },
    onPrefsChange: (p) => applySettingsPrefs({ prefs: p, toolbar, scene, onCrouchMode }), onOpenChange,
  });
  const prefs = settings.currentPrefs();
  scene.setZoom(prefs.cameraZoom); applySettingsPrefs({ prefs, toolbar, scene, onCrouchMode });
  settings.syncExternalState(scene.qualityPreset(), scene.currentZoom(), scene.zoomBaseline());
  return settings;
}

export function createClientInputHooks(opts: {
  readonly host: HTMLElement; readonly scene: WorldScene; readonly client: WorldClient; readonly hud: HudRoot;
  readonly discovery: DiscoveryOverlay; readonly audio: AudioEngine; readonly settings: SettingsMenu;
  readonly modals: ModalRouter; readonly onInteractWorld: (lootId?: string) => void;
  readonly onUseHoldStart?: (slot?: number) => boolean; readonly onUseHoldEnd?: () => void;
}): InputController {
  const { host, scene, client, hud, discovery, audio, settings, modals, onInteractWorld } = opts;
  return new InputController(host, {
    onToggleTorch: () => { client.toggleTorch(); audio.playUi("click"); },
    onUseHeldItem: () => { const inv = client.snapshot().inventory; if (isUsableHeldItem(inv.slots[inv.selectedHotbar]?.itemId)) { client.useItem(inv.selectedHotbar); audio.playUi("equip"); } },
    onUseHeldStart: () => opts.onUseHoldStart?.() ?? false,
    onUseHeldEnd: () => opts.onUseHoldEnd?.(),
    onKidCtrlForage: () => tryKidCtrlForage(opts),
    onZoom: (f) => { scene.adjustZoom(f); settings.syncZoomPref(scene.normalizedZoomPref()); },
    onSelectHotbar: (slot) => { client.selectHotbar(slot); audio.playUi("click"); },
    onDropItem: () => { if (hud.dropShortcutItem()) audio.playUi("click"); },
    onToggleInventory: () => { modals.toggle("inventory"); audio.playUi("open"); }, onToggleCharacter: () => { modals.toggle("character"); audio.playUi("open"); },
    onToggleMap: () => { modals.toggle("minimap"); audio.playUi("open"); }, onToggleCodex: () => { modals.toggle("codex"); audio.playUi("open"); },
    onToggleDiscoveryIndex: () => { modals.toggle("discoveryIndex"); audio.playUi("open"); },
    onInteract: () => onInteractWorld(),
    onTryHoverInteract: () => { if (modals.isAnyOpen() || !scene.isHoveringInteractable()) return false; onInteractWorld(); return true; },
    onDismantle: () => handleWorldDismantle({ client, audio }),
    onRotateGhost: () => { scene.cyclePlacementRotation(); audio.playUi("click"); }, onPlaceGhost: () => handlePlaceGhost({ scene, client, discovery, audio }),
    onOpenChat: () => modals.open("chat"), onWorldTap: (cx, cy) => tryTapWorldInteract({ clientX: cx, clientY: cy, scene, client, hud, discovery, audio, onInteractWorld }),
    onClosePanels: () => { if (!modals.closeAll()) { modals.toggle("settings"); audio.playUi("click"); } },
  });
}

function tryKidCtrlForage(opts: { readonly client: WorldClient; readonly onInteractWorld: () => void }): boolean {
  const snap = opts.client.snapshot();
  const me = snap.players.find((p) => p.id === snap.localPlayerId);
  if (!me || snap.entities.some((e) => !e.corpse && e.hp > 0 && Math.hypot(e.x - me.x, e.y - me.y) <= 5.5)) return false;
  if (resolveWorldInteractPrompt({ nearestChest: undefined, nearestLoot: undefined, local: me, cache: snap.cache, cityNpcs: snap.cityNpcs, cityProgress: snap.cityProgress })?.kind !== "forage") return false;
  opts.onInteractWorld();
  return true;
}