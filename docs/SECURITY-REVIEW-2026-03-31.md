# Security Review - 2026-03-31

Scope: MVP thermal BLE path and operator/admin access.

## Findings summary

- Critical: 0
- High: 0
- Medium: 1
- Low: 2

## Medium findings

1. Admin settings were previously reachable without authentication.
- Impact: unauthorized access to printer and kiosk settings.
- Mitigation implemented:
  - Added `AdminAccess` PIN gate screen before Admin flow.
  - Added temporary lockout after repeated failed attempts.
  - Files:
    - `src/screens/AdminAccessScreen.tsx`
    - `src/modules/security/pinAuth.ts`

## Low findings

1. Default PIN value uses `0000` (known weak default).
- Mitigation implemented:
  - Added Admin PIN settings screen so operator can rotate PIN in-app.
- Remaining recommendation:
  - Force PIN change on first admin unlock in post-MVP hardening.

2. BLE printer profile can be misconfigured manually by operator.
- Recommendation:
  - Add validated profile presets and optional checksum rules by printer model.

## Verified controls

- Session reset after share completion and idle timeout is implemented.
- Printer setup is now surfaced in Welcome/Admin and guest start is gated until configured.
- BLE write path includes retry and timeout protections.

## Residual risks

- BLE transport reliability varies by printer firmware and Android Bluetooth stack.
- Physical-device only paths (camera + BLE print) cannot be fully verified in CI.

## Follow-up actions

1. Add forced PIN change flow on first admin unlock.
2. Add audit log for operator-level setting changes.
3. Add encrypted-at-rest wrapper for sensitive config fields if threat model requires it.
