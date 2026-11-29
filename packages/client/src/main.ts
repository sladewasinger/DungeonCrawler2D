/** Client boot entry: mounts PixiJS v8 shader scene, Web Audio engine, networking, input, and HUD. */
import { getItemDef, isBowItem, isShieldItem } from "@dc2d/content";
import { ELEVATION_LIFT_TILES, type PlayerSnapshot, type WorldEntitySnapshot } from "@dc2d/engine";
import { installAdminConsole } from "./admin/adminConsole.js";
import { AudioEngine } from "./audio/audioEngine.js";
import { EntityVelocityTracker, isTouchViewport, resolveMobileBowAutoAim, resolveMobileMeleeAutoAim } from "./input/autoAim.js";
import { InputController, type CombatInputsFrame } from "./input/controller.js";
import { resolveKidConeAutoAim } from "./input/kidAndGamepadInput.js";
import { buildClientHudActions, createClientInputHooks, createOverworldModalRouter, handleWorldInteract, mountSettingsForUi, stepItemUseHoldFrame } from "./input/worldInteractHooks.js";
import { ItemUseHoldController } from "./ui/hud/itemUseHold.js";
import { GameCursorController } from "./ui/dom/gameCursor.js";
import { saveCharacterPrefs } from "./net/characterPrefs.js";
import { buildHubUiCallbacks, syncHubOverlayFrame } from "./net/hubClientBridge.js";
import { WorldClient, type WorldViewState } from "./net/worldClient.js";
import { WorldScene } from "./render/world/worldScene.js";
import { AtmosphereToolbar } from "./ui/atmosphereToolbar.js";
import { installQaDiagBridge } from "./diag/qaDiagBridge.js";
import { ChatOverlay } from "./ui/chat/chatOverlay.js";
import { DiscoveryOverlay } from "./ui/discovery/discoveryOverlay.js";
import { ReadableModal } from "./ui/discovery/readableModal.js";
import { findNearestDismantleableProp } from "./ui/discovery/poiPromptHelper.js";
import { installMobileAutoFullscreen } from "./ui/fullscreen.js";
import { HubModalController } from "./ui/hubs/hubModalController.js";
import { HudRoot } from "./ui/hud/hudRoot.js";
import { runBootPreloadFlow } from "./ui/loading/bootPreloader.js";
import { formatLocationCompassHint } from "./ui/map/mapPinRenderer.js";
import { CombatFeedbackOverlay } from "./ui/overlays/combatFeedbackOverlay.js";
import { ConnectionStatusOverlay } from "./ui/overlays/connectionOverlay.js";
import type { SettingsMenu } from "./ui/settings/settingsMenu.js";
import { isLocalDebugOrigin } from "./ui/settings/settingsPrefs.js";
import { isLocalhostOrigin, TitleScreen } from "./ui/title/titleScreen.js";

interface AppCtx {
  readonly host: HTMLElement; readonly cursor: GameCursorController;
  readonly scene: WorldScene; readonly client: WorldClient; readonly input: InputController; readonly toolbar: AtmosphereToolbar;
  readonly hud: HudRoot; readonly hubs: HubModalController; readonly chat: ChatOverlay; readonly discovery: DiscoveryOverlay; readonly readableModal: ReadableModal; readonly feedback: CombatFeedbackOverlay;
  readonly connOverlay: ConnectionStatusOverlay; readonly audio: AudioEngine; readonly settings: SettingsMenu; readonly useHold: ItemUseHoldController;
  readonly velTracker: EntityVelocityTracker; readonly titleScreen: TitleScreen;
}

function resolveMouseAim(ctx: AppCtx & { readonly nowMs: number }): { readonly x: number; readonly y: number } | undefined {
  const mouse = ctx.input.mouseAim(ctx.nowMs);
  if (!mouse) return undefined;
  const me = ctx.client.localPose();
  const target = ctx.scene.screenToWorldTile(mouse.x, mouse.y);
  const dx = target.x - me.x;
  const dy = target.y - (me.y - me.elevation * ELEVATION_LIFT_TILES - 0.52);
  const mag = Math.hypot(dx, dy);
  return mag > 0.05 ? { x: dx / mag, y: dy / mag } : undefined;
}

const hasPlayerCombatPose = (local?: PlayerSnapshot): boolean =>
  Boolean(local && ((local.swingProgress ?? 0) > 0 || (local.heavyCharge ?? 0) > 0 || (local.bowCharge ?? 0) > 0.001));
const wantsCombatAim = (combat: CombatInputsFrame, local?: PlayerSnapshot): boolean =>
  combat.attack || combat.attackHold || combat.bowDraw || combat.bowRelease || hasPlayerCombatPose(local);
function resolveTouchMeleeSnap(opts: {
  readonly combat: CombatInputsFrame; readonly move: { readonly x: number; readonly y: number };
  readonly local?: PlayerSnapshot | undefined; readonly entities: readonly WorldEntitySnapshot[];
}): { readonly x: number; readonly y: number } | undefined {
  if (!opts.local || !opts.combat.attack || isBowItem(opts.local.heldItem) || !isTouchViewport()) return undefined;
  const facing = Math.hypot(opts.move.x, opts.move.y) > 0.05 ? opts.move : { x: opts.local.facingX, y: opts.local.facingY };
  return resolveMobileMeleeAutoAim({ local: opts.local, entities: opts.entities, facing });
}
function resolveDesktopOrKidAim(opts: {
  readonly ctx: AppCtx & { readonly nowMs: number }; readonly combat: CombatInputsFrame;
  readonly move: { readonly x: number; readonly y: number }; readonly local?: PlayerSnapshot | undefined;
  readonly entities: readonly WorldEntitySnapshot[];
}): { readonly x: number; readonly y: number } | undefined {
  if (opts.ctx.input.isKidModeActive() && opts.local) {
    const facing = Math.hypot(opts.move.x, opts.move.y) > 0.05 ? opts.move : { x: opts.local.facingX, y: opts.local.facingY };
    return resolveKidConeAutoAim({ local: opts.local, entities: opts.entities, facing, isBowHeld: isBowItem(opts.local.heldItem) });
  }
  const stationary = Math.hypot(opts.move.x, opts.move.y) <= 0.05;
  return stationary || wantsCombatAim(opts.combat, opts.local) ? resolveMouseAim(opts.ctx) : undefined;
}

function resolveAimForTick(opts: {
  readonly ctx: AppCtx & { readonly nowMs: number }; readonly combat: CombatInputsFrame;
  readonly move: { readonly x: number; readonly y: number }; readonly local?: PlayerSnapshot | undefined;
  readonly entities: readonly WorldEntitySnapshot[];
}): { readonly x: number; readonly y: number } | undefined {
  const padAim = opts.ctx.input.gamepadAim();
  if (padAim) return padAim;
  const autoOn = opts.ctx.settings.currentPrefs().autoAim;
  if (opts.combat.mobileAim) {
    return autoOn && opts.local ? resolveMobileBowAutoAim({ aim: opts.combat.mobileAim, local: opts.local, entities: opts.entities, tracker: opts.ctx.velTracker }) : opts.combat.mobileAim;
  }
  if (isTouchViewport()) return autoOn ? resolveTouchMeleeSnap(opts) : undefined;
  return resolveDesktopOrKidAim(opts);
}

const mergeFrameChat = (pre: WorldViewState, view: WorldViewState) => [...(pre.chatMessages ?? []), ...(view.chatMessages ?? [])];

const isAnyUiModalOpen = (ctx: AppCtx): boolean =>
  ctx.hud.activePanel() !== "none" || ctx.hud.isMapOpen() || ctx.hubs.isOpen() || ctx.readableModal.isOpen() || ctx.settings.isOpen() || ctx.chat.isOpen();

function syncUiAndAudio(opts: { readonly ctx: AppCtx; readonly view: WorldViewState; readonly events: WorldViewState["events"]; readonly chatMessages: NonNullable<WorldViewState["chatMessages"]>; readonly dt: number; readonly dists: { readonly campfireDist: number; readonly waterDist: number } }): void {
  const { ctx, view, events, dists } = opts; const local = view.players.find((p) => p.id === view.localPlayerId);
  const lx = local?.x ?? 0; const ly = local?.y ?? 0;
  ctx.audio.handleWorldEvents(events, { x: lx, y: ly }); ctx.audio.setDialogueDucked(ctx.hubs.dialogue.isOpen());
  ctx.audio.stepFrame({ local, cache: view.cache, dt: opts.dt, dayPhase: view.dayPhase, ...dists, combat: { entities: view.entities, bossActive: Boolean(view.bossHud) } });
  stepItemUseHoldFrame({ dt: opts.dt, useHold: ctx.useHold, client: ctx.client, hud: ctx.hud, scene: ctx.scene, audio: ctx.audio, modalOpen: isAnyUiModalOpen(ctx), local });
  ctx.hud.sync({ inventory: view.inventory, name: view.localName, appearance: view.localAppearance, localPlayer: local, cache: view.cache, players: view.players, entities: view.entities, chests: view.chests, discovery: view.discovery, fog: view.fog, fogVersion: view.fogVersion, gold: view.gold, progression: view.selfProgression, floorState: view.floorState, bossHud: view.bossHud });
  syncHubOverlayFrame({ hubs: ctx.hubs, view, events });
  ctx.chat.pushMessages(opts.chatMessages, performance.now()); ctx.chat.pruneExpired(performance.now());
  ctx.discovery.sync({ x: lx, y: ly, worldSeed: view.cache.worldSeed, events, localPlayerId: view.localPlayerId, nowMs: performance.now(), onChime: () => ctx.audio.playUi("discover") });
  ctx.feedback.sync({ local, events, localId: view.localPlayerId, dt: opts.dt });
  ctx.toolbar.sync({
    mode: view.mode, dayPhase: view.dayPhase, dayPaused: view.dayPaused, quality: ctx.scene.qualityPreset(), activePanel: ctx.hud.activePanel(),
    settingsOpen: ctx.settings.isOpen(), playerX: lx, playerY: ly, biomeHint: formatLocationCompassHint(view.cache, lx, ly), pingMs: view.pingMs,
    onlinePlayers: view.onlinePlayers, zoom: ctx.scene.currentZoom(), zoomBaseline: ctx.scene.zoomBaseline(), zoomLocked: ctx.scene.isZoomLocked(),
  });
  ctx.settings.syncExternalState(ctx.scene.qualityPreset(), ctx.scene.currentZoom(), ctx.scene.zoomBaseline());
  ctx.cursor.sync({ host: ctx.host, heldItem: local?.heldItem, hoverInteractable: ctx.scene.isHoveringInteractable(), modalOpen: isAnyUiModalOpen(ctx), touch: isTouchViewport() });
}
function syncPlayableBuildState(ctx: AppCtx, pre: WorldViewState): PlayerSnapshot | undefined {
  const preLocal = pre.players.find((p) => p.id === pre.localPlayerId);
  const heldId = preLocal?.heldItem ?? null;
  ctx.input.setGearState({ heldItem: heldId, offhandItem: pre.inventory.armor.offhand, hasShield: isShieldItem(pre.inventory.armor.offhand), selectedSlot: pre.inventory.selectedHotbar });
  ctx.input.setBuildContext({ hasPlaceable: Boolean(heldId && getItemDef(heldId)?.placeStructure), nearDismantle: Boolean(findNearestDismantleableProp(pre.cache, preLocal)) });
  const hostile = Boolean(preLocal && pre.entities.some((e) => !e.corpse && e.hp > 0 && Math.hypot(e.x - preLocal.x, e.y - preLocal.y) <= 3.2));
  ctx.input.setInteractPrompt(ctx.scene.activeInteractPrompt(), hostile);
  return preLocal;
}

function stepConnectedTick(ctx: AppCtx & { readonly nowMs: number; readonly dt: number }, pre: WorldViewState): void {
  ctx.velTracker.update(pre.entities, ctx.nowMs);
  const preLocal = syncPlayableBuildState(ctx, pre);
  const move = ctx.input.movement(); const combat = ctx.input.consumeCombat();
  const aim = resolveAimForTick({ ctx, combat, move, local: preLocal, entities: pre.entities });
  ctx.client.stepInput({ move, dt: ctx.dt, aim, jump: ctx.input.consumeJump(), attack: combat.attack, attackHold: combat.attackHold, bowDraw: combat.bowDraw, bowRelease: combat.bowRelease, block: combat.block, dodge: combat.dodge, dodgeDir: combat.dodgeDir, crouch: combat.crouch, throwPebble: combat.throwPebble, interact: combat.interact });
  const view = ctx.client.snapshot(); const frameEvents = [...pre.events, ...view.events];
  const dists = ctx.scene.renderFrame({
    dt: ctx.dt, timeSec: ctx.nowMs / 1000, dayPhase: view.dayPhase, cache: view.cache, players: view.players,
    localPlayerId: view.localPlayerId, projectiles: view.projectiles, entities: view.entities, chests: view.chests,
    groundLoot: view.groundLoot, webs: view.webs, events: frameEvents, cityNpcs: view.cityNpcs, cityProgress: view.cityProgress,
    cursorClient: ctx.input.mouseAim(ctx.nowMs), floorState: view.floorState,
    ghostEnabled: ctx.hud.activePanel() === "none" && !ctx.hubs.isOpen() && !ctx.settings.isOpen() && !ctx.chat.isOpen(),
  });
  syncUiAndAudio({ ctx, view, events: frameEvents, chatMessages: mergeFrameChat(pre, view), dt: ctx.dt, dists });
}

function renderTick(ctx: AppCtx & { readonly nowMs: number; readonly dt: number }): void {
  ctx.toolbar.tickFps(ctx.nowMs);
  const pre = ctx.client.snapshot();
  if (ctx.titleScreen.isOpen()) {
    ctx.connOverlay.sync({ visible: false, mode: pre.mode }); ctx.client.stepInput({ move: { x: 0, y: 0 }, dt: ctx.dt });
    const idle = ctx.client.snapshot();
    ctx.scene.renderFrame({ dt: ctx.dt, timeSec: ctx.nowMs / 1000, dayPhase: idle.dayPhase, cache: idle.cache, players: idle.players, localPlayerId: idle.localPlayerId }); return;
  }
  const connected = pre.mode === "server" || ctx.client.isOfflineOnly();
  ctx.connOverlay.sync({ visible: !connected, mode: pre.mode, attempt: pre.reconnectAttempt });
  ctx.input.setEnabled(connected);
  stepConnectedTick(ctx, pre);
}

function startRenderLoop(ctx: AppCtx): void {
  let prevMs = performance.now();
  const loop = (nowMs: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000));
    prevMs = nowMs;
    renderTick({ ...ctx, nowMs, dt });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function mountAtmosphereToolbar(opts: {
  readonly host: HTMLElement; readonly scene: WorldScene; readonly client: WorldClient;
  readonly audio: AudioEngine; readonly getModals: () => ReturnType<typeof createOverworldModalRouter> | null; readonly onZoom: (factor: number) => void;
}): AtmosphereToolbar {
  return new AtmosphereToolbar(opts.host, {
    onSetDayPhase: (p, paused) => opts.client.setDayPhase(p, paused), onSetQuality: (q) => opts.scene.setQualityPreset(q),
    onToggleInventory: () => { opts.getModals()?.toggle("inventory"); opts.audio.playUi("open"); },
    onToggleSettings: () => { opts.getModals()?.toggle("settings"); opts.audio.playUi("click"); },
    onZoom: opts.onZoom, onDebugSpawn: (kind, count) => { opts.client.debugSpawn(kind, count); opts.audio.playUi("open"); },
  });
}

function mountHubsAndOverlay(opts: {
  readonly host: HTMLElement; readonly scene: WorldScene; readonly client: WorldClient;
  readonly audio: AudioEngine; readonly onOpenCrafting: () => void; readonly onBeforeOpen: () => void;
}): HubModalController {
  const act = opts.client.hubs();
  return new HubModalController(opts.host, {
    ...buildHubUiCallbacks(act, opts.audio), onDialogueAction: (npcId, action, payload) => { act.dialogueAction(npcId, action, payload); },
    onEnterCottage: () => { act.enterDoor("interior:player-cottage"); opts.audio.playUi("open"); }, onOpenCrafting: opts.onOpenCrafting,
    onSpeakChar: (ch, npc, idx) => opts.audio.speakNpcChar(ch, npc.voice, idx), onFocusChange: (pos, npcId) => { opts.scene.setDialogueFocus(pos); act.setNpcFocus(npcId ?? null); },
    onBeforeOpen: opts.onBeforeOpen,
  });
}

function mountUiControllers(opts: {
  readonly host: HTMLElement; readonly scene: WorldScene; readonly client: WorldClient;
  readonly audio: AudioEngine; readonly onReturnToTitle: () => void;
}) {
  const { host, scene, client, audio, onReturnToTitle } = opts;
  let chatRef: ChatOverlay | null = null; let settingsRef: SettingsMenu | null = null;
  let modalsRef: ReturnType<typeof createOverworldModalRouter> | null = null;
  let inputRef: InputController | null = null; let hubsRef: HubModalController | null = null;
  const useHold = new ItemUseHoldController(host);
  const onUseHoldStart = (slot?: number): boolean => {
    const inv = client.snapshot().inventory; const idx = slot ?? inv.selectedHotbar;
    const cue = useHold.start(idx, inv.slots[idx]?.itemId); if (cue) audio.playItemUseCue(cue, false); return Boolean(cue);
  };
  const hud = new HudRoot(host, {
    ...buildClientHudActions({ client, audio, toggleTorch: () => { client.toggleTorch(); audio.playUi("click"); }, onUseHoldStart, onUseHoldEnd: () => useHold.cancel() }),
    onPanelOpened: () => { useHold.cancel(); hubsRef?.close(); chatRef?.closeInput(); settingsRef?.setOpen(false); },
  });
  const hubs = mountHubsAndOverlay({ host, scene, client, audio, onOpenCrafting: () => hud.toggleCrafting(), onBeforeOpen: () => { hud.closePanels(); chatRef?.closeInput(); settingsRef?.setOpen(false); } });
  hubsRef = hubs; const chat = new ChatOverlay(host, (text, shout) => client.sendChat(text, shout)); chatRef = chat;
  const discovery = new DiscoveryOverlay(host); const readableModal = new ReadableModal(host); const feedback = new CombatFeedbackOverlay(host);
  const connOverlay = new ConnectionStatusOverlay(host, { onReconnectNow: () => client.reconnectNow(), onReturnToTitle: () => { modalsRef?.closeAll(); onReturnToTitle(); } });
  const onInteractWorld = (lootId?: string) => { if (!handleWorldInteract({ client, scene, hud, hubs, discovery, readableModal, audio, lootId })) inputRef?.queueInteract(); };
  const toolbar = mountAtmosphereToolbar({ host, scene, client, audio, getModals: () => modalsRef, onZoom: (f) => { scene.adjustZoom(f); settingsRef?.syncZoomPref(scene.normalizedZoomPref()); audio.playUi("click"); } });
  toolbar.attachProgressionBadge(hud.progressionBadgeEl());
  const onOpenSettings = (open: boolean) => {
    if (!open) return;
    useHold.cancel(); hud.closePanels(); hubs.close(); readableModal.close();
    chat.closeInput();
  };
  const settings = mountSettingsForUi({ host, scene, client, audio, toolbar, hud, onReturnToTitle, onResetExtra: () => hubs.discoveryStore.reset(), onCrouchMode: (m) => inputRef?.setCrouchMode(m), onOpenChange: onOpenSettings });
  settingsRef = settings; modalsRef = createOverworldModalRouter({ hud, hubs, readableModal, chat, settings });
  inputRef = createClientInputHooks({ host, scene, client, hud, discovery, audio, settings, modals: modalsRef, onInteractWorld, onUseHoldStart, onUseHoldEnd: () => useHold.cancel() });
  inputRef.setCrouchMode(settings.currentPrefs().crouchMode);
  return { hud, hubs, chat, discovery, readableModal, feedback, connOverlay, input: inputRef, toolbar, settings, useHold, onInteractWorld };
}
async function mountOverworldApp(host: HTMLElement, opts: { readonly skipTitle: boolean; readonly offlineOnly: boolean }): Promise<AppCtx> {
  const scene = await WorldScene.mount(host);
  const client = new WorldClient(undefined, { autoConnect: opts.skipTitle && !opts.offlineOnly, offlineOnly: opts.offlineOnly });
  installAdminConsole(client, { silent: !isLocalDebugOrigin() });
  const audio = new AudioEngine(); const velTracker = new EntityVelocityTracker();
  const titleRef: { current: TitleScreen | null } = { current: null };
  const onReturnToTitle = () => { client.disconnect(); ui.input.setEnabled(false); titleRef.current?.reopen(client.snapshot().localName, client.snapshot().localAppearance); };
  const ui = mountUiControllers({ host, scene, client, audio, onReturnToTitle });
  const titleScreen = new TitleScreen(host, {
    initialName: client.snapshot().localName, initialAppearance: client.snapshot().localAppearance, onPreviewChange: saveCharacterPrefs,
    onResetLocalWorld: () => { client.resetLocalWorld(); ui.hubs.discoveryStore.reset(); audio.playUi("open"); },
    onEnterWorld: (req) => {
      client.setCharacter(req); audio.playUi("open");
      if (!client.isOfflineOnly()) client.connect();
      ui.input.setEnabled(true); titleScreen.dismiss();
    },
  });
  titleRef.current = titleScreen; if (opts.skipTitle) titleScreen.dismiss(); else ui.input.setEnabled(false);
  scene.setInteractHandler((lootId) => ui.onInteractWorld(lootId));
  installQaDiagBridge({ scene, audio, getPlayerPos: () => { const p = client.localPose(); return { x: p.x, y: p.y }; } });
  return { host, cursor: new GameCursorController(), scene, client, audio, velTracker, titleScreen, ...ui };
}
async function bootOverworldClient(): Promise<void> {
  const host = document.getElementById("app");
  if (!host) throw new Error("Missing #app mount node");
  installMobileAutoFullscreen(); const params = new URLSearchParams(window.location.search); let ctx: AppCtx | null = null;
  await runBootPreloadFlow({
    host, isSandbox: params.get("sandbox") === "1" && isLocalhostOrigin(),
    onSandbox: async () => { const { bootAssetSandbox } = await import("./sandbox/sandboxMode.js"); await bootAssetSandbox(host); },
    onMountWorld: async () => {
      ctx = await mountOverworldApp(host, { skipTitle: params.get("skipTitle") === "1", offlineOnly: params.get("offline") === "1" });
      return { appearance: ctx.client.snapshot().localAppearance, warmScene: (p) => ctx!.scene.warmTownAndGpu(ctx!.client.snapshot().cache, p), uploadCharacters: () => ctx!.scene.uploadCharacterTextures(), onBeforeReveal: () => renderTick({ ...ctx!, nowMs: performance.now(), dt: 0.016 }) };
    },
  });
  if (ctx) startRenderLoop(ctx);
}
void bootOverworldClient();