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

## Reusing in NokoNotes (Drop-In Copy Checklist)

The runtime module is intentionally zero-dependency (zero imports from Line Dry):

1. Copy **`app/src/brand/cervoCraft.ts`** directly into NokoNotes (`src/brand/cervoCraft.ts`).
2. Copy **`app/public/art/brand/*.webp`** (`cervocraft-monogram-ink-gold.webp`, `cervocraft-monogram-ink.webp`, `cervocraft-seal-terracotta.webp`) into NokoNotes' public asset folder at `public/art/brand/`.
3. Import `CERVOCRAFT_BRAND`, `CERVOCRAFT_PALETTE`, `cervoCraftMonogramImg`, and `cervoCraftSealImg` to render matching cold-launch bumpers, `by CervoCraft` sub-brand signatures, and Settings studio colophons.
4. Set NokoNotes' native package identifier to **`com.cervocraft.nokonotes`** and support email to **`cervocraft@gmail.com`**.
