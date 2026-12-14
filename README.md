# Vector Drift — Neon Arena Survivors

A fast-paced, 60 FPS neon twin-stick/auto-shooter arena survivor built with **Phaser 3**, **TypeScript**, **Vite**, and **Capacitor (Android)** — with **100% procedural WebGL textures** and **synthesized Web Audio SFX** (zero external image or audio files).

> **Play Live (GitHub Pages):** `https://madhav669.github.io/game/`  
> *(Enable GitHub Pages in repo **Settings → Pages → Source: GitHub Actions** after pushing.)*

---

## Highlights

- **6 Auto-Aim Weapons & Synergies**: Pulse Cannon, Tesla Arc (chain lightning), Homing Missiles, Orbital Blades, Piercing Railgun, and Ricochet Saw Disc.
- **6 Enemy Archetypes + Bullet-Hell Bosses**: Swarmers, Chargers, Snipers (with red laser sightline telegraphs), Splitters, Tanks, and Wave 5+ Bosses firing rotating bullet rings.
- **Interactive Arena (`1800×1800`)**: Cover pillars, chain-detonating explosive barrels, speed boost pads, and magnetic XP/Shard pickups.
- **1-of-3 Level-Up Draft + Meta Progression**: In-run draft modal with vector weapon/passive icons and rerolls, plus persistent Hangar upgrades, ship skins, Daily Missions, and Shop.
- **Zero-Asset Procedural Engine**: All sprites, glow particles, parallax starfields, and retro-synth SFX (`SynthAudio`) are generated at runtime.
- **Cross-Platform**: Responsive portrait/landscape layout for **Desktop** (`WASD` / `Arrows` + `Space` + `Q`) and **Mobile Touch** (floating virtual joystick + `DASH` / `NOVA` buttons), packaged for Android via Capacitor.

---

## Controls

| Action | Desktop | Mobile / Touch |
| :--- | :--- | :--- |
| **Move** | `W A S D` or `Arrow Keys` | Drag left side (Virtual Joystick) |
| **Dash (Invulnerable)** | `Space` / `Shift` | `DASH` button |
| **Nova Shockwave** | `Q` / `E` | `NOVA` button |
| **Pause** | `Esc` | Top-right Pause button |

---

## Tech Stack

- **Engine**: Phaser 3 (`Arcade Physics`, WebGL)
- **Language**: TypeScript (`strict`)
- **Build & Tooling**: Vite 6, Vitest (38 unit tests across 6 suites)
- **Mobile**: Capacitor Android
- **CI/CD**: GitHub Actions → GitHub Pages

---

## Local Development

```bash
cd cyber-drift
npm install
npm run dev      # Start Vite dev server
npm test         # Run Vitest unit test suite (38 tests)
npm run build    # Type-check (tsc --noEmit) + production Vite build
```

### Android (Capacitor)

```bash
cd cyber-drift
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

---

## Repository Layout

- `cyber-drift/` — Main **Vector Drift** source, tests, and Capacitor config.
- `.github/workflows/deploy-pages.yml` — Automated test + build + GitHub Pages deployment.
- `neon-bastion/` — Archived earlier prototype kept for reference.
