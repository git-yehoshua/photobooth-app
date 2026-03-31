# Dependency Decisions (2026-03-31)

## Goal

Lock a lean dependency baseline for MVP:
- `capture -> format -> print` on Bluetooth thermal printer.

## Decision Criteria

1. Must directly reduce risk to MVP print path.
2. Must not force unnecessary native complexity early.
3. Must have acceptable maintenance activity and license.
4. Must avoid avoidable recurring cost before MVP gate.

## Decisions

| Dependency | Decision | Why | Weight / Risk | Cost |
| --- | --- | --- | --- | --- |
| `expo-camera` | Keep now | Covers MVP capture flow (permissions, preview, capture) with lowest integration friction. | Included in Expo Go; no extra camera stack required for MVP. | OSS (MIT), no service cost. |
| `react-native-ble-manager` | Add in C3 | Best fit for BLE scan/connect/write for thermal printers in RN/Expo dev builds. | Lightweight package; requires dev build + plugin + runtime permissions. | OSS (Apache-2.0), no service cost. |
| `react-native-mmkv` | Keep now | Fast local settings/session persistence. Already integrated with fallback handling. | Very small package; native module but stable. | OSS (MIT), no service cost. |
| `react-native-vision-camera` | Defer | Powerful and high-performance, but adds native complexity not required for MVP capture baseline. | Requires dev build and extra peer/tooling (`worklets`/plugin flow if advanced usage). | OSS (MIT), no service cost. |
| `@shopify/react-native-skia` | Defer until C2 quality/perf gate | Useful for advanced composition and filters, but should only be added if simpler composition path fails requirements. | Adds binary size overhead and may require NDK setup on Android. | OSS (MIT), no service cost. |
| `react-native-tcp-socket` | Defer post-MVP | Needed for network printer transport (`9100`), not BLE MVP gate. | Small package, but off the MVP critical path. | OSS (MIT), no service cost. |
| `react-native-qrcode-svg` | Defer post-MVP | QR sharing is secondary to print-path release gate. | Needs `react-native-svg`; additional UI dependency only after share work. | OSS (MIT), no service cost. |
| Cloudflare Workers + R2 | Defer post-MVP | Share backend is optional and must not block thermal print delivery. | Introduces external infra and billing controls. | Paid usage after free tier. |
| `ffmpeg-kit-react-native` | Reject for MVP | Not needed for thermal print path; adds legal/runtime complexity. | LGPL-3.0 and heavy native payload risk. | OSS with compliance overhead. |
| `react-native-usb-serial-for-android` | Reject (invalid package) | Registry lookup fails (`npm 404`). | Not installable as named in plan docs. | N/A |
| `react-native-usb-serialport-for-android` / `@fugood/react-native-usb-serialport` | Defer | USB transport is out of MVP scope. Revisit only for post-MVP hardware path. | Requires Android-specific operational support. | OSS, no direct service cost. |

## Practical MVP Baseline (Locked)

1. Camera: `expo-camera`
2. Format pipeline: start simple, add Skia only if output quality/perf fails
3. Thermal transport: `react-native-ble-manager`
4. Local persistence: `react-native-mmkv`
5. No cloud dependency required for MVP release gate

## Promotion Triggers (Defer -> Add)

- VisionCamera:
  - Needed only if `expo-camera` fails required capture quality/performance or required camera controls.
- Skia:
  - Needed only if non-Skia composition cannot meet strip layout correctness/performance.
- Cloudflare stack:
  - Needed when share module is scheduled and print path is already stable.
- TCP/USB transports:
  - Needed when additional printer modes are explicitly in sprint scope.

## Validation Notes

- Package metadata checked on npm registry on `2026-03-31` (`version`, `license`, `modified`, `unpacked size`).
- Decision is aligned to task anti-drift rule: prioritize `capture -> format -> thermal BLE print`.

## Sources

- Expo Camera docs: https://docs.expo.dev/versions/latest/sdk/camera/
- VisionCamera getting started: https://react-native-vision-camera.com/docs/guides/
- VisionCamera frame processors: https://react-native-vision-camera.com/docs/guides/frame-processors
- React Native Skia install/bundle size: https://shopify.github.io/react-native-skia/docs/getting-started/installation/
- BLE Manager install: https://innoveit.github.io/react-native-ble-manager/install/
- BLE Manager Expo usage: https://innoveit.github.io/react-native-ble-manager/expo/
- Cloudflare Workers pricing (includes R2 section): https://developers.cloudflare.com/workers/platform/pricing/
