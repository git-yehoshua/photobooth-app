# Photobooth App Execution Plan

## 1. Planning Goal

Build from the current template UI into a production-ready, offline-first photobooth kiosk app, with:

- Stable guest flow (S1-S10)
- Admin/operator flow (S11-S12)
- On-device camera + image pipeline + dual print architecture
- Optional cloud share (R2 + Worker)
- TDD and CI/CD gates from day one

This plan is intentionally implementation-first and task-oriented so it can be executed directly.

Print release policy:
- Product direction: dual mode (`thermal` + `photo`)
- MVP release gate: **thermal BLE only**
- Photo mode: post-MVP phase under strict compatibility scope

---

## 2. Current State Snapshot

- Expo TypeScript project initialized (SDK 54 baseline)
- Navigation and screen scaffolds in place for all major screens
- Session and settings stores scaffolded
- Initial Jest + ESLint + CI workflow present
- UI template direction already visible and aligned with product docs

Main gap now: implementation depth and integration of native-heavy modules (camera, BLE, print).

---

## 3. Critical Technical Constraints (Research-Backed)

- Expo SDK 54 baseline maps to RN `0.81`, React `19.1.0`, RN Web `0.21.0`.
- SDK 54 is the last Expo SDK where New Architecture can be disabled; Expo Go supports New Architecture.
- `expo-camera` is included in Expo Go and is sufficient for MVP capture flow (`takePictureAsync` + permissions + front/back switching).
- VisionCamera in Expo requires dev build and plugin config, then prebuild/build.
- React Native Skia is compatible with RN `>=0.79` and React `>=19`; Android may require NDK and adds app size overhead (about 4 MB Android / 6 MB iOS).
- `react-native-ble-manager` supports RN `0.76+` on New Architecture and supports Expo via dev build + plugin.
- Cloudflare R2 presigned URLs are valid for `GET/PUT/HEAD/DELETE`, and should use short expiries + content-type restrictions.
- Maestro supports React Native strongly and recommends stable `testID` selectors; Expo Go behavior differs from standalone launch behavior.

---

## 4. Team / Agent Assignments

## 4.1 Agent Roster

1. Orchestrator Agent
- Owns sequencing, dependency gates, merge coordination, release checklist.

2. Researcher Agent
- Owns official-doc validation for risky integrations (camera, BLE, print, cloud, CI tooling).
- Produces decision notes and implementation constraints.

3. Frontend Agent
- Owns guest/admin screens, component library, motion, accessibility, i18n integration.

4. Systems Agent
- Owns camera capture, filter pipeline, strip composition, dithering, ESC/POS encoding, printer transports.

5. Backend/Share Agent
- Owns Worker API, R2 upload flow, short-link logic, mobile upload queue and share manager.

6. Mobile DevOps Agent
- Owns Android/iOS native setup, build profiles, environment management, CI build infra.

7. QA Agent
- Owns unit/integration/e2e strategy and implementation.

8. Security Agent
- Owns PIN hashing, session wipe guarantees, secret handling and pre-release audit.

9. Tech Writer Agent
- Owns setup docs, operator guide, runbooks, and release notes.

## 4.2 Ownership Boundaries

- FE: `src/screens`, `src/components`, `src/app`, `src/i18n`
- Systems: `src/modules/camera`, `src/modules/pipeline`, `src/modules/print`
- Backend/Share: `worker`, `src/modules/share`, `src/modules/payment`
- DevOps: `android`, `ios`, `app.json/app.config`, `eas.json`, workflows
- QA: `src/**/__tests__`, `e2e`, `.maestro`
- Security: `src/modules/security`, security checks across all modules

---

## 5. Delivery Workflow

## 5.1 Branching

- `main`: protected
- `feature/<area>-<task-id>` per task
- Short-lived PRs (1 task or tightly coupled task bundle)

## 5.2 PR Gates (required)

1. Lint passes
2. Typecheck passes
3. Unit tests pass
4. Prebuild sync check passes
5. For feature-complete slices: emulator smoke + screenshot evidence

## 5.3 Definition of Done (per task)

- Acceptance criteria met
- Tests added/updated
- i18n keys used (no hardcoded guest strings)
- No TypeScript any-leaks in new code
- Docs updated if behavior/config changed

---

## 6. Phase Plan

## Phase 0 - Foundation Lock (1-2 days)

Goal: remove setup uncertainty and lock conventions.

Tasks:
1. Define shared contract files as source of truth.
2. Finalize screen navigation state contracts.
3. Add testID policy and i18n key naming conventions.
4. Finalize CI workflows and EAS profile strategy.

Exit criteria:
- Team can implement in parallel without contract churn.

## Phase 1 - Guest Setup Flow Production (2-3 days)

Scope: S1-S4 (Welcome, Layout, Quantity, Payment) done to near-production behavior.

Tasks:
1. Implement exact UI polish from template specs.
2. Enforce session transitions: `IDLE -> LAYOUT -> QUANTITY -> PAYMENT`.
3. Implement payment timeout and manual operator confirmation path.
4. Add unit tests for setup transitions and payment timeout logic.

Exit criteria:
- Guest can reliably move from S1 to S5 with realistic behavior.

## Phase 2 - Capture and Selection (3-4 days)

Scope: S5-S7 base behavior.

Tasks:
1. Integrate `expo-camera` permissions + camera view + countdown.
2. Implement shot capture sequence with retake-last/finish-early rules.
3. Implement S6 ordered selection logic and lightbox behavior.
4. Implement S7 filter and frame selection state with preview placeholders.
5. Add tests for capture/selection state logic.

Exit criteria:
- Session produces deterministic selected-photo set ready for strip composition.

## Phase 3 - Image + Print Pipeline (4-6 days)

Scope: composition to physical print.

Tasks:
1. Implement filter engine presets.
2. Implement strip composer for all layouts.
3. Implement ditherer and ESC/POS encoder.
4. Implement `PrinterManager` and BLE/WiFi transport execution path.
5. Wire S8-S9 to real pipeline and error/retry states.
6. Add golden tests for dither/encode output shape.

Exit criteria:
- Real BLE thermal printer receives and prints composed strips in test environment.

## Phase 4 - Share + Queue + Admin Expansion (3-4 days)

Scope: S10 and admin depth.

Tasks:
1. Build Worker endpoints (`presign`, `confirm`, redirect).
2. Implement UploadQueue with retry/backoff/expiry.
3. Wire Share screen online/offline states and done/reset behavior.
4. Expand Admin S11/S12 groups to full settings map.
5. Add tests for queue behavior and settings persistence.

Exit criteria:
- Print flow unaffected by network state; share recovers when online returns.

## Phase 5 - Hardening and Release Prep (2-3 days)

Scope: quality, security, and release confidence.

Tasks:
1. Implement Maestro happy-path and key failure-path flows.
2. Security pass: PIN hashing, session wipe verification, secrets scan.
3. Crash and timeout scenario tests.
4. Release checklist + operator runbook.

Exit criteria:
- MVP candidate build signed off by QA + Security.

## Phase 6 - Photo Print Mode (Post-MVP, 3-5 days)

Scope: secondary print mode enablement.

Tasks:
1. Add `PrintMode` routing (`thermal` | `photo`) in print manager.
2. Implement photo print adapter and color output profile path.
3. Add Admin print mode selector and compatibility warnings.
4. Add mode-specific error handling and operator guidance.
5. Validate at least one supported photo printer path.

Exit criteria:
- Color photo printing works for one approved printer setup without impacting thermal mode.

---

## 7. Task Backlog (Executable)

## Epic A - Productized UI

- A1: Replace placeholder cards with final visual components for S1-S4.
- A2: Add animation layer (countdown pulse, progress fill, transitions).
- A3: Add accessibility labels and touch target checks.
- A4: Add i18n coverage audit for all guest/admin strings.

## Epic B - Session Orchestration

- B1: Enforce legal state transitions only.
- B2: Add idle warning overlay + auto-reset behavior.
- B3: Add session wipe utility and integrate on all reset exits.

## Epic C - Camera + Pipeline

- C1: `expo-camera` module integration and permission flow (MVP baseline).
- C2: Capture sequence controller (timers and rules).
- C3: Filter matrices + frame overlay + composition export.
- C4: Dither and ESC/POS binary encoding.
- C5: VisionCamera spike (post-MVP or only if MVP camera blockers are found).

## Epic D - Printing

- D1: BLE transport implementation and chunked writes.
- D2: TCP transport to `9100`.
- D3: Copy loop and retry behavior.
- D4: Printer setup validation + test print command.
- D5: Print mode router abstraction for `thermal` and `photo`.
- D6: Photo mode adapter (post-MVP), with compatibility guardrails.

## Epic E - Sharing + Backend

- E1: Worker scaffold + routing + contracts.
- E2: Presigned URL generation and upload confirmation.
- E3: Short link redirect endpoint.
- E4: Mobile queue persistence and retries.

## Epic F - Test Automation

- F1: Session store unit test expansion (full transition matrix).
- F2: Pipeline unit tests (matrix, dither bits, esc/pos bytes).
- F3: Integration tests for compose->print handoff.
- F4: Maestro flows for guest happy path + printer error recovery + idle reset.

## Epic G - Security + Ops

- G1: PIN hash and lockout implementation.
- G2: Verify session data deletion paths.
- G3: Environment and secret policy (`EXPO_TOKEN`, Worker secrets).
- G4: Release smoke checklist and rollback plan.

---

## 8. TDD Workflow (Applied)

1. Write failing test for behavior contract.
2. Implement minimal logic.
3. Refactor with tests still green.
4. Add regression test for any bug fixed during QA.

Test pyramid target:

- Unit: 70%
- Integration: 20%
- E2E (Maestro): 10%

Critical mandatory tests:

- Session transitions and reset
- Payment timeout/cancel
- Photo selection order rules
- Dither + ESC/POS encoding correctness
- Upload queue retry/expiry

---

## 9. CI/CD Workflow

## 9.1 CI (GitHub Actions)

On PR and push:

1. `npm ci`
2. `npm run lint`
3. `npm run typecheck`
4. `npm run test:ci`
5. `npm run prebuild:android`

## 9.2 CD

- Manual Android pipeline via workflow dispatch + EAS profile
- Add optional PR preview updates via Expo GitHub Action if review-on-device becomes frequent

---

## 10. Risk Register

1. Native integration instability (camera/BLE/Skia)
- Mitigation: isolate in dedicated modules + integration test device matrix.

2. Printer model variance
- Mitigation: transport abstraction + calibration print + fallback config UI.

2b. Photo printer ecosystem fragmentation
- Mitigation: post-MVP phase and explicit supported-printer list before rollout.

3. Timing flakiness in capture/payment/idle
- Mitigation: centralized timer service + deterministic tests.

4. UI regression from rapid parallel work
- Mitigation: screenshot baseline checks for key screens.

5. Secret leakage in CI
- Mitigation: required secret policy and restricted environment usage.

---

## 11. Execution Order Recommendation (Start Next)

1. Finalize S1-S4 production behavior (Phase 1 complete).
2. Implement session transition guardrails + tests.
3. Integrate `expo-camera` (permissions + preview + capture flow).
4. Implement print pipeline core (compose/dither/encode) with deterministic tests.
5. Integrate transport and printer setup screen behavior.
6. Add share backend and queue flow.
7. After MVP signoff, run VisionCamera upgrade spike and then start photo mode phase.

This order minimizes blocked work and gives early end-to-end confidence.

Task board reference:
- See `docs/TASK-BOARD-MVP-THERMAL.md` for chunk-level MVP execution tasks and gates.
