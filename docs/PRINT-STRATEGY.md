# Print Strategy (Dual-Mode, MVP-First)

## 1. Decision Summary

We will support **both print modes** in product direction:

1. `thermal` mode (receipt-style strips via ESC/POS)
2. `photo` mode (full-color photo prints via OS print stack / compatible network printers)

For **MVP release**, only `thermal` over **Bluetooth BLE** is mandatory.

---

## 2. Product Goal by Mode

## 2.1 Thermal Mode (MVP)

Goal:
- Capture -> compose strip -> print physically on BLE thermal printer in one flow.

Why first:
- Directly aligned with BRD/PRD and current architecture.
- Lower integration uncertainty than full photo-printer driver matrix.
- Works offline and keeps kiosk loop tight.

## 2.2 Photo Mode (Post-MVP but planned now)

Goal:
- Reuse same capture + layout UX, then route output to color photo printers.

Why second:
- Printer ecosystem is fragmented (AirPrint/Mopria/vendor SDK paths).
- Requires additional capability modeling and printer profile handling.

---

## 3. Scope Boundaries

## 3.1 MVP In Scope

- Thermal print pipeline:
  - Skia composition
  - Dithering
  - ESC/POS encode
  - BLE transport
- Admin printer setup for BLE thermal only
- Print error handling + retry/skip UX
- Automated tests for thermal pipeline and transport logic

## 3.2 MVP Out of Scope

- Direct native vendor SDK integration for photo printers
- USB photo printer drivers
- Photo print color calibration UI

## 3.3 Post-MVP In Scope

- Photo print mode toggle in admin
- Photo output profile pipeline
- System print sheet integration and printer targeting
- Optional vendor gateway route (if hardware chosen requires it)

---

## 4. Architecture for Dual Mode

## 4.1 Core Contract

Define one print contract with mode-specific adapters:

```ts
type PrintMode = 'thermal' | 'photo';

interface PrintJob {
  mode: PrintMode;
  copies: number;
  layout: LayoutType;
  sourceUris: string[];
}

interface PrintAdapter {
  canHandle(mode: PrintMode): boolean;
  prepare(job: PrintJob): Promise<PreparedJob>;
  print(prepared: PreparedJob): Promise<void>;
}
```

## 4.2 Mode Pipelines

Thermal:
- Compose strip -> grayscale/dither -> ESC/POS -> BLE write.

Photo:
- Compose high-resolution color output -> export image/PDF -> OS print path (or vendor path).

Key point:
- Shared front-half pipeline (selection/layout/composition inputs), split only at output encoding/transport.

---

## 5. Task Plan (Print-focused)

## Phase P1 - Thermal MVP (blocking release)

1. Implement `PrintMode` enum + print manager routing.
2. Implement thermal adapter end-to-end:
   - composer output sizing for thermal widths
   - ditherer
   - ESC/POS encoder
   - BLE transport
3. Admin setup: BLE scan/connect/test print.
4. Printing screen: progress + failure recovery.
5. Tests:
   - unit: dither + esc/pos byte shape
   - integration: compose->encode->adapter
   - e2e: guest flow up to printed success path (mock hardware in CI)

Acceptance gate:
- Physical BLE thermal print succeeds reliably on target device + chosen printer model.

## Phase P2 - Photo Mode Enablement (post-MVP)

1. Add admin print mode selector (`thermal`/`photo`).
2. Add photo adapter:
   - color output profile
   - print surface integration path (OS print first)
3. Add printer capability profile model (paper sizes, margins, dpi hints).
4. Add UX for printer unavailable / unsupported profile.
5. Add tests and smoke checklist for photo mode.

Acceptance gate:
- Full-color print works for at least one validated photo printer path.

---

## 6. Agent Assignment for Print Work

1. Systems Agent
- Owns thermal adapter, encoding, transport, mode router core.

2. Frontend Agent
- Owns print-mode UI states, printing screen behavior, admin mode settings.

3. Mobile DevOps Agent
- Owns native permissions, BLE plugin config, dev build reliability.

4. QA Agent
- Owns print-focused unit/integration/e2e test matrix.

5. Researcher Agent
- Owns official-doc validation for photo-mode integration path before P2 execution.

6. Orchestrator Agent
- Owns phase gate decision and release signoff for thermal MVP.

---

## 7. Test Strategy for Print

## Thermal (MVP mandatory)

- Unit:
  - bit-packing correctness
  - command sequence correctness
  - chunking logic for BLE payload writes
- Integration:
  - compose output dimensions -> dither -> encode
  - retry behavior on simulated disconnect
- E2E:
  - happy path to print success state
  - printer error -> retry/skip branch

## Photo (post-MVP)

- Unit:
  - profile and mode routing
- Integration:
  - export output for color pipeline
- Manual validation:
  - device/printer compatibility matrix pass

---

## 8. Risks and Mitigations

1. Thermal quality mismatch on real paper
- Mitigation: threshold tuning and calibration test print.

2. BLE instability across low-cost printer models
- Mitigation: connection watchdog + retries + operator recovery UI.

3. Photo printer ecosystem fragmentation
- Mitigation: start with one supported path and a strict compatibility list.

4. Scope creep delaying MVP
- Mitigation: hard release gate = thermal BLE only.

---

## 9. Release Gates

## MVP Gate (must pass)

- Thermal BLE print from guest flow works on target hardware.
- Print retry flow works.
- No blocker in session reset after print.
- Required test suite green in CI.

## Post-MVP Photo Gate

- At least one validated photo printer path
- Documented compatibility and operator setup
- Separate rollback path if photo mode fails in field

---

## 10. Recommendation

Proceed immediately with:

1. Thermal BLE pipeline completion (MVP target).
2. Dual-mode architecture hooks now (`PrintMode`, adapter interface) so photo mode can be added without rewrite.
3. Photo mode execution only after thermal MVP gate is passed.
