# SPEC.md — Neon Bastion (Android Hybrid-Casual Arcade Defense)

## 1. Project Overview
**Neon Bastion** is a vertical, one-thumb 2D arcade tower defense game for Android built with **React Native (Expo Dev Client)** and **Skia**. Players defend a central glowing **Neon Core** from geometric enemy waves while unlocking permanent upgrades, time-gated Vault Crates, and offline earnings.

### Core Loops
1. **Active Run (Micro-Loop):** Drag anywhere on the screen to aim the central turret (auto-fires while touching or toggleable auto-fire). Defeat waves of geometric enemies to collect **Shards** (soft currency). Between waves, pick 1 of 3 temporary rogue-lite buffs.
2. **Meta-Progression (Macro-Loop):** Spend Shards in the **Research Lab** for permanent stat upgrades (time-gated). Open **Vault Crates** dropped by bosses across 4 timer slots. Claim **Offline Earnings** when returning to the app.
3. **Monetization (Rewarded Ads):** High-value, opt-in rewarded ads for Overdrive Boosts, Second Wind Revives, Crate/Research Timer Skips, and 2x Offline Earnings.

---

## 2. Tech Stack & Dependencies
Use **Expo (Prebuild / Development Build)** and **TypeScript (strict mode)**. Do not rely on Expo Go due to native modules.

- **Framework:** `expo`, `react-native`, `typescript`
- **2D Rendering & Animation:** `@shopify/react-native-skia`, `react-native-reanimated`, `react-native-gesture-handler`
- **State Management:** `zustand`
- **Persistence:** `react-native-mmkv`
- **Monetization:** `react-native-google-mobile-ads` (AdMob)
- **Tracking, Crashlytics & Force Update:** `@react-native-firebase/app`, `@react-native-firebase/analytics`, `@react-native-firebase/crashlytics`, `@react-native-firebase/remote-config`, `expo-application`
- **Feedback / Juice:** `expo-haptics`, `expo-av`

---

## 3. Visual & Design System (Dark Cyberpunk Neon)
- **Background:** `#0B0E14` (Obsidian Dark)
- **Surface / Cards:** `#141923` with `1px` borders (`rgba(0, 240, 255, 0.2)`)
- **Primary Accent (Core / Player / CTA):** `#00F0FF` (Electric Cyan)
- **Secondary Accent (Enemies / Danger):** `#FF2A85` (Neon Magenta)
- **Reward / Ad Boost Accent:** `#FFB800` (Cyber Amber) & `#00E676` (Neon Green)
- **Typography:** Clean geometric sans-serif; tabular/monospace numbers for timers, damage, and currency.
- **Skia Performance Rule:** Avoid expensive per-particle `BlurMask` shaders on every frame. Use layered alpha circles/strokes for neon glow so mid-range Android GPUs hold a locked 60 FPS floor.

---

## 4. Adaptive Game Loop & Performance Architecture
The game loop MUST be **refresh-rate agnostic** (runs smoothly on 60Hz, 90Hz, and 120Hz Android displays).

1. **VSync-Driven Loop:** Use `useFrameCallback` from `react-native-reanimated` (or a VSync-synced loop bridged cleanly to Skia SharedValues) so physics and rendering match the device's native refresh rate.
2. **Delta-Time (`dt`) Physics:**
   - Calculate `dt = (currentTime - lastTime) / 1000` (in seconds).
   - **Clamp `dt`:** `const clampedDt = Math.min(dt, 0.05);` (prevents entity teleportation after ads or app backgrounding).
   - Multiply all velocities, cooldowns, and spawn timers by `clampedDt`.
3. **Object Pooling (`EntityPool.ts`):** Pre-allocate arrays for bullets, enemies, shard drops, and explosion particles. Reuse inactive objects instead of allocating new objects per frame to prevent GC stutters.
4. **Settings Toggle:** Support `fpsMode` in `useMetaStore`: `'adaptive'` (default, native VSync) or `'60fps'` (battery saver, throttles updates to ~16.67ms).

---

## 5. Folder Structure
```text
neon-bastion/
├── App.tsx
├── app.json                     # Android package name, AdMob & Firebase plugins
├── eas.json                     # EAS Build profiles (development, preview APK, production AAB)
├── google-services.json         # Firebase Android config (user-provided)
├── src/
│   ├── constants/
│   │   ├── theme.ts             # Colors, typography, spacing
│   │   ├── balance.ts           # Enemy HP/speed formulas, upgrade costs, crate timers
│   │   └── adUnits.ts           # Google AdMob Test IDs (switchable for prod)
│   ├── engine/
│   │   ├── types.ts             # Entity interfaces (Enemy, Bullet, Particle, Shard)
│   │   ├── EntityPool.ts        # Pre-allocated pools for zero-GC updates
│   │   ├── WaveManager.ts       # Wave scaling, enemy types, boss spawns
│   │   ├── GameLoop.ts          # Delta-time physics, collisions, turret firing
│   │   └── Renderer.tsx         # Skia Canvas rendering Core, Enemies, Lasers, Particles
│   ├── store/
│   │   ├── persistence.ts       # MMKV instance + Zustand persist storage adapter
│   │   ├── useGameStore.ts      # Ephemeral run state (HP, wave, score, active buffs, paused)
│   │   └── useMetaStore.ts      # Persistent state (Shards, Gems, Upgrades, Crates, Timers)
│   ├── services/
│   │   ├── AdService.ts         # AdMob wrapper (preload, showRewarded, dev fallback)
│   │   ├── TimeService.ts       # Timestamp math, countdown formatting, offline calculation
│   │   ├── AnalyticsService.ts  # Firebase Analytics wrapper with __DEV__ console fallback
│   │   ├── RemoteConfigService.ts # Firebase Remote Config + semver force-update check
│   │   └── AudioHaptics.ts      # Haptic triggers & sound effect player
│   ├── screens/
│   │   ├── BattleScreen.tsx     # Fullscreen Skia canvas + HUD + Skill buttons + Ad Boost
│   │   ├── VaultScreen.tsx      # 4-slot crate inventory + unlock timers + Ad skip
│   │   ├── LabScreen.tsx        # Permanent upgrades + active research timer
│   │   └── ShopScreen.tsx       # Daily free ad shards + settings (FPS, Sound, Haptics)
│   └── components/
│       ├── BottomNav.tsx        # 4-tab navigation (Battle, Lab, Vault, Shop)
│       ├── OfflineModal.tsx     # Welcome Back modal (1x Claim vs 2x Ad Claim)
│       ├── ReviveModal.tsx      # Second Wind modal on Core death (Watch Ad to Revive)
│       ├── BuffPickerModal.tsx  # 1-of-3 rogue-lite buff selection between waves
│       └── ForceUpdateModal.tsx # Non-dismissible force-update & maintenance screen
```

---

## 6. Data Models & Persistence (`useMetaStore.ts`)
Persist `MetaState` to MMKV under key `neon_bastion_meta_v1`.

```typescript
export type CrateRarity = 'common' | 'rare' | 'epic';

export interface CrateSlot {
  id: string;
  rarity: CrateRarity;
  status: 'locked' | 'unlocking' | 'ready';
  durationSec: number;       // common: 900 (15m), rare: 3600 (1h), epic: 14400 (4h)
  unlocksAt: number | null;  // Unix timestamp (ms) when unlock completes
}

export interface MetaState {
  shards: number;
  gems: number;
  highestWave: number;
  lastActiveAt: number;      // Updated on AppState 'background'/'inactive'
  settings: {
    fpsMode: 'adaptive' | '60fps';
    hapticsEnabled: boolean;
    soundEnabled: boolean;
  };
  upgrades: {
    turretDamageLvl: number; // Base 1
    fireRateLvl: number;     // Base 1
    coreHealthLvl: number;   // Base 1
    offlineCapHours: number; // Base 4
  };
  crates: (CrateSlot | null)[]; // Fixed length 4
  activeResearch: {
    upgradeKey: keyof MetaState['upgrades'];
    targetLevel: number;
    unlocksAt: number;
  } | null;
}
```

### Timer & Offline Rules
- **Crate Unlocking:** Only 1 crate can be `'unlocking'` at a time. Starting a crate sets `unlocksAt = Date.now() + durationSec * 1000`.
- **Ad Timer Skip:** Watching a rewarded ad subtracts `1800 * 1000` (30 minutes) from `unlocksAt`. If `unlocksAt <= Date.now()`, immediately mark `'ready'`.
- **Offline Earnings:** On app mount or `AppState` transition to `'active'`, compute `elapsedSec = Math.min((Date.now() - lastActiveAt) / 1000, upgrades.offlineCapHours * 3600)`. If `elapsedSec >= 300` (5 minutes), show `OfflineModal` with `earnedShards = Math.floor((elapsedSec / 60) * (5 + highestWave * 2))`.

---

## 7. Monetization (`AdService.ts`)
Use `react-native-google-mobile-ads` with official Google **Test Ad Unit IDs** during development:
- **Android Rewarded Test ID:** `ca-app-pub-3940256099942499/5224354917`
- **Dev Fallback:** If native AdMob is unavailable or fails to initialize in dev, simulate a 2-second loading modal and trigger `onRewardEarned()` so development and QA are never blocked.

### 4 Rewarded Ad Placements
1. **Overdrive Boost (Battle HUD):** 60s of `3x Fire Rate` + `Core Invincibility Shield` (Cooldown: 3 minutes).
2. **Second Wind (`ReviveModal`):** On Core HP reaching 0, offer 1 revive per run: restores 50% Core HP and triggers a full-screen EMP wipe.
3. **Timer Skip (Vault / Lab):** Shaves 30 minutes off any active Crate or Research timer.
4. **2x Offline Earnings (`OfflineModal`):** Doubles accumulated offline Shards before adding to `useMetaStore`.

---

## 8. Production Infrastructure (Tracking, Crashlytics & Force Update)

### A. Analytics (`AnalyticsService.ts`)
Wrap `@react-native-firebase/analytics` with a `__DEV__` console-log fallback. Track:
- `run_start` (`{ highest_wave }`)
- `wave_completed` (`{ wave_number, core_hp_remaining }`)
- `run_ended` (`{ wave_reached, shards_earned, revived_used }`)
- `ad_reward_offered` (`{ placement: 'overdrive' | 'revive' | 'timer_skip' | 'offline_2x' }`)
- `ad_reward_completed` (`{ placement }`)
- `upgrade_purchased` (`{ upgrade_key, new_level, cost }`)
- `crate_opened` (`{ rarity, skipped_with_ad }`)
- `offline_claimed` (`{ minutes_away, doubled_with_ad }`)

### B. Crashlytics
- Initialize `@react-native-firebase/crashlytics` on app startup.
- Record non-fatal errors (`crashlytics().recordError(err)`) inside `AdService.ts`, `persistence.ts`, `TimeService.ts`, and `RemoteConfigService.ts`.

### C. Force Update & Maintenance (`RemoteConfigService.ts` + `ForceUpdateModal.tsx`)
Fetch Firebase Remote Config on app launch (12h cache in prod, 0s in `__DEV__`).
- **Keys:**
  - `min_required_version` (string, e.g., `"1.0.0"`) — triggers hard block.
  - `latest_version` (string, e.g., `"1.1.0"`) — triggers optional update banner.
  - `play_store_url` (string) — Play Store listing URL.
  - `maintenance_mode` (boolean) — blocks entry with maintenance screen if `true`.
- **Behavior:** Compare `Application.nativeApplicationVersion` against `min_required_version` using semver. If `current < min_required_version`, render a **non-dismissible** full-screen `ForceUpdateModal` (Android hardware back button disabled) with an **"Update Now"** button opening `play_store_url`.

---

## 9. Phased Implementation Plan
Execute **one phase at a time**. Run `npx tsc --noEmit` after every phase and fix all errors before proceeding.

1. **Phase 1 — Core Playable Loop:** Install Phase 1 deps (`@shopify/react-native-skia`, `react-native-reanimated`, `react-native-gesture-handler`, `zustand`). Build `EntityPool.ts`, `GameLoop.ts` (adaptive delta-time), `WaveManager.ts`, `Renderer.tsx`, `BattleScreen.tsx`, and `BuffPickerModal.tsx`.
2. **Phase 2 — Meta-Progression & Persistence:** Install `react-native-mmkv`. Build `persistence.ts`, `useMetaStore.ts`, `TimeService.ts`, `BottomNav.tsx`, `LabScreen.tsx`, `VaultScreen.tsx`, and `OfflineModal.tsx`.
3. **Phase 3 — AdMob & Rewarded Mechanics:** Install `react-native-google-mobile-ads`. Build `AdService.ts`, `ReviveModal.tsx`, `ShopScreen.tsx`, and wire all 4 rewarded ad placements.
4. **Phase 4 — Tracking, Crashlytics & Force Update:** Install `@react-native-firebase/*` and `expo-application`. Build `AnalyticsService.ts`, `RemoteConfigService.ts`, `ForceUpdateModal.tsx`, and instrument all key game events.
5. **Phase 5 — Juice, Polish & Android Build Config:** Install `expo-haptics` and `expo-av`. Add hit/kill haptics, particle bursts, screen shake, floating damage numbers, and configure `app.json` + `eas.json` for Android preview `.apk` builds.