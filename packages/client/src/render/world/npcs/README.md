# Hub NPCs (`packages/client/src/render/world/npcs`)

Floating world-space labels, 3D citizen rigs, and greeting indicators for Havenhold City & Sanctuary Hub NPCs (`Guide`, `Merchant`, `Blacksmith`, `Bounties`, `Stash`, and `22` scheduled citizens).

- `hubNpcOverlay.ts`: Maps Sanctuary & Safe Room hub `PropKind`s to floating labels when players approach within `7.5` tiles.
- `cityNpcRenderer.ts`: Renders active-zone `cityNpcs` using `PlayerView` animated 3D sprites, facing direction, and ambient speech bubbles.
