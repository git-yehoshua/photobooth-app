# Maestro Flows

## Flow files

- `flows/mvp-happy-path.yaml`
- `flows/mvp-print-failure-recovery.yaml`

## Run commands

```bash
npm run e2e:maestro:happy
npm run e2e:maestro:failure
```

## Important preconditions

1. Use an Expo development build (BLE setup does not run in plain Expo Go).
   - Flow files currently target Android package `com.yourbooth.app`.
2. For happy path, printer profile must already be configured and test-print verified.
3. For failure-recovery path, apply invalid BLE UUID override in Printer Setup first.
