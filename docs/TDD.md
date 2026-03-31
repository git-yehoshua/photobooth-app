# TDD Setup

## Commands

- Run all tests: `npm test`
- Watch mode: `npm run test:watch`
- CI mode: `npm run test:ci`

## Current test baseline

- `src/modules/session/__tests__/sessionStore.test.ts`
- `src/modules/settings/__tests__/SettingsStore.test.ts`
- `src/modules/print/__tests__/PrintManager.test.ts`
- `src/modules/print/ble/__tests__/chunkWrite.test.ts`
- `src/modules/print/ble/__tests__/selection.test.ts`
- `src/modules/print/thermal/__tests__/compose.test.ts`
- `src/modules/print/thermal/__tests__/dither.test.ts`
- `src/modules/print/thermal/__tests__/raster.test.ts`
- `src/modules/print/thermal/__tests__/escpos.test.ts`

## TDD flow for new features

1. Write a failing test for the behavior first.
2. Implement the smallest code change to pass.
3. Refactor while tests stay green.

## Recommended minimum per module

- Session: state transitions and reset behavior
- Pipeline: deterministic filter/dither/encode output
- Print: transport retry/copy-loop behavior
- Share: queue retry and expiry handling

## Rule of thumb

- New logic path should include a test in the same PR.
