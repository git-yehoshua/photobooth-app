# CI/CD Setup

## CI workflow

File: `.github/workflows/ci.yml`

Runs on PR and push to `main`:

1. `npm ci`
2. `npm run lint:check`
3. `npm run typecheck`
4. `npm run test:ci`
5. `npm run prebuild:android`

## CD workflow (Android)

File: `.github/workflows/cd-android.yml`

Manual trigger (`workflow_dispatch`) with profile input:

- `development`
- `preview`
- `production`

It runs CI checks, then triggers EAS Android build:

```bash
npx eas-cli build --platform android --profile <profile> --non-interactive --no-wait
```

## Required GitHub secret

- `EXPO_TOKEN` (from Expo account access token)

Without this secret, CD job is skipped safely.

## E2E flows (Maestro)

Manual E2E flow files are included for MVP gates:

- `.maestro/flows/mvp-happy-path.yaml`
- `.maestro/flows/mvp-print-failure-recovery.yaml`

Run locally on a real device or emulator with dev build:

```bash
npm run e2e:maestro:happy
npm run e2e:maestro:failure
```
