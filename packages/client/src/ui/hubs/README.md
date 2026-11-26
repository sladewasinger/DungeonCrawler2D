# Sanctuary Hubs UI (`packages/client/src/ui/hubs`)

HTML modals and collapsible HUD tracker for Floor 1 Sanctuary Hubs & outer Frontier Safe Rooms:

- `hubStyles.ts`: Shared modal, Gold pill, `+N` slot upgrade badge, and `390×844` mobile-responsive styles.
- `merchantModal.ts`: Supply shop (`merchantBuy`) and bag sell-back (`merchantSell`) with atomic Gold validation (`[REQ-P9-08]`, `[REQ-P9-09]`).
- `blacksmithModal.ts`: Prefix reforging (`blacksmithReforge`) and `+1..+3` gear upgrading (`blacksmithUpgrade`) (`[REQ-P9-10]`, `[REQ-P9-11]`).
- `bountyModal.ts` & `bountyTrackerHud.ts`: 3-Bounty Board UI and compact live HUD objective tracker (`[REQ-P9-12]`).
- `guideModal.ts`: Floor Guide Mentor side-quests with dialogue & reward turn-in (`[REQ-P9-13]`).
- `stashModal.ts`: `27`-slot personal Sanctuary Stash bidirectional transfer & Take All UI (`[REQ-P9-06]`).
- `tavernModal.ts`: The Rusty Flagon Saloon menu, Hearth Rest, and Tavern Dice launcher (`[REQ-P9-28]`).
- `housingModal.ts`: West Row Player Cottage Deed purchase & interior furniture decorator (`[REQ-P9-34]`).
- `cityCodexModal.ts`: Havenhold City Codex `[J]` for 5 Mysteries, 12 Secrets & 22 Citizens (`[REQ-P9-35]`).
- `hubModalController.ts`: Unified controller connecting all Sanctuary & City panels, Dialogue, Tavern Dice, and Arena HUD to `ModalRouter` and `WorldClient`.
