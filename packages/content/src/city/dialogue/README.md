# Havenhold Dialogue (`packages/content/src/city/dialogue`)

Rich per-NPC dialogue builders and automated coverage verification:

- `dialogueSpecs.ts`: `buildRichDialogueForNpc()` generating `>= 6` greetings, emotion-tagged *Who are you? / Your work / Town gossip* topics, world-reactive lines, night dialogue, and 4-tier gift responses for all `30` NPCs.
- `extraDialogueTrees.ts`: Service, shop, and town-chore dialogue choices for Havenhold artisans and market vendors.
- `dialogueCoverage.test.ts`: Automated `[REQ-P14-31][REQ-P14-32]` checks ensuring zero duplicated Stranger lines and complete topic/greeting/gift coverage.
