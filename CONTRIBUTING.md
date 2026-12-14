# Contributing to Vector Drift

Thanks for contributing to **Vector Drift**!

## Getting Started

1. Fork the repository and create a feature branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Install dependencies inside `cyber-drift/`:
   ```bash
   cd cyber-drift
   npm install
   ```
3. Start the local dev server:
   ```bash
   npm run dev
   ```

## Before Opening a Pull Request

Run both the test suite and production type-check/build inside `cyber-drift/`:

```bash
npm test
npm run build
```

- Keep procedural textures (`BootScene.ts`) and Web Audio SFX (`SynthAudio.ts`) asset-free unless discussed in an issue first.
- Add or update Vitest unit tests in `cyber-drift/tests/` for gameplay, progression, or state changes.
- Keep pull requests focused and include screenshots or short clips for UI/UX changes.

## Reporting Bugs or Suggesting Features

Use the GitHub Issue templates for bug reports and feature requests, and include your OS/browser or device details when reporting rendering or input issues.
