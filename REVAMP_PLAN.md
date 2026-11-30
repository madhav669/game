# NEON BASTION 2.0 — Complete Game Revamp, Monetization & Play Store Launch Blueprint

> **Goal**: Transform the current prototype in `neon-bastion/` from a broken, bare-bones manual tapper into a **high-retention, hybrid-casual Idle Roguelite Tower Defense game** engineered for **Google Play Store publishing and sustainable revenue**.

---

## Table of Contents
1. [Executive Audit: Why the Current Game Feels Boring & Broken](#1-executive-audit-why-the-current-game-feels-boring--broken)
2. [Market Positioning & Core Game Design ("NEON BASTION 2.0")](#2-market-positioning--core-game-design-neon-bastion-20)
3. [Combat, Juice & Gameplay Revamp](#3-combat-juice--gameplay-revamp)
4. [Metagame & 30-Day Retention Architecture](#4-metagame--30-day-retention-architecture)
5. [Play Store Monetization Strategy (IAA + IAP)](#5-play-store-monetization-strategy-iaa--iap)
6. [Technical Architecture Refactor](#6-technical-architecture-refactor)
7. [Phased Implementation Roadmap (Phases 0–6)](#7-phased-implementation-roadmap-phases-06)
8. [Google Play Store Publishing & Compliance Checklist](#8-google-play-store-publishing--compliance-checklist)

---

## 1. Executive Audit: Why the Current Game Feels Boring & Broken

A full inspection of `neon-bastion/src/` reveals **critical engine bugs**, **disconnected screens**, and **missing game-feel loops**:

### 1.1 Critical Gameplay & Rendering Bugs
| Issue | Exact Location | Impact |
| :--- | :--- | :--- |
| **Frozen Canvas (`React.memo` + `useMemo` Trap)** | `src/screens/BattleScreen.tsx` (`renderData` `useMemo`), `src/engine/Renderer.tsx` (`React.memo`), `src/engine/EntityPool.ts` | `EntityPool` mutates and returns the same array references (`activeEnemies`, `activeBullets`, `coreRef`) every frame. `useMemo` never invalidates and `React.memo` skips re-rendering `Renderer`, so enemies and bullets never appear or move on screen. |
| **Hardcoded `360×640` Arena** | `src/engine/types.ts` (`DEFAULT_GAME_CONFIG`), `src/engine/GameLoop.ts` | `core.position` and enemy spawn bounds assume `360×640` logical pixels regardless of device screen size, miscentering the core and spawning enemies inside or far outside the viewport. |
| **Dead Navigation & Modal Callbacks** | `App.tsx`, `src/screens/BattleScreen.tsx` | `onPause`, `onGameOver`, `onBuffSelect`, and `onAdBoost` are empty no-ops in `App.tsx`. Existing components (`BuffPickerModal.tsx`, `PauseMenu.tsx`, `GameOverScreen.tsx`, `ReviveModal.tsx`) are not wired up. When Wave 1 ends, `GameLoop` enters `'buffSelect'` and soft-locks forever. |
| **Meta-Progression Disconnected** | `src/store/useMetaStore.ts`, `src/engine/GameLoop.ts` | `gameLoop.applyUpgrades(...)` is never called with `useMetaStore.upgrades`, and collected shards during runs are never saved back to `useMetaStore.addShards()`. |
| **Buff Key Mismatch** | `src/screens/BuffPickerModal.tsx` vs `src/engine/GameLoop.ts` | `BuffPickerModal` defines 20 `BuffKind` keys (`bulletDamage`, `spreadShot`, `multiShot`, `explosiveRounds`, `chainLightning`, `timeDilation`, etc.), while `GameLoop.applyBuff()` only checks 6 different strings (`damage`, `fireRate`, `maxHp`, etc.) and leaves 14+ buffs unimplemented. |
| **No-Op Shop & Stubbed Services** | `src/screens/ShopScreen.tsx`, `src/services/AdService.ts`, `src/services/AudioHapticsService.ts` | `SHOP_ITEMS` have `onPurchase: () => {}`; `AdService` does not call `react-native-google-mobile-ads`; `AudioHapticsService` only logs to console in `__DEV__` instead of calling `expo-haptics` / `expo-av`. |

### 1.2 Why the Design Feels Boring
1. **Manual-Hold-Only Firing**: `autoFire` defaults to `false` (`GameLoop.ts`) and even when enabled requires `hasTouch` to fire—forcing the player to hold a finger on glass constantly with zero idle satisfaction.
2. **Flat Single-Turret Combat**: One basic cyan projectile, no weapon evolutions, no crowd-control skills, no floating damage numbers, no enemy hit-flash or knockback, and zero audio.
3. **No In-Run Decision Making**: No in-run currency/upgrade bar (unlike *The Tower*), no build synergies, and no speed toggle (`1x / 2x / 3x`).
4. **Shallow Metagame**: Only 4 basic stat sliders in `LabScreen` and empty timed crates in `VaultScreen`—no equippable modules/cards, no daily quests, no tier/prestige progression, and no competitive hooks.

---

## 2. Market Positioning & Core Game Design ("NEON BASTION 2.0")

### 2.1 Genre Formula: Hybrid-Casual Idle Roguelite Defense
Top-performing Play Store titles in this niche (*The Tower - Idle Tower Defense*, *Survivor.io*, *Lonely Tower*) combine two proven psychological hooks:
1. **Idle Defense Foundation**: Auto-targeting central bastion with satisfying geometric swarms, permanent Workshop/Lab scaling, and offline earnings.
2. **Roguelite Session Thrill**: Every run lets you draft randomized abilities, evolve weapons into screen-clearing combos, and push personal wave records.

### 2.2 Dual-Loop Architecture
```
┌──────────────────────────────────────────────────────────────────────┐
│                        IN-RUN SESSION LOOP (2–8 min)                 │
│  Auto-Aim Turret + Manual Focus Override → Kill Neon Swarms →        │
│  Earn Run Energy (spend on live in-run stats) + Shards (permanent) → │
│  Wave Clear: Draft 1-of-3 Roguelite Buffs / Evolve Weapons →         │
│  Boss Fight (every 5/10 waves) → Game Over (Revive / 2x Shards Ad)   │
└──────────────────────────────────┬───────────────────────────────────┘
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                       META PROGRESSION LOOP (Days–Months)            │
│  Spend Shards in Workshop (instant stats) & Lab (timed research) →   │
│  Pull & Upgrade Modules/Cards with Gems → Unlock Higher Tiers →      │
│  Complete Daily Quests, Login Calendar & Weekly Bracket Tournaments  │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 3. Combat, Juice & Gameplay Revamp

### 3.1 Controls: Auto-Aim Idle + Active Focus Override
- **Default Auto-Aim Mode**: The Bastion automatically targets the nearest enemy inside range (or prioritizes Bosses/Chargers). Players can play one-handed, sit back, and watch the defense unfold.
- **Active Touch Override ("Manual Overclock")**: Dragging anywhere on the arena manually aims the turret **and grants +25% fire rate + 15% crit chance** while holding. Releasing smoothly returns to auto-aim. This rewards active play without punishing idle play.
- **Game Speed Toggle (`1x` / `1.5x` / `2x` / `3x`)**: Located in top-right HUD. `1x` and `1.5x` free; `2x` unlocked via Research/Tier or 30m Rewarded Ad; `3x` included in VIP/Starter Pass.

### 3.2 In-Run Economy Split (Proven *The Tower* Mechanic)
Separate currencies so every second in combat has micro-decisions:
- **Energy (Blue/Green — In-Run Only)**: Earned from every kill. Spent in a compact **Bottom Quick-Upgrade Drawer** during battle (`+Damage`, `+Fire Rate`, `+Crit %`, `+Shield Regen`, `+Life Steal`)—resets each run.
- **Shards (Gold — Permanent)**: Dropped by elites/bosses/wave clears. Kept permanently for Workshop & Lab.

### 3.3 Full Arsenal: 20 Buffs + 5 Weapon Evolutions
Unify `BuffKind` across `BuffPickerModal.tsx` and `GameLoop.ts`, adding real combat mechanics:
- **Projectile Upgrades**: `spreadShot` (3-way/5-way fan), `multiShot` (burst), `bulletPierce`, `ricochet` (bounces between enemies), `homingMissiles` (periodic seeker rockets).
- **Elemental & AoE**: `chainLightning` (arcs to 3 nearby enemies with jagged Skia lightning paths), `explosiveRounds` (AoE shockwave on hit), `orbitalBlades` (2–4 glowing blades orbiting the Core), `cryoAura` / `timeDilation` (slows enemies inside inner ring).
- **Weapon Evolutions** (unlocked when reaching Level 3 of a Buff + pairing synergy):
  1. **Tesla Storm** (*Chain Lightning + Rapid Fire*): Continuous arcing plasma web.
  2. **Cluster Barrage** (*Spread Shot + Explosive Rounds*): Fan of fracturing micro-rockets.
  3. **Railgun Lance** (*Heavy Rounds + Piercing Shots*): Hyper-velocity piercing beams that penetrate entire lines.
  4. **Solar Orbitals** (*Shield Capacity + Orbital Blades*): High-speed burning discs that shred chargers and block projectiles.
  5. **Aegis Bastion** (*Core HP + Auto Repair*): Reflective barrier that pulses shockwaves when hit.

### 3.4 Active Tactical Skills (3 HUD Buttons)
Instead of one passive Overdrive button:
1. **Overdrive (30s CD)**: 3x fire rate, piercing golden rounds, full shield restore.
2. **EMP Nova (45s CD)**: Expanding neon ring that knocks enemies back, clears enemy projectiles, and stuns for 2s.
3. **Orbital Laser (60s CD)**: Sweeping high-DPS beam rotating 360° around the Core.

### 3.5 Enemies, Bosses & Pacing
- **First 30 Seconds Hook**: Wave 1 starts immediately with fast, crisp spawns (0.6s interval) and weak enemies that pop in 1–2 shots with generous Energy & Shard drops so players feel powerful immediately.
- **Readable Enemy Telegraphing**:
  - *Drone* (Cyan triangle): Fast swarmers.
  - *Weaver* (Magenta diamond): Sinusoidal dodgers.
  - *Charger* (Orange arrow): Stops briefly, flashes warning line, then dashes at high speed.
  - *Splitter* (Purple hex): Splits into 3 mini-drones on death.
  - *Tank* (Heavy armored octagon): High HP, drops guaranteed Shards.
  - *Phantom* (Translucent flicker): Phases invulnerable every 3s (vulnerable to EMP/Lightning).
- **Mini-Bosses (Every 5 Waves) & Major Bosses (Every 10 Waves)**: Distinct phases, rotating shield segments, weak-point markers, and guaranteed **Crate / Module Drop**.

### 3.6 "Juice" & Audio-Visual Feedback
- **Floating Damage Numbers**: Crisp white normal hits, gold `CRIT!` popups, cyan `CHAIN` hits (pooled Skia text/paths).
- **Hit-Flash & Knockback**: Enemies flash white for 60ms and recoil slightly on bullet impact.
- **Screen Shake & Vignette**: Subtle shake on explosions/crit kills; pulsing red edge vignette when Core HP < 30%.
- **Audio & Haptics (`expo-av` + `expo-haptics`)**:
  - Preloaded SFX pool (laser pew, bass impact, glass shard chime, level-up synth chord, EMP boom, boss siren) with mute toggles in Settings.
  - Tactile light haptics on UI taps & shard pickups, medium on skill activation, heavy on Boss kills / Core damage.

---

## 4. Metagame & 30-Day Retention Architecture

### 4.1 Revamped 4-Tab Hub (`BATTLE | WORKSHOP | MODULES | SHOP`)
Replace the confusing `LAB / VAULT` split with a cohesive, intuitive 4-tab progression hub:

1. **BATTLE Tab**:
   - **Pre-Run / Tier Selector** (or instant drop into active combat with **Tier 1–10** selector, Highest Wave badge, Daily Quest tracker, and Offline Earnings claim).
   - During active combat, bottom section houses the **In-Run Energy Quick-Upgrade Bar** (Attack / Defense / Utility tabs) above the main `BottomNav` (or collapsible during intense waves).
2. **WORKSHOP & LAB Tab**:
   - **Workshop (Instant Shard Upgrades)**: 3 sub-tabs (*Offense*, *Defense*, *Utility*) with bulk buy (`×1`, `×5`, `MAX`).
   - **Research Lab (Timed Permanent Multipliers)**: 2 research slots (2nd slot unlockable with Gems) for long-term multipliers (`Game Speed`, `Shard Bonus`, `Crit Factor`, `Starting Energy`, `Orbital Blades`). Rushable with Gems or shortened by Rewarded Ads.
3. **MODULES & CRATES Tab (formerly Vault)**:
   - **4 Equip Slots** (*Core*, *Cannon*, *Generator*, *Aux*) accepting collectible **Neon Modules** (Common → Rare → Epic → Legendary → Mythic).
   - **Module Merging / Upgrading**: Fuse duplicate modules to rank up rarity and unlock passive perks (e.g., *"Every 10th shot fires a Homing Missile"*).
   - **Timed Supply Crates** (4 slots) earned from Bosses/Waves, unlockable via timers, Gems, or Rewarded Ad skips.
4. **SHOP Tab**:
   - Real IAP bundles, No-Ads Pack, Gem Packs, Daily Free Gift (resets every 24h to drive D1/D7 habit), and Module Gacha Banners (with pity counter: guaranteed Epic every 10 pulls).

### 4.2 Retention Drivers
- **7-Day New Player Login Calendar**: Escalating Shards, Gems, and guaranteed Epic Cannon Module on Day 7.
- **Daily & Weekly Missions**: 5 quick daily tasks (*Kill 200 Drones*, *Reach Wave 15*, *Upgrade Workshop 5×*, *Use EMP 3×*) granting Gems & Crate keys.
- **Milestone Pass (Wave 10, 25, 50, 100...)**: Free track + Paid Premium Pass track giving immediate visible targets.
- **Weekly Bracketed Tournaments**: Async 30-player brackets based on Tier, resetting twice weekly for Gem & exclusive Core Skin rewards.

---

## 5. Play Store Monetization Strategy (IAA + IAP)

Hybrid-casual monetization maximizes **ARPDAU** without alienating free-to-play users:

### 5.1 Rewarded Ads (IAA — Target: 40–50% of Revenue)
Every ad is **100% opt-in** with clear high value:
| Placement | Trigger | Reward | Cap / Cooldown |
| :--- | :--- | :--- | :--- |
| **2× Run Shards** | Game Over screen | Doubles all Shards earned in the run | Every run |
| **Second Wind Revive** | First Core death in a run | Revive at 50% HP + full Shield + EMP blast | 1× per run |
| **Overclock Boost** | Battle HUD pill | +50% Shards & 2× Speed for 20 minutes | Stackable up to 2h |
| **Buff Reroll** | `BuffPickerModal` | Reroll the 3 upgrade choices | 2× per run |
| **Lab / Crate Skip** | Workshop Lab & Crates | -30 min timer reduction | 5× per day |
| **Daily Shop Gift** | Shop screen | Free Gems + 1 Common Crate | 2× per day |

### 5.2 In-App Purchases (IAP — Target: 50–60% of Revenue)
Powered by `react-native-iap` (Google Play Billing):
| SKU ID | Product | Price (USD) | Why It Converts |
| :--- | :--- | :--- | :--- |
| `neon_no_ads` | **Disable Ads Pack** | **$4.99** | Highest-converting hybrid-casual SKU. Removes all interstitials AND lets players claim all Rewarded Ad bonuses (2× Shards, Revive, Boosts, Rerolls) **instantly with 1 tap**. |
| `neon_starter_pack` | **Bastion Starter Bundle** | **$2.99** | Limited 72-hour offer shown after Wave 5. Includes 500 Gems, 2,500 Shards, 1 Epic Module, +20% permanent Shards. |
| `neon_coin_2x` | **2× Permanent Shards** | **$9.99** | Permanent 2× Shard multiplier (stacks with everything). |
| `neon_vip_pass` | **Overclock Season Pass (30d)** | **$4.99** | Unlocks 3× Game Speed, +1 Lab Slot, 30 daily Gems, and Premium Milestone track. |
| `neon_gems_100` … `5000` | **Gem Packs** | **$0.99 – $49.99** | Fuels Module Gacha pulls & Lab rushes for high-engagement spenders. |

### 5.3 Interstitial Guardrails
- **Never** show forced interstitials during Wave 1–5 or to any paying user (even \$0.99 unlocks permanent ad-free interstitials).
- Only show a light skippable interstitial after Game Over if the user hasn't watched a Rewarded Ad in the last 3 minutes and has completed at least 2 runs.

---

## 6. Technical Architecture Refactor

### 6.1 Fix the Skia Render Pipeline (60/120 FPS Zero-GC)
1. **Decouple Physics from React State**:
   - Keep `GameLoop` ticking at native refresh rate (`requestAnimationFrame`), mutating `EntityPool` in place.
   - Pass a monotonic `frameTick` prop (or Skia `Picture` / Reanimated `SharedValue` backed path updates) to `Renderer` **without** `useMemo` blocking prop propagation, OR draw all dynamic entities inside a single Skia `<Picture>` built per frame in `Renderer` (dramatically faster than mounting 200+ React `<Circle>`/`<Path>` nodes!).
   - Use a **Spatial Hash Grid** (cell size `80px`) in `GameLoop.resolveCollisions()` so 120 enemies × 300 bullets never degrade to $O(N \times M)$ lag on mid-range Android devices.
2. **Dynamic Viewport Geometry**:
   - Measure the `canvasContainer` via `onLayout` and call `gameLoop.setViewport(width, height)` + `waveManager.setViewport(width, height)`.
   - Re-center `core.position` dynamically and compute edge spawns relative to actual `(width, height)`.

### 6.2 State Management & Persistence Split
- **`useRunStore` (Ephemeral)**: Holds HUD-facing throttled snapshots (`wave`, `energy`, `shardsThisRun`, `coreHp`, `coreMaxHp`, `shieldHp`, `inRunUpgrades`, `activeBuffs`, `skillsCooldowns`, `gameSpeed`) updated at ~15–20 Hz for React HUD while the Skia canvas runs at 60–120 FPS.
- **`useMetaStore` (Persisted in MMKV)**: Holds `shards`, `gems`, `highestWave`, `unlockedTier`, `workshopLevels`, `labResearch`, `modulesInventory`, `equippedModules`, `crates`, `dailyQuests`, `loginStreak`, `entitlements` (`noAds`, `coin2x`, `vipExpiry`), and `stats`.
- **Cloud Backup (Play Games Services / Firebase Auth + Firestore)**: Optional anonymous/Google Sign-In sync so players don't lose purchases or progress when switching phones.

### 6.3 Production Services
- **`AdService.ts`**: Replace stubs with `react-native-google-mobile-ads` (`RewardedAd`, `InterstitialAd`, `AdsConsent` / Google UMP SDK). Preload next ad immediately after close; graceful fallback if offline.
- **`BillingService.ts`** (New): `react-native-iap` initialization, `getProducts`, `requestPurchase`, `purchaseUpdatedListener`, `finishTransaction`, and `restorePurchases` on app launch.
- **`AudioHapticsService.ts`**: Real `expo-av` sound pool + `expo-haptics` respecting `useMetaStore.settings`.
- **`AnalyticsService.ts`**: Track full funnel (`tutorial_complete`, `wave_reached`, `run_end`, `buff_selected`, `ad_rewarded_completed`, `iap_initiated`, `iap_completed`) + Firebase Crashlytics for zero-blindspot crash monitoring.

---

## 7. Phased Implementation Roadmap (Phases 0–6)

### Phase 0: Critical Engine & Wiring Unblock (Days 1–2)
**Objective**: Make the current game fully playable, responsive to screen size, and wired end-to-end.
- **Changes**:
  - `src/engine/GameLoop.ts` & `src/engine/WaveManager.ts`: Add `setViewport(w, h)` replacing hardcoded `360×640`.
  - `src/screens/BattleScreen.tsx` & `src/engine/Renderer.tsx`: Remove `useMemo` reference trap; pass `frameTick` / rebuild Skia `Picture` cleanly; wire `onLayout`.
  - `App.tsx` & `src/screens/BattleScreen.tsx`: Wire `BuffPickerModal`, `PauseMenu`, `GameOverScreen`, `ReviveModal`, and `OfflineModal`.
  - Bridge `GameLoop` <-> `useMetaStore`: Apply permanent Workshop upgrades at run start (`gameLoop.applyUpgrades(...)`) and persist earned Shards/highestWave on wave clear & game over.
- **Exit Criteria**: Player can play Wave 1 → pick buffs → die → revive or return → upgrade stats in Lab → start Wave 1 stronger.

### Phase 1: Core Combat, Auto-Aim & "Juice" Overhaul (Days 3–6)
**Objective**: Make the 60-second combat loop genuinely fun, tactile, and visually exciting.
- **Changes**:
  - `src/engine/GameLoop.ts`: Implement Auto-Aim target acquisition + Touch Manual Overclock (+25% fire rate/crit while dragging).
  - Implement **all 20 `BuffKind`s** + **5 Weapon Evolutions** (Chain Lightning, Explosive Rounds, Ricochet, Orbital Blades, Homing Missiles, Cryo Aura).
  - Add **In-Run Energy Currency** + compact **In-Run Upgrade Drawer** in `BattleScreen.tsx`.
  - Add 2 more active skills (**EMP Nova**, **Orbital Laser**) alongside **Overdrive**.
  - Add **Game Speed Toggle** (`1x / 1.5x / 2x`).
  - `src/engine/Renderer.tsx`: Switch entity drawing to batched Skia `<Picture>`, add floating damage numbers, enemy hit-flash, muzzle flashes, lightning arcs, orbital blades, and boss weak-point telegraphs.
  - `src/services/AudioHapticsService.ts`: Wire real `expo-av` SFX pool + `expo-haptics`.
- **Exit Criteria**: 60 FPS under 100+ enemies; combat feels punchy, loud, and strategic.

### Phase 2: Metagame & Retention Systems (Days 7–11)
**Objective**: Build deep mid- and long-term progression hooks.
- **Changes**:
  - `src/store/useMetaStore.ts`: Expand schema with `workshop` (Offense/Defense/Utility), `modules` inventory & equip slots, `dailyQuests`, `loginStreak`, `tiers` (Tier 1–10), and `milestones`.
  - Revamp `src/screens/LabScreen.tsx` → **Workshop & Lab** (bulk buy `×1/×5/MAX` + 2nd Lab slot).
  - Revamp `src/screens/VaultScreen.tsx` → **Modules & Crates** (equip/fuse modules + timed crates).
  - Add `DailyQuestModal.tsx` & `LoginCalendarModal.tsx` + **Tier Selector** on `BattleScreen` pre-run / hub.
  - Add **Onboarding Flow** (guided 20-second Wave 1 intro + first guaranteed Buff pick + first Workshop upgrade arrow).
- **Exit Criteria**: Clear 7-day progression runway; every failed run meaningfully upgrades the Bastion.

### Phase 3: UI/UX & Visual Polish (Days 12–14)
**Objective**: Elevate visual craft to commercial Play Store quality.
- **Changes**:
  - Replace placeholder square icons (`B`, `L`, `V`, `S`) in `src/components/BottomNav.tsx` with crisp custom Skia vector icons + animated active indicator.
  - Fix all modal animations (`BuffPickerModal`, `GameOverScreen`, `PauseMenu`), add **Run Summary DPS Breakdown** on Game Over (showing damage by source: Turret vs Lightning vs Orbitals vs Explosions).
  - Add **Settings Modal** (Sound volume, Haptics toggle, 60/120 FPS toggle, Privacy/Consent Preferences button, Restore Purchases, Version info).
  - Design **App Icon, Adaptive Icon, Splash Screen**, and **Core Skins** (`Cyber Cyan`, `Crimson Core`, `Solar Gold`, `Void Prism`).
- **Exit Criteria**: Consistent neon-dark glassmorphic design language across all screens and resolutions.

### Phase 4: Real Monetization, Consent & Analytics (Days 15–18)
**Objective**: Integrate revenue-generating AdMob, Play Billing, and telemetry.
- **Changes**:
  - `src/services/AdService.ts` & `src/constants/adUnits.ts`: Implement real `react-native-google-mobile-ads` (`RewardedAd`, `InterstitialAd`) + **Google UMP SDK** (`AdsConsent.requestInfoUpdate()` / `showForm()`). Configure production AdMob App ID & unit IDs via `.env` / Remote Config.
  - Create `src/services/BillingService.ts` using `react-native-iap` (Google Play Billing v7+): implement `No Ads Pack`, `Starter Bundle`, `2× Permanent Shards`, `VIP Pass`, and `Gem Packs`, plus `restorePurchases()`.
  - Revamp `src/screens/ShopScreen.tsx`: Clean storefront sections (*Featured Bundles*, *Permanent Boosts*, *Module Supply Drops*, *Gem Packs*, *Daily Free Gift*).
  - Wire Firebase Analytics events + Firebase Crashlytics + Firebase Remote Config (tunable drop rates, starter bundle offer timing, ad cooldowns).
- **Exit Criteria**: Test ads and Google Play Billing Sandbox test purchases work end-to-end on physical Android device.

### Phase 5: Google Play Store Build & Compliance (Days 19–21)
**Objective**: Meet every 2025/2026 Google Play technical and policy requirement.
- **Changes**:
  - `app.json` & `android/app/build.gradle`:
    - Change `package` / `applicationId` / `namespace` from `com.anonymous.neonbastion` to a unique reverse-domain ID (e.g., `com.<yourstudio>.neonbastion`).
    - Set `compileSdkVersion = 36` and `targetSdkVersion = 36` (or minimum `35` per current Play Console rule; `36` recommended for 2026 new apps).
    - Generate a dedicated **Upload Keystore** (`neonbastion-upload.keystore`), store credentials securely outside git, and configure `signingConfigs.release` (remove `debug.keystore` from release!).
    - Enable R8 minification & resource shrinking (`enableMinifyInReleaseBuilds = true`, `enableShrinkResourcesInReleaseBuilds = true`), verify ProGuard rules for Skia, Reanimated, Firebase, AdMob, and Billing.
    - Build signed **`.aab`** (`./gradlew bundleRelease` or `eas build --platform android --profile production`).
- **Exit Criteria**: Clean signed `.aab` installs and runs in Release mode without crashes (`adb install-apks` via `bundletool`).

### Phase 6: Closed Testing, Soft Launch & LiveOps (Days 22–36+)
**Objective**: Pass Google Play review, validate retention & unit economics, and scale.
- **Steps**:
  1. **Closed Testing (14-Day Requirement for New Personal Play Accounts)**: Recruit 12+ opted-in testers via Google Play Console Closed Testing track for 14 continuous days; monitor Crashlytics ANR/crash-free rate (target `>99.5%`).
  2. **Store Listing Optimization (ASO)**: 5400-char keyword-rich description, 1080×1920 feature screenshots highlighting action/bosses/upgrades, 1024×500 feature graphic, 30-second gameplay trailer.
  3. **Production Rollout (10% → 50% → 100%)**: Monitor **D1 Retention (target ≥35%)**, **D7 Retention (target ≥12%)**, **Avg Session Length (target ≥10 min)**, and **ARPDAU** via Firebase Analytics & AdMob, tuning wave difficulty and shard economy via **Firebase Remote Config** without app updates.

---

## 8. Google Play Store Publishing & Compliance Checklist

### Technical & Build Requirements
- [ ] **Unique Package ID**: Replace `com.anonymous.neonbastion` in `app.json`, `android/app/build.gradle`, and `google-services.json`.
- [ ] **Target API Level**: Target **Android 15 (API 35) / Android 16 (API 36)** in `android/gradle.properties` / `expo-build-properties`.
- [ ] **64-Bit Support**: Verify `arm64-v8a` and `armeabi-v7a` native libs in `.aab` (Hermes + Skia + MMKV).
- [ ] **Android App Bundle (`.aab`)**: Built with Release signing config + enrolled in **Google Play App Signing**.
- [ ] **R8 / ProGuard Tested**: Test full Release `.aab` (not debug Metro) on physical device via `bundletool`.

### Monetization & Privacy Compliance
- [ ] **Google UMP Consent (CMP)**: Required for EEA, UK, and regulated US states before initializing personalized AdMob ads. Include a *"Privacy Settings"* button inside Settings to re-open the consent form.
- [ ] **Google Play Billing Library (v7+/v9+)**: All digital goods (`No Ads`, `Gems`, `Bundles`, `VIP`) must use Play Billing—never external payment links unless enrolled in Play's regional alternative billing program.
- [ ] **AdMob `app-ads.txt`**: Host `app-ads.txt` on your developer website domain and link it in Play Console to prevent ad revenue loss.
- [ ] **Real Production IDs**: Replace Google test AdMob App ID (`ca-app-pub-3940256099942544~3347511713`) in `app.json` and test ad unit IDs in `src/constants/adUnits.ts`.

### Play Console Forms & Store Assets
- [ ] **Privacy Policy URL**: Hosted HTTPS page covering AdMob, Firebase Analytics/Crashlytics, Play Billing, and MMKV local storage.
- [ ] **Data Safety Form**: Accurately declare Device IDs (Advertising ID for AdMob), App Interactions / Diagnostics (Firebase), and Purchase History (Play Billing).
- [ ] **Advertising ID Declaration**: Declare `AD_ID` permission usage for Advertising/Analytics.
- [ ] **Content Rating (IARC)**: Questionnaire completed (Fantasy Violence / Sci-Fi Arcade, Simulated Gambling check if gacha uses real money—disclose random item probabilities clearly in Shop!).
- [ ] **Target Audience**: Set 13+ (or 16+/18+) to avoid Families Policy restrictions on standard AdMob behavioral ads.
- [ ] **Store Assets**: 512×512 PNG icon, 1024×500 Feature Graphic, 4–8 high-contrast gameplay screenshots, short 30s action video.
