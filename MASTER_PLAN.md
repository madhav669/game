# CYBER DRIFT: NEON SURVIVORS — Master Game & Engineering Plan

> **Methodology**: Orchestrated using **gstack** (`/office-hours` → `/plan-ceo-review` → `/plan-eng-review` → `/review` → `/qa` → incremental ship) and **awesome-gamedev-agent-skills** (`phaser-core`, `phaser-arcade-physics`, `game-feel`, `camera-systems`, `audio-design`, `input-systems`, `level-design`, `roguelike`).

---

## 1. `/office-hours` & `/plan-ceo-review`: Why Scrap the Old Game?

The previous prototype failed because a stationary turret in an empty grid has **zero spatial tension, zero dodging, zero physics, and zero arcade feel**. Even 1980s classics (*Robotron 2084*, *Asteroids*, *Galaga*) were thrilling because the player **moved, dodged, positioned, and felt every impact**.

### The New Game: **CYBER DRIFT: NEON SURVIVORS**
A **60 FPS Twin-Stick / Auto-Fire Arena Roguelite Shooter** inspired by *Geometry Wars*, *Brotato*, and *Survivor.io*, built in **Phaser 3 + TypeScript + Vite** and packaged for **Android / Google Play Store**.

#### Why It's Actually Fun in the First 10 Seconds:
1. **Fluid Movement & Dash (I-Frames)**: Control a sleek cyber-interceptor with a responsive **Virtual Floating Thumbstick** (anywhere on left half of screen) + **DASH** button (right side, 150ms invulnerability burst with neon afterimages & shockwave).
2. **Real Scrolling Arena (`1800×1800`)**: Not an empty black box — parallax cyber-grid, **destructible energy pillars**, **explosive plasma barrels** (shoot to detonate nearby swarms!), **speed boost pads**, and **shrinking danger zones** during boss fights.
3. **Bullet-Hell & Enemy Choreography**:
   - *Swarmers* that flank and surround you
   - *Snipers* that project a red laser sightline for 1.2s before firing (dodgeable!)
   - *Chargers* that telegraph a dash lane
   - *Orbiting Shield Bearers* & *Splitters*
   - *Sector Bosses* with rotating bullet-hell spirals and weak-point phases
4. **Weapons & Synergies**: Auto-fires equipped weapons while you weave and dash:
   - *Pulse Twin-Blasters*, *Ricochet Sawblades*, *Homing Micro-Missiles*, *Chain Tesla Coil*, *Orbital Drones*, *Railgun Piercer*.
5. **Procedural Web Audio Synth + Hit-Stop**: Real-time synthesized laser pews, bass explosions, pitched combo chimes, dash whooshes, boss sirens, hit-stop micro-freezes, and camera kick — zero external audio file bloat.

---

## 2. `/plan-eng-review`: Technical Architecture

### Stack
- **Game Engine**: **Phaser 3** (`phaser` + TypeScript + Vite) using **WebGL** + **Arcade Physics** (spatial quadtree collision, velocity/drag, world bounds, camera follow/shake, particle emitters).
- **Android / Play Store Shell**: **Capacitor Android** (`@capacitor/core`, `@capacitor/android`) wrapping the compiled `dist/` bundle for native 60 FPS WebGL performance on Android (`e5d70439`), with native plugins for **AdMob + UMP** (`@capacitor-community/admob`) and **Play Billing** (ready for `.aab` release).
- **Testing & QA**:
  - **Unit Tests (`vitest`)**: Wave director, weapon scaling, economy formulas, save persistence.
  - **Browser `/qa` (Playwright / Headless Chrome)**: Boot game, verify 60 FPS canvas, simulate keyboard/pointer movement, dash, wave clear, level-up draft, and shop.
  - **Physical Android Device (`adb` on `e5d70439`)**: Install & verify touch thumbstick, dash, audio, and layout after milestones.

### Directory Structure (Clean Slate)
```
game/
├── MASTER_PLAN.md
├── PRIVACY_POLICY.md
├── PLAY_STORE_RELEASE_GUIDE.md
└── cyber-drift/                  # New Phaser 3 + TypeScript + Capacitor project
    ├── package.json
    ├── vite.config.ts
    ├── capacitor.config.ts
    ├── index.html
    ├── src/
    │   ├── main.ts               # Phaser Game config (Scale.RESIZE, WebGL, Arcade)
    │   ├── audio/
    │   │   └── SynthAudio.ts     # Web Audio API procedural SFX & synth bass
    │   ├── config/
    │   │   ├── weapons.ts        # 6 weapons + 6 evolutions
    │   │   ├── enemies.ts        # 6 enemy archetypes + 3 bosses
    │   │   └── upgrades.ts       # Meta hangar & shop SKUs
    │   ├── state/
    │   │   └── SaveStore.ts      # Versioned localStorage/Preferences persistence
    │   ├── entities/
    │   │   ├── Player.ts         # Movement, dash i-frames, afterimages, HP/shield
    │   │   ├── Enemy.ts          # AI behaviors (flank, sniper laser, charger, boss)
    │   │   └── ArenaProps.ts     # Explosive barrels, pillars, boost pads, XP gems
    │   ├── systems/
    │   │   ├── WaveDirector.ts   # Dynamic wave pacing & boss triggers
    │   │   ├── WeaponSystem.ts   # Auto-aim, ricochet, homing, tesla arcs, orbitals
    │   │   └── VirtualControls.ts# Mobile floating thumbstick + Dash/Overdrive buttons
    │   ├── scenes/
    │   │   ├── BootScene.ts      # Procedural neon texture atlas generation
    │   │   ├── TitleScene.ts     # Animated title + Hangar + Shop + Missions
    │   │   ├── ArenaScene.ts     # Main 60 FPS gameplay scene
    │   │   └── HUDScene.ts       # Crisp overlay HUD, Level-Up Draft, Pause, Game Over
    │   └── services/
    │       ├── AdService.ts      # Capacitor AdMob + UMP + web fallback
    │       └── BillingService.ts # Play Billing SKU catalog + entitlements
    └── tests/                    # Vitest unit tests
```

---

## 3. Incremental Build, Review, Test & Push Plan

Every part is built small, code-reviewed, tested (unit + browser/device), committed, and pushed to `origin/main` before moving to the next:

| Part | Scope | Verification & Commit Gate |
| :--- | :--- | :--- |
| **Part 1: Project Scaffold & Procedural Textures** | Archive/remove old `neon-bastion/`, scaffold `cyber-drift/` (Vite + TS + Phaser 3 + Vitest), `BootScene` generating crisp procedural neon ship, enemy, bullet, barrel, and particle textures. | `tsc --noEmit` + Vite build + commit & push |
| **Part 2: Player Movement, Camera & Virtual Joystick** | `1800×1800` arena, parallax cyber-grid, `Player` ship with keyboard + mobile floating thumbstick, **Dash with i-frames + afterimages**, smooth camera follow & kick. | Browser `/qa` movement/dash test + commit & push |
| **Part 3: Audio Synth & Core Combat** | `SynthAudio.ts` (Web Audio procedural SFX), auto-aiming `WeaponSystem` (Twin Pulse + Ricochet Sawblades), `Enemy` AI (Swarmers, Chargers, Snipers with laser telegraph), hit-stop, hit-flash, floating damage numbers. | Unit tests + browser `/qa` combat test + commit & push |
| **Part 4: Arena Props,XP Gems & Roguelite Draft** | Explosive plasma barrels, boost pads, magnetic XP gems, Level-Up 1-of-3 Draft overlay (`HUDScene`), 4 more weapons/evolutions (Homing Missiles, Tesla Arc, Orbital Drones, Railgun). | Unit tests + browser `/qa` level-up test + commit & push |
| **Part 5: Boss Fights, Game Over & Hangar Metagame** | Wave 5/10 Bosses with bullet-hell rings, Game Over summary + Revive/2× Credits, `TitleScene` with Ship Hangar upgrades, Daily Missions, and Core Skins (`SaveStore`). | Unit tests + browser `/qa` end-to-end run + commit & push |
| **Part 6: Monetization, Capacitor Android & Device QA** | `AdService` + `BillingService` + Shop UI, Capacitor Android setup (`@capacitor/android`, `targetSdkVersion 36`, ProGuard, `.aab` config), build & test live on connected ADB device `e5d70439` with screenshots. | `tsc`, `vitest`, Android build + device screenshots + commit & push |
