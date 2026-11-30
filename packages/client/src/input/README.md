# Client Input & Touch Controls (`packages/client/src/input`)

Unified desktop keyboard/mouse and mobile touch input pipeline:

- `controller.ts`: `InputController` handling WASD/Arrows, hotbar keys, crouch toggle/hold, scroll zoom, mouse aim, browser shortcut guards, floating virtual thumbstick, and `blur`/`pagehide`/`visibilitychange` + window-scoped pointer release cleanup.
- `inputHelpers.ts` & `inputMode.ts`: Dynamic desktop/touch mode detection, UI click target filtering, and per-frame combat input assembly.
- `mobileCombatControls.ts`: Compact 2-row bottom-right touch cluster with a unified contextual primary action button (`TALK`, `PET`, `FORAGE`, `OPEN`, `KNOCK`, `ENTER`, `DESCEND`, `HEAL`, `ATK`) plus `JUMP`, `ROLL`, `SNEAK`, `BLOCK`, with a `700ms` post-combat interact grace window so combat taps cannot accidentally trigger stairwell descents.
- `autoAim.ts`: Toggleable mobile `100°` forward melee cone snap and `<= 5°` velocity-lead bow aim assist.
- `playerAimResolver.ts`: Per-tick aim selection across Gamepad stick, mobile auto-aim, Kid Mode cone, and desktop mouse.
- `worldInteractHooks.ts`: Context-aware `[E]` / touch world-tap / prompt-target hooks prioritizing chests, loot, NPCs, critters, doors, stations, and UI modals before forwarding unhandled interacts to the server (desktop mouse left-click never triggers world interactions).
