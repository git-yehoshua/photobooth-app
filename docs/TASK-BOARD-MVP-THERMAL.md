# MVP Task Board - Thermal BLE

## 0. Current Progress Snapshot (2026-03-31)

- [x] C0 complete (contracts, transition guards, test IDs)
- [x] C1 mostly complete (`expo-camera`, countdown loop, retake, ordered selection)
- [x] C2 complete for MVP path (compose + dither + ESC/POS + wiring)
- [x] C3 mostly complete (BLE scan/connect/disconnect, retry writes, test print, copy loop)
- [x] C4 complete for guest path (real print submission, progress, retry/skip, reset-to-welcome)
- [~] C5 in progress (Maestro flow files, admin PIN gate, release/security docs done; physical run sign-off pending)

Anti-drift decision:
- Keep all new work tied to `capture -> format -> thermal BLE print` and C5 release readiness.

## 1. Goal Lock

Primary goal:
- Guest flow must complete `capture -> format -> print` on a **Bluetooth thermal printer**.

MVP success statement:
- A guest can finish one session and receive a printed strip from BLE thermal printer with recoverable error handling.

Out of scope for MVP:
- Photo printer mode production implementation.
- Multi-printer advanced routing.
- Vendor-specific photo printer SDK integration.

---

## 2. Working Rules (Anti-Drift)

1. Every task must map to one of these outcomes:
- Capture reliability
- Strip composition correctness
- Thermal BLE print reliability
- Recovery behavior
- Test automation for above

2. Any task not tied to those outcomes moves to post-MVP backlog.

3. No UI polish work is allowed to block print-path tasks.

4. Weekly drift check question:
- Does this task reduce risk to `capture -> format -> thermal BLE print`?

---

## 3. Chunked Execution Plan

## Chunk C0 - Contract Freeze (Day 1)

Task ID: `C0-T1`
- Define `PrintMode`, `PrintJob`, `PrintAdapter` interfaces.
- Owner: Systems.
- Dependency: none.
- Done: print contracts compile and are used by manager skeleton.

Task ID: `C0-T2`
- Freeze session transitions around print states (`STRIP_REVIEW`, `PRINTING`, `SHARING`, `ERROR_PRINT`).
- Owner: FE + Systems.
- Dependency: none.
- Done: transition guards implemented and unit-tested.

Task ID: `C0-T3`
- Add test IDs for all screens/buttons in MVP path.
- Owner: FE + QA.
- Dependency: none.
- Done: selectors stable for automated tests.

Go/No-Go Gate C0:
- Typecheck green.
- Existing tests green.
- Print path contracts stable.

---

## Chunk C1 - Capture and Selection Hardening (Days 2-4)

Task ID: `C1-T1`
- Integrate `expo-camera` permissions + preview on camera screen.
- Owner: Systems.
- Dependency: C0.
- Done: camera preview visible in Expo Go and dev build on Android device.

Task ID: `C1-T1b` (conditional)
- Run VisionCamera spike only if `expo-camera` blocks MVP requirements.
- Owner: Systems.
- Dependency: C1-T1.
- Done: documented decision to stay on `expo-camera` or migrate with measured reason.

Task ID: `C1-T2`
- Implement countdown + shot capture loop with configurable shot count.
- Owner: Systems + FE.
- Dependency: C1-T1.
- Done: captures expected number of photos and stores URIs in order.

Task ID: `C1-T3`
- Implement retake-last and finish-early rules.
- Owner: Systems + FE.
- Dependency: C1-T2.
- Done: rules enforced by session logic with tests.

Task ID: `C1-T4`
- Implement photo selection order behavior in S6.
- Owner: FE.
- Dependency: C1-T2.
- Done: selection order badges and exact-required selection gate.

Task ID: `C1-T5`
- Add unit tests for capture/selection state logic.
- Owner: QA.
- Dependency: C1-T2, C1-T3, C1-T4.
- Done: deterministic state tests pass.

Go/No-Go Gate C1:
- Can produce selected photos deterministically for composition.

---

## Chunk C2 - Thermal Output Pipeline (Days 4-7)

Task ID: `C2-T1`
- Implement strip composition for thermal widths (57mm/80mm target dimensions).
- Owner: Systems.
- Dependency: C1.
- Done: compose returns image output with correct dimensions.

Note:
- Skia is not mandatory at task start. Begin with the lightest composition implementation that passes output correctness.
- Add Skia only when needed for composition quality/performance constraints.

Task ID: `C2-T2`
- Implement dithering with tunable threshold and deterministic output.
- Owner: Systems.
- Dependency: C2-T1.
- Done: unit tests validate bit output shape and consistency.

Task ID: `C2-T3`
- Implement ESC/POS encoder command sequence.
- Owner: Systems.
- Dependency: C2-T2.
- Done: encoded payload structure validated by tests.

Task ID: `C2-T4`
- Wire print pipeline in Printing flow (`compose -> dither -> encode`).
- Owner: Systems + FE.
- Dependency: C2-T1, C2-T2, C2-T3.
- Done: app can produce print payload from selected session photos.

Task ID: `C2-T5`
- Add integration tests for compose-to-encode.
- Owner: QA.
- Dependency: C2-T4.
- Done: integration tests passing in CI.

Go/No-Go Gate C2:
- Thermal payload creation is deterministic and test-covered.

---

## Chunk C3 - BLE Transport and Device Setup (Days 7-10)

Task ID: `C3-T1`
- Implement BLE scanner + connect/disconnect flows in printer setup screen.
- Owner: Systems + FE.
- Dependency: C0.
- Done: operator can select and connect to printer device.

Task ID: `C3-T2`
- Implement chunked BLE write transport with retries.
- Owner: Systems.
- Dependency: C3-T1, C2-T4.
- Done: payload transfer completes on target printer model.

Task ID: `C3-T3`
- Implement `PrinterManager.print(copies)` with copy loop and per-copy delay.
- Owner: Systems.
- Dependency: C3-T2.
- Done: multiple copies print in sequence.

Task ID: `C3-T4`
- Implement test-print from Admin printer setup.
- Owner: FE + Systems.
- Dependency: C3-T2.
- Done: operator can run calibration print.

Task ID: `C3-T5`
- Add transport failure simulation tests.
- Owner: QA.
- Dependency: C3-T2, C3-T3.
- Done: retry and fallback states covered in tests.

Go/No-Go Gate C3:
- Physical BLE thermal print works on target hardware.

---

## Chunk C4 - Guest Print UX and Recovery (Days 10-12)

Task ID: `C4-T1`
- Wire S8 to S9 with real payload submission (remove simulation).
- Owner: FE + Systems.
- Dependency: C2, C3.
- Done: tapping Print now triggers real print path.

Task ID: `C4-T2`
- Implement printing progress states and per-copy status labels.
- Owner: FE.
- Dependency: C4-T1.
- Done: guest sees clear progress steps.

Task ID: `C4-T3`
- Implement print error screen actions: Try again and Skip.
- Owner: FE + Systems.
- Dependency: C4-T1.
- Done: error actions transition correctly and do not dead-end.

Task ID: `C4-T4`
- Validate session reset after Done/timeout paths.
- Owner: FE + QA.
- Dependency: C4-T3.
- Done: no stale session data after reset.

Go/No-Go Gate C4:
- Guest experience from review to printed output is stable and recoverable.

---

## Chunk C5 - QA, Security, and Release Readiness (Days 12-14)

Task ID: `C5-T1`
- Add Maestro flow: welcome -> capture -> select -> finalize -> print -> done.
- Owner: QA.
- Dependency: C4.
- Done: happy-path e2e pass.

Task ID: `C5-T2`
- Add Maestro flow: printer failure -> retry/skip.
- Owner: QA.
- Dependency: C4.
- Done: failure path e2e pass.

Task ID: `C5-T3`
- Security review of session wipe and admin-protected settings.
- Owner: Security.
- Dependency: C4.
- Done: no critical findings.

Task ID: `C5-T4`
- Release checklist and operator setup checklist for BLE printer.
- Owner: Tech Writer + DevOps.
- Dependency: C5-T1, C5-T3.
- Done: docs published and validated by dry run.

Go/No-Go Gate C5 (MVP Release Gate):
- Physical BLE print verified.
- CI green.
- E2E green.
- No critical security findings.

---

## 4. Post-MVP Backlog (Photo Mode)

Task ID: `P2-T1`
- Add Admin print mode selector (`thermal` | `photo`).

Task ID: `P2-T2`
- Implement photo print adapter path with compatibility matrix.

Task ID: `P2-T3`
- Add photo-mode e2e and operator documentation.

Rule:
- Do not start `P2` until `C5` gate is passed.

---

## 5. Drift Review Checklist (Run Every 2-3 PRs)

1. Is this PR on direct MVP path?
2. Does it improve or unblock capture/format/thermal print?
3. Does it include tests for changed logic?
4. Does it avoid pulling photo-mode scope into MVP branch?
5. Is there any hidden native dependency risk not captured in docs?

If any answer is no:
- Re-scope before merge.
