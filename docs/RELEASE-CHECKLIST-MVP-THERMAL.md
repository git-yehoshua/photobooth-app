# MVP Thermal Release Checklist

Date baseline: 2026-03-31

## A) Build and test gates

- [ ] `npm run lint` passes
- [ ] `npm run typecheck` passes
- [ ] `npm run test:ci` passes
- [ ] `npm run prebuild:android` passes

## B) Operator setup and hardware gates

- [ ] Development build installed on target Android device
- [ ] Bluetooth permissions granted
- [ ] Printer discovered and connected in Admin > Printer Setup
- [ ] Writable service/characteristic detected or manually configured
- [ ] Test print passes from Admin screen

## C) End-to-end flow gates

- [ ] Maestro happy path executed:
  - `.maestro/flows/mvp-happy-path.yaml`
- [ ] Maestro failure recovery executed:
  - `.maestro/flows/mvp-print-failure-recovery.yaml`
- [ ] Manual real-device run confirms guest receives thermal strip

## D) Security and operational gates

- [ ] Admin access requires PIN entry
- [ ] Failed PIN attempts lock out temporarily
- [ ] Operator rotated default PIN in Admin > PIN settings
- [ ] Session reset works after Done and idle timeout
- [ ] No credentials/tokens committed in repo

## E) Sign-off

- [ ] Engineering sign-off
- [ ] QA sign-off
- [ ] Operator dry-run sign-off
- [ ] Release tag created
