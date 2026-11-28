/** City & dungeon-floor prompt interaction handlers with sight+sound sensory feedback. */
import type { AudioEngine } from "../audio/audioEngine.js";
import type { CritterAudioSpecies } from "../audio/creatures/synthAnimalSfx.js";
import type { WorldClient } from "../net/worldClient.js";
import type { WorldScene } from "../render/world/worldScene.js";
import type { DiscoveryOverlay } from "../ui/discovery/discoveryOverlay.js";
import type { ReadableModal } from "../ui/discovery/readableModal.js";
import type { resolveWorldInteractPrompt } from "../ui/discovery/poiPromptHelper.js";
import { describeDoorKnock } from "../ui/discovery/townInteractHelpers.js";

export interface SimpleCityPromptCtx {
  readonly prompt: NonNullable<ReturnType<typeof resolveWorldInteractPrompt>>;
  readonly client: WorldClient;
  readonly scene: WorldScene;
  readonly discovery: DiscoveryOverlay;
  readonly readableModal: ReadableModal;
  readonly audio: AudioEngine;
  readonly me?: { readonly id: string; readonly x: number; readonly y: number; readonly elevation: number } | undefined;
}

const PETTABLE_SPECIES = new Set<CritterAudioSpecies>(["chicken", "pigeon", "duck", "cat"]);
const isPettableSpecies = (s: string): s is CritterAudioSpecies => PETTABLE_SPECIES.has(s as CritterAudioSpecies);

function handleEnterDoor(ctx: SimpleCityPromptCtx): void {
  const { prompt, scene, audio, client, me } = ctx;
  if (!prompt.doorId) return;
  if (me) scene.triggerDoorTransitionFx({ x: prompt.worldPos?.x ?? me.x, y: prompt.worldPos?.y ?? me.y, elevation: me.elevation });
  audio.playInteraction("doorOpen");
  client.hubs().enterDoor(prompt.doorId);
}

function handleExitInterior(ctx: SimpleCityPromptCtx): void {
  const { scene, audio, client, me } = ctx;
  if (me) scene.triggerDoorTransitionFx({ x: me.x, y: me.y, elevation: me.elevation });
  audio.playInteraction("doorOpen");
  client.hubs().exitInterior();
}

function handleClaimSecret(ctx: SimpleCityPromptCtx): void {
  const { prompt, scene, audio, client, discovery, me } = ctx;
  if (!prompt.secretId) return;
  client.hubs().claimSecret(prompt.secretId);
  audio.playInteraction("relic");
  if (me) scene.triggerRelicRevealFx({ playerId: me.id, x: me.x, y: me.y, elevation: me.elevation });
  discovery.showRelicReveal("Hidden Relic Uncovered!", "Recorded in Discovery Codex [K]");
}

function promptCoords(
  prompt: SimpleCityPromptCtx["prompt"],
  fallback: { readonly x: number; readonly y: number; readonly elevation: number },
): { readonly x: number; readonly y: number; readonly elevation: number } {
  const wp = prompt.worldPos;
  return { x: wp?.x ?? fallback.x, y: wp?.y ?? fallback.y, elevation: wp?.elevation ?? fallback.elevation };
}

function handleKnockDoor(ctx: SimpleCityPromptCtx): void {
  const { prompt, scene, audio, discovery, me } = ctx;
  if (!prompt.lockedDoor) return;
  audio.playInteraction("doorKnock");
  scene.triggerDoorKnockFx(promptCoords(prompt, { x: prompt.lockedDoor.x, y: prompt.lockedDoor.y, elevation: me?.elevation ?? 0 }));
  discovery.showNotice(prompt.lockedDoor.name, describeDoorKnock(prompt.lockedDoor));
}

function handleCritterPet(ctx: SimpleCityPromptCtx): void {
  const { prompt, scene, audio } = ctx;
  if (!prompt.critter || !isPettableSpecies(prompt.critter.species)) return;
  audio.playAnimal(prompt.critter.species);
  const coords = promptCoords(prompt, { x: prompt.critter.homeX, y: prompt.critter.homeY, elevation: 0 });
  scene.triggerCritterReaction({ species: prompt.critter.species, ...coords });
}

function handleReadablePrompt(ctx: SimpleCityPromptCtx): void {
  if (!ctx.prompt.readable) return;
  ctx.readableModal.open(ctx.prompt.readable);
  ctx.audio.playInteraction("pageTurn");
}

const CITY_PROMPT_HANDLERS: Readonly<Record<string, (ctx: SimpleCityPromptCtx) => void>> = {
  "enter-door": handleEnterDoor,
  "exit-interior": handleExitInterior,
  secret: handleClaimSecret,
  readable: handleReadablePrompt,
  "knock-door": handleKnockDoor,
  critter: handleCritterPet,
};

export function tryHandleSimpleCityPrompt(ctx: SimpleCityPromptCtx): boolean {
  const fn = CITY_PROMPT_HANDLERS[ctx.prompt.kind];
  if (!fn) return false;
  fn(ctx);
  return true;
}

export function completeConsumableUse(opts: {
  readonly completedSlot: number | null;
  readonly kind: "bandage" | "eat" | "drink" | null;
  readonly client: WorldClient;
  readonly audio: AudioEngine;
  readonly scene: WorldScene;
  readonly local?: { readonly x: number; readonly y: number; readonly elevation: number } | undefined;
}): void {
  if (opts.completedSlot === null || !opts.kind) return;
  opts.client.useItem(opts.completedSlot);
  opts.audio.playItemUseCue(opts.kind, true);
  if (opts.local) opts.scene.triggerUseCompleteFx(opts.local);
}
