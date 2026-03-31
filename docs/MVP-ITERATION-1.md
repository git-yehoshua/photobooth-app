# MVP Iteration 1 (C0 + Early C1)

## Iteration Objective

Establish stable contracts and state guardrails so implementation can proceed without drift.

Target outcome by end of this iteration:
- Print contracts are frozen and used by a manager skeleton.
- Print-related session transitions are guarded and tested.
- MVP-path UI selectors (`testID`) are available for automation.
- Camera integration kickoff tasks are ready (without full pipeline yet).

---

## Ticket List (First 7)

1. `I1-01` (`C0-T1`)
- Implement print contracts:
  - `PrintMode`
  - `PrintJob`
  - `PrintAdapter`
  - `PreparedPrintJob`
- Add `PrintManager` routing skeleton with adapter registry.
- Acceptance:
  - Type-safe contracts compile.
  - Manager routes by `PrintMode`.
  - Unit tests validate routing + missing-adapter failure.

2. `I1-02` (`C0-T2`)
- Implement session transition guardrails, focusing on print states:
  - `STRIP_REVIEW -> PRINTING`
  - `PRINTING -> SHARING | ERROR_PRINT`
  - `ERROR_PRINT -> PRINTING | SHARING`
- Acceptance:
  - Invalid transitions are blocked.
  - Unit tests validate allowed and blocked transitions.

3. `I1-03` (`C0-T3`)
- Add `testID` support to shared button components.
- Add `testID` values for MVP flow actions (S1-S10 critical buttons).
- Acceptance:
  - Stable selectors available for future Maestro/E2E.

4. `I1-04`
- Add print module barrel exports and folder structure for upcoming adapters:
  - `modules/print/PrintManager.ts`
  - `modules/print/printTypes.ts`
  - `modules/print/adapters/` (placeholder)
- Acceptance:
  - Imports remain stable as module grows.

5. `I1-05`
- Add a no-op thermal adapter placeholder implementing `PrintAdapter`.
- Acceptance:
  - Integration path can be wired without transport logic yet.

6. `I1-06`
- Wire `PrintingScreen` to use `PrintManager` (still mock payload).
- Acceptance:
  - Screen triggers manager path (not just direct local simulation).

7. `I1-07`
- QA harness updates:
  - Add tests for `PrintManager`
  - Extend session tests for transition guards.
- Acceptance:
  - `npm run test:ci` green with new coverage.

---

## Current Status

- [x] `I1-01` done
- [x] `I1-02` done
- [x] `I1-03` done (MVP-path button and selector IDs added)
- [x] `I1-04` done
- [x] `I1-05` done
- [x] `I1-06` done
- [x] `I1-07` done

---

## Non-Goals for Iteration 1

- Real BLE transport
- Real image composition/dither
- Camera frame processing
- Photo mode implementation

---

## Exit Criteria

1. `npm run lint` green
2. `npm run typecheck` green
3. `npm run test:ci` green
4. C0 gate satisfied and ready to start C1 hardware-facing work
