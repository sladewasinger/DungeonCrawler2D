# Cinematic Dialogue UI (`packages/client/src/ui/dialogue`)

Letterboxed RPG dialogue box with animated pixel-art NPC portraits, Animalese typewriter playback, Affinity meter, Gift dispatch, and service jumps:

- `dialogueStyles.ts`: Wide sans-serif dark-oak/brass RPG dialogue box styles, letterbox bars, and pinned Farewell/Continue states.
- `dialogueChoiceList.ts`: Single-screen hierarchical choice list with sub-menus (`Ask about something else`) instead of pagination, `1-9` hotkeys, and always-visible bottom Farewell.
- `dialogueTextChunks.ts`: Sentence-boundary chunker (`splitDialogueIntoChunks`) driving `▸ Continue` multi-part speeches.
- `dialoguePortrait.ts`: Static crisp `118×118` 3D rig-matched bust portrait renderer (`getCharacterPortraitUrl` + head/shoulders framing + appearance parity hash).
- `dialogueModal.ts`: Synchronizes character-by-character typewriter + `voiceSynth`, Affinity progress (`Stranger -> Honored`), non-repeating greetings, emotion-tagged NPC-tailored topics, non-weapon gift filtering (`pickGiftableSlot`), shopkeeper duty-zone gating (hiding/blocking trade actions when away from `homeZone`), walk-away auto-close (`> 4.2` tiles / zone change), and zoomed camera focus lock (`[REQ-P9-26]`, `[REQ-P14-31]`, `[REQ-P14-32]`).
