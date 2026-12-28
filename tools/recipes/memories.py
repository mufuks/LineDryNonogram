"""Six standalone 10x10 figured memory pieces interleaved through Season 1."""

from __future__ import annotations

from tools.grid_utils import derive_solve_mask
from tools.solver import PieceSpec


def _memory_spec(
    piece_id: str,
    order_index: int,
    title: dict[str, str],
    subtitle: dict[str, str],
    hem_ticket: dict[str, str],
    story_label: dict[str, str],
    story_desc: dict[str, str],
    color_grid: list[str],
    dark_keys: set[str],
    overrides: dict[tuple[int, int], str] | None = None,
) -> PieceSpec:
    solve_mask = derive_solve_mask(color_grid, dark_keys, overrides=overrides)
    return PieceSpec(
        id=piece_id,
        season=1,
        order_index=order_index,
        kind="memory",
        category="memory",
        title=title,
        subtitle=subtitle,
        hem_ticket=hem_ticket,
        story_details=[
            {
                "label": story_label,
                "description": story_desc,
                "tiles": [0],
            }
        ],
        color_grid=color_grid,
        solve_mask=solve_mask,
    )


def build_memories() -> list[PieceSpec]:
    """Return all six 10x10 standalone figured memories (mem-01..mem-06)."""
    # mem-01: Open-Air Summer Cinema Ticket (notched stub + inner twin-star frame)
    mem_01_grid = [
        "BBBBBBBBBB",
        "BRRRRRRRRB",
        "BRWWWWWWWB",
        "BBWWRRWWBB",
        "BBWRGGRWBB",
        "BBWRGGRWBB",
        "BBWWRRWWBB",
        "BRWWWWWWWB",
        "BRRRRRRRRB",
        "BBBBBBBBBB",
    ]
    # Anchor ticket notches cleanly so pure line_logic solves 100%
    mem_01 = _memory_spec(
        piece_id="mem-01",
        order_index=2,
        title={"en": "Open-Air Cinema Ticket", "tr": "Yazlık Sinema Bileti"},
        subtitle={"en": "Unripped pocket stub", "tr": "Cebinden çıkan bilet"},
        hem_ticket={
            "en": "Found in a coat pocket; two back-row seats, still unripped.",
            "tr": "Ceket cebinden çıktı; arka sırada yan yana iki koltuk hâlâ yırtılmamış.",
        },
        story_label={"en": "Pocket Stub", "tr": "Cep Hatırası"},
        story_desc={
            "en": "A notched summer cinema ticket left behind in a jacket pocket.",
            "tr": "Ceket cebinde unutulmuş yırtılmamış yazlık sinema bileti.",
        },
        color_grid=mem_01_grid,
        dark_keys={"R", "G"},
    )

    # mem-02: Bent Rooftop TV Antenna & Perched Brick-Red Songbird
    mem_02_grid = [
        "BBBBBBBRBB",
        "BBBBBBPRRB",
        "BBWWWWWWRB",
        "BBBBWBBBBB",
        "BBWWWWWWBB",
        "BBBBWBBBBB",
        "BBBWWWWBBB",
        "BBBBWBBBBB",
        "BDDDDDDDDB",
        "DDDDDDDDDD",
    ]
    mem_02 = _memory_spec(
        piece_id="mem-02",
        order_index=4,
        title={"en": "Rooftop Antenna & Bird", "tr": "Çatı Anteni ve Kuş"},
        subtitle={"en": "Sunday morning nudge", "tr": "Pazar sabahı çatı"},
        hem_ticket={
            "en": "Every Sunday before the match, he climbed to the roof to nudge the antenna left.",
            "tr": "Pazar sabahları maçtan önce çatıya çıkıp anteni sola çevirirdi.",
        },
        story_label={"en": "Rooftop Signal", "tr": "Çatı Anteni"},
        story_desc={
            "en": "An aluminum TV antenna with a small songbird resting on the upper bar.",
            "tr": "Üst çubuğuna küçük bir kuşun konduğu eğik alüminyum çatı anteni.",
        },
        color_grid=mem_02_grid,
        dark_keys={"R", "P", "W", "D"},
    )

    # mem-03: Tulip Tea Glass on Saucer with Rising Steam
    mem_03_grid = [
        "BBBBWBBWBB",
        "BBBWBBWBBB",
        "BBWWWWWWBB",
        "BBBWRRWWBB",
        "BBBRRRRWBB",
        "BBBRRGRRBB",
        "BBBRRRRRBB",
        "BBBWWWWBBB",
        "BGGGGGGGGB",
        "BBBBBBBBBB",
    ]
    mem_03 = _memory_spec(
        piece_id="mem-03",
        order_index=6,
        title={"en": "Tulip Tea Glass", "tr": "İnce Belli Çay"},
        subtitle={"en": "Cooled on the shop stool", "tr": "Taburede soğuyan çay"},
        hem_ticket={
            "en": "Afternoon tea left to cool on the stool outside the shop.",
            "tr": "Dükkânın önündeki taburede unutulup soğuyan öğlen çayı.",
        },
        story_label={"en": "Shopfront Tea", "tr": "Öğlen Çayı"},
        story_desc={
            "en": "Pinched-waist glass on a warm ochre saucer with two wisps of steam.",
            "tr": "Hardal tabakta iki ince buhar çizgisiyle duran ince belli çay bardağı.",
        },
        color_grid=mem_03_grid,
        dark_keys={"W", "R", "G"},
    )

    # mem-04: Sealed Yellowed Envelope with Red Corner Stamp
    mem_04_grid = [
        "BBBBBBBBBB",
        "BggggggggB",
        "BgDggggRRg",
        "BgDDggDRRg",
        "BggDDgDggB",
        "BgggDDDggB",
        "BggDgggDgB",
        "BgDgggggDB",
        "BggggggggB",
        "BBBBBBBBBB",
    ]
    # Note: make crisp 10-char rows with diagonal flap & top-right red stamp
    mem_04_grid = [
        "BBBBBBBBBB",
        "BDDDDDDDDB",
        "BDggggRRDB",
        "BDDggDRRDB",
        "BDgDDgDgDB",
        "BDggDDggDB",
        "BDggggggDB",
        "BDggggggDB",
        "BDDDDDDDDB",
        "BBBBBBBBBB",
    ]
    mem_04 = _memory_spec(
        piece_id="mem-04",
        order_index=8,
        title={"en": "Folded Envelope", "tr": "Katlanmış Mektup Zarfı"},
        subtitle={"en": "Leave upstairs", "tr": "Üst kata bırakılacak"},
        hem_ticket={
            "en": "No street address on the front, just 'Leave upstairs.'",
            "tr": "Üstünde adres yok, sadece 'Üst kata bırakılacak' yazıyor.",
        },
        story_label={"en": "Unaddressed Note", "tr": "Adressiz Zarf"},
        story_desc={
            "en": "A sealed yellowed envelope bearing a red corner stamp.",
            "tr": "Sağ üst köşesinde kırmızı pul duran kapalı sararmış zarf.",
        },
        color_grid=mem_04_grid,
        dark_keys={"D", "R"},
    )

    # mem-05: Single Striped Wool Child's Mitten
    mem_05_grid = [
        "BBBBBBBBBB",
        "BBBWWWWBBB",
        "BBRRRRRRBB",
        "BBRRWWWRBB",
        "BBRRRRRRBB",
        "BWWWRRRWBB",
        "BWWWRRRRBB",
        "BBBRRRRRBB",
        "BBBGGGGGBB",
        "BBBBBBBBBB",
    ]
    mem_05 = _memory_spec(
        piece_id="mem-05",
        order_index=10,
        title={"en": "Striped Mitten", "tr": "Çizgili Çocuk Eldiveni"},
        subtitle={"en": "Missing its match", "tr": "Tek teki kaldı"},
        hem_ticket={
            "en": "One mitten fell out of the quilt cover; its match has been missing for years.",
            "tr": "Tek teki yorganın kılıfından düştü; diğer eşi yıllardır kayıp.",
        },
        story_label={"en": "Single Mitten", "tr": "Tek Eldiven"},
        story_desc={
            "en": "A small striped wool mitten found folded inside the guest quilt.",
            "tr": "Misafir yorganının içinden çıkan tek çizgili yün eldiven.",
        },
        color_grid=mem_05_grid,
        dark_keys={"W", "R", "G"},
    )

    # mem-06: Half-Pulled Corrugated Shop Shutter & Ribbon-Tied Key
    mem_06_grid = [
        "DDDDDDDDDD",
        "BBBBBBBBBB",
        "DDDDDDDDDD",
        "BBBBWWRRBB",
        "BBBWBWRRBB",
        "BBBBWWBBBB",
        "BBBBWBBBBB",
        "BBBBWWWBBB",
        "BBBBWBBBBB",
        "BBBBWWBBBB",
    ]
    mem_06 = _memory_spec(
        piece_id="mem-06",
        order_index=12,
        title={"en": "Shop Shutter & Key", "tr": "Kepenk ve Anahtar"},
        subtitle={"en": "Ready to close", "tr": "Son gün"},
        hem_ticket={
            "en": "Once the last bundle hangs on the roof line, we are ready to pull the shutter down.",
            "tr": "Son bohça da teras ipine asılınca kepengi indirmeye hazırız.",
        },
        story_label={"en": "Closing Key", "tr": "Kepenk Anahtarı"},
        story_desc={
            "en": "Half-pulled corrugated shop shutter with the ribbon-tied shop key below.",
            "tr": "Yarı inik kepenk ve ucunda kırmızı bez bağlı demir dükkân anahtarı.",
        },
        color_grid=mem_06_grid,
        dark_keys={"D", "W", "R"},
    )

    return [mem_01, mem_02, mem_03, mem_04, mem_05, mem_06]
