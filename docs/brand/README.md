# CervoCraft — Portable Indie Studio Brand Kit

Canonical studio identity assets for **CervoCraft** (`cervocraft@gmail.com` · *Indie App & Game Studio*), shared across **Line Dry: Nonogram**, **NokoNotes**, and future CervoCraft releases.

---

## Color Palette

| Token | Hex | Usage |
|---|---|---|
| `deepForest` | `#1E352F` | Primary dark studio surface, Google Play Developer header, Forest monogram tile |
| `warmTerracotta` | `#C86B45` | Circular studio seal, Warm Terracotta monogram tile, craft accent |
| `goldenOchre` | `#D99841` | Botanical olive-leaf sprig highlight on dark & parchment surfaces |
| `softCream` | `#F4EFEB` | Light monogram tile, cold-launch bumper backdrop, dark-theme ink |
| `charcoalEspresso` | `#2B2321` | Primary light-theme wordmark & monogram ink |

## Typography

- **Display Serif (`CervoCraft`):** `Fraunces` (fallback: `Georgia, serif`)
- **Clean Sans-Serif (`INDIE APPS & GAMES`, `INDIE STUDIO`):** `Nunito` uppercase with wide tracking (`0.16em–0.22em`)

## Files in `docs/brand/`

| File | Resolution / Format | Intended Use |
|---|---|---|
| `cervocraft-identity-sheet.jpg` | Reference sheet | Original approved CervoCraft visual identity board |
| `cervocraft-monogram-forest.png` | `1024×1024` PNG | Google Play Developer Icon (`512×512`), dark-theme studio avatar |
| `cervocraft-monogram-terracotta.png` | `1024×1024` PNG | Warm studio badge & social avatar |
| `cervocraft-monogram-cream.png` | `1024×1024` PNG | Light-theme studio badge & press kit |
| `cervocraft-monogram-ink-gold.png` | `1024×1024` RGBA PNG | Transparent Charcoal + Golden Ochre crest for parchment/cream launch bumpers |
| `cervocraft-monogram-ink.png` | `1024×1024` RGBA PNG | Transparent Charcoal Espresso crest for `privacy.html` & sub-brand signatures |
| `cervocraft-seal-terracotta.png` | `1024×1024` RGBA PNG | Transparent circular `CERVOCRAFT • INDIE STUDIO •` stamp for Settings footers |
| `cervocraft-play-banner.png` | `1344×756` (`16:9`) PNG | Google Play Developer Profile Header Banner (16:9, ready to scale to `4096×2304`) |

---

## Reusing in Sibling & Future CervoCraft Apps (Drop-In Copy Checklist)

The runtime module is intentionally zero-dependency (zero imports from host app modules) and supports both frontend architectures in the **CervoCraft Architecture Standard** ([`docs/cervocraft-standard.md`](../cervocraft-standard.md)):

### Path A — Vite / TypeScript / Bundled Apps (like Line Dry)
1. Copy **`app/src/brand/cervoCraft.ts`** directly into `src/brand/cervoCraft.ts`.
2. Copy **`app/public/art/brand/*.webp`** (`cervocraft-monogram-ink-gold.webp`, `cervocraft-monogram-ink.webp`, `cervocraft-seal-terracotta.webp`) into `public/art/brand/`.
3. Import `CERVOCRAFT_BRAND`, `CERVOCRAFT_PALETTE`, `cervoCraftMonogramImg`, and `cervoCraftSealImg` for cold-launch bumpers, `by CervoCraft` signatures, and Settings colophons.

### Path B — Zero-Bundler Vanilla JS Apps (like NokoNotes)
1. Mirror the frozen constants (`CERVOCRAFT_BRAND`, `CERVOCRAFT_PALETTE`, `CERVOCRAFT_ASSETS`) in a standalone root **`brand.js`** script loaded early in `index.html`.
2. Copy the 3 lightweight runtime WebPs (~70 KB total) into **`assets/brand/`** (and register them in `prepare-web.js` + `sw.js`).

### Required Identifiers (All Apps)
- Native package / bundle identifier: **`com.cervocraft.<app>`** (e.g. `com.cervocraft.linedry`, `com.cervocraft.nokonotes`).
- Support & privacy contact email: **`cervocraft@gmail.com`**.
