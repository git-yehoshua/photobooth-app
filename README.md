# Photobooth App

Initial scaffold for the offline-first photobooth kiosk app defined in:

- `../docs/BRD-Photobooth-App.md`
- `../docs/PRD-Photobooth-App.md`
- `../docs/ORC-Photobooth-App.md`
- `../docs/AORCH-Photobooth-App-v2.md`
- `../docs/photobooth-stitch-prompt-final.md`

## Current setup state

- Expo TypeScript app bootstrap complete
- Guest/Admin navigation scaffolded
- 12 screen entry points scaffolded
- Shared type contracts created in `src/types`
- Session and operator settings stores scaffolded
- Design tokens scaffolded (`colors`, `spacing`, `typography`)
- i18n bootstrap with `en`, `ko`, `fil`

## Run

```bash
npm install
npm start
```

## Type check

```bash
npm run typecheck
```

## Lint and tests

```bash
npm run lint
npm run lint:check
npm test
```

## E2E (Maestro)

```bash
npm run e2e:maestro:happy
npm run e2e:maestro:failure
```

## Native sync note

This repo currently includes the generated `android/` folder (bare/prebuild workflow start).  
If you change native-facing fields in `app.json` (permissions, plugins, icons, splash, etc.), run:

```bash
npm run prebuild:android
```

## Setup docs

- `docs/DEVELOPMENT-SETUP.md`
- `docs/TDD.md`
- `docs/CICD.md`
- `docs/EXECUTION-PLAN.md`
- `docs/PRINT-STRATEGY.md`
- `docs/TASK-BOARD-MVP-THERMAL.md`
- `docs/MVP-ITERATION-1.md`
- `docs/DEPENDENCY-DECISIONS-2026-03-31.md`
- `docs/SECURITY-REVIEW-2026-03-31.md`
- `docs/RELEASE-CHECKLIST-MVP-THERMAL.md`
- `.maestro/README.md`

## Next implementation slices

1. Session state machine completion and transitions hardening
2. Camera + pipeline modules (`expo-camera` MVP baseline, VisionCamera spike only if needed)
3. Print subsystem (ESC/POS + BLE/Wi-Fi/USB transports)
4. Share subsystem (Worker client + upload queue)
5. Full admin settings surface and persistence
