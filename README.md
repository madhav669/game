# Vector Drift — Neon Arena Survivors

[![License: MIT](https://img.shields.io/badge/License-MIT-00F0FF.svg)](./LICENSE)
[![Deploy to GitHub Pages](https://github.com/madhav669/vector-drift/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/madhav669/vector-drift/actions/workflows/deploy-pages.yml)
[![Phaser 3](https://img.shields.io/badge/Engine-Phaser%203.88-B537F2.svg)](https://phaser.io/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6.svg)](https://www.typescriptlang.org/)
[![Tests](https://img.shields.io/badge/Vitest-38%20Passing-00E676.svg)](#local-development)

An open-source, 60 FPS neon arena survivor built with **Phaser 3**, **TypeScript**, **Vite**, and **Capacitor (Android)** — featuring **100% procedural WebGL textures** and **synthesized Web Audio SFX** with zero external image or audio assets.

### 🎮 [Play Live in Browser → `madhav669.github.io/vector-drift`](https://madhav669.github.io/vector-drift/)

---

## Screenshots

| Title & Showcase | Live Arena Combat | Supply Cache & Upgrades |
| :---: | :---: | :---: |
| <img src="./docs/screenshots/title.png" width="240" alt="Vector Drift Title Screen" /> | <img src="./docs/screenshots/combat.png" width="240" alt="Vector Drift Arena Combat" /> | <img src="./docs/screenshots/supply.png" width="240" alt="Vector Drift Supply Cache" /> |

---

## Features

- **6 Auto-Aim Weapons & Synergies**: Pulse Cannon, Tesla Arc (chain lightning), Homing Missiles, Orbital Blades, Piercing Railgun, and Ricochet Saw Disc.
- **6 Enemy Archetypes + Bullet-Hell Bosses**: Swarmers, Chargers, Snipers (with red laser sightline telegraphs), Splitters, Tanks, and Wave 5+ Bosses firing rotating bullet rings.
- **Interactive `1800×1800` Arena**: Cover pillars, chain-detonating explosive barrels, speed boost pads, and magnetic XP/Shard pickups.
- **1-of-3 Level-Up Draft & Meta Progression**: Vector-icon draft cards with keyboard selection (`1`/`2`/`3`), rerolls, Hangar upgrades, unlockable ship skins, Daily Missions, and Supply Cache.
- **HiDPI / Retina Crisp Rendering**: Device-pixel-ratio text resolution scaling, desktop camera zoom, and anti-aliased WebGL rendering.
- **Zero-Asset Procedural Engine**: All sprites, glow particles, parallax starfields, and retro-synth SFX (`SynthAudio`) are generated at runtime.

---

## Controls & Desktop Shortcuts

### In-Run Controls
| Action | Desktop Keyboard | Mobile / Touch |
| :--- | :--- | :--- |
| **Move** | `W A S D` or `Arrow Keys` | Drag left side (Virtual Joystick) |
| **Dash (Invulnerable)** | `Space` / `Shift` | `DASH` button |
| **Nova Shockwave** | `Q` / `E` | `NOVA` button |
| **Level-Up Draft Pick** | `1` / `2` / `3` | Tap upgrade card |
| **Draft Reroll** | `R` | Tap `REROLL` |
| **Pause / Resume** | `P` / `Esc` | Top-right Pause button |
| **Toggle Mute** | `M` | Top-right Audio button |
| **Game Over Quick Actions** | `Enter` (Play Again) · `H` (Hangar) | Tap button |

### Title Screen Shortcuts
- `Enter` / `Space` — Deploy into Arena
- `H` — Open Hangar (Upgrades & Skins)
- `M` — Open Daily Missions
- `S` / `A` — Open Supply Cache
- `V` — Toggle Audio Mute
- `Esc` — Close active overlay

---

## Architecture

```text
cyber-drift/
├── src/
│   ├── main.ts                 # HiDPI Phaser 3 config & WebGL setup
│   ├── audio/SynthAudio.ts     # Web Audio API procedural synthesizer
│   ├── config/                 # Weapons, enemies, and meta-upgrade tables
│   ├── entities/               # Player, Enemy AI state machines, ArenaProps
│   ├── scenes/                 # BootScene, TitleScene, ArenaScene, HUDScene
│   ├── state/SaveStore.ts      # Persistent localStorage progression & missions
│   └── systems/                # WeaponSystem, WaveDirector, VirtualControls
└── tests/                      # 6 Vitest suites (38 unit tests)
```

---

## Local Development

```bash
git clone https://github.com/madhav669/vector-drift.git
cd vector-drift/cyber-drift
npm install
npm run dev      # Start Vite dev server
npm test         # Run Vitest unit test suite (38 tests)
npm run build    # Type-check (tsc --noEmit) + production Vite build
```

### Android Build (Capacitor)

```bash
cd cyber-drift
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

---

## Repository Notes

- `cyber-drift/` — Main **Vector Drift** game source, tests, and Capacitor Android config.
- `.github/workflows/deploy-pages.yml` — Automated test, build, and GitHub Pages deployment.
- `neon-bastion/` — Archived earlier prototype kept for reference.

---

## License

Released under the [MIT License](./LICENSE) © 2026 [Madhav Sharma](https://github.com/madhav669).
