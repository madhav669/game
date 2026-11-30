# CLAUDE.md — Coding Agent Instructions for Neon Bastion

## Source of Truth
- Always read `SPEC.md` before planning or writing code.
- Follow the folder structure, data models, and naming conventions defined in `SPEC.md`.

## Execution Discipline
- **One Phase at a Time:** Only implement the phase explicitly requested by the user. Do not jump ahead or install dependencies for future phases unless asked.
- **Verify Every Phase:** After completing a phase, always run `npx tsc --noEmit` and fix all TypeScript errors before reporting completion.
- **No Expo Go Assumptions:** This project uses native modules (`react-native-mmkv`, `react-native-google-mobile-ads`, `@react-native-firebase/*`). Target Expo Prebuild / Development Builds (`npx expo prebuild`, `npx expo run:android`).

## Game Engine & Performance Rules
- **Adaptive Delta-Time Only:** Never tie movement, firing rates, or timers to frame counts. Always multiply by clamped delta-time (`dt = Math.min(rawDt, 0.05)`).
- **Zero Per-Frame Allocations:** Use `EntityPool.ts` to recycle bullets, enemies, shards, and particles. Do not allocate new objects or call `.filter()` / `.map()` inside the hot game loop.
- **Skia Rendering:** Keep the 60 FPS floor on mid-range Android devices. Use layered alpha shapes/strokes for neon glow instead of heavy per-entity `BlurMask` shaders.
- **React Re-render Isolation:** Never store high-frequency coordinates (60–120 updates/sec) in React `useState` or trigger full React tree re-renders from the game loop. Keep per-frame state in Skia/Reanimated SharedValues or mutable engine refs, and only push discrete events (HP change, wave clear, shard pickup) to Zustand.

## Safety & Fallbacks
- Always include safe `__DEV__` fallbacks in `AdService.ts`, `AnalyticsService.ts`, and `RemoteConfigService.ts` so the app never crashes if native modules or `google-services.json` are not yet linked.
- Never hardcode production AdMob IDs; keep all IDs centralized in `src/constants/adUnits.ts` defaulting to Google's official Android test IDs.