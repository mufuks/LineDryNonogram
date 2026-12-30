# Security & Privacy Policy

## Offline-First Architecture

**Line Dry: Nonogram** by **CervoCraft** (`com.cervocraft.linedry`) is designed as an **offline-first** game with a minimal attack surface:

- **No user accounts or login:** No usernames, passwords, emails, or custom backend servers exist.
- **Local-only save data:** Puzzle progress, settings, and Flawless badges are stored exclusively on the user's device via Capacitor `Preferences` / `localStorage`.
- **Optional Rewarded Ads & Consent:** Optional rewarded video ads are served solely through Google AdMob (`@capacitor-community/admob`) with Google **User Messaging Platform (UMP)** GDPR consent integration for EEA/UK users (`Settings → Ad Privacy Options`).
- **No Hardcoded Secrets:** Release keystores, signing passwords, and production AdMob IDs are never committed to source control; they are injected exclusively at build time via environment variables or GitHub Actions Secrets.
- **Release Hardening:** Settings Debug Tools are gated behind `import.meta.env.DEV || LineDryNative.isDebugBuild()` (`ApplicationInfo.FLAG_DEBUGGABLE`) and are completely inaccessible in signed release builds.

For end-user privacy details (English, Turkish, German), see [`docs/privacy.html`](docs/privacy.html).

---

## Supported Versions

Security fixes are applied to the latest commit on `master` and included in the next release build.

| Version | Supported |
|---|---|
| `0.4.x` / `master` | Yes |
| `< 0.4.0` | No |

---

## Reporting a Vulnerability

If you discover a security issue (such as unsafe WebView handling, accidental credential exposure, or a dependency vulnerability), please **do not** open a public issue with exploit details.

Instead, report it privately via email at **[cervocraft@gmail.com](mailto:cervocraft@gmail.com)** or via **GitHub Security Advisories** (`Security → Advisories → Report a vulnerability`) on [`mufuks/LineDryNonogram`](https://github.com/mufuks/LineDryNonogram/security/advisories). Please include steps to reproduce and affected files so we can investigate and patch promptly.
