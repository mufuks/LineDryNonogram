"""Nine standalone 10x10 figured memory pieces interleaved through Season 1."""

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
    """Return all nine 10x10 standalone figured memories sorted by order_index."""
    # mem-01 (Order 2): Open-Air Summer Cinema Ticket Stub
    mem_01_grid = [
        "BBBBBBBBBB",
        "BBBBBBBBBB",
        "RRRRRRRRRR",
        "RgggggRggR",
        "BRgGGgwgRB",
        "BRgGGgRgRB",
        "RgggggwggR",
        "rrrrrrrrrr",
        "BddddddddB",
        "BBBBBBBBBB",
    ]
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
            "en": "A notched summer cinema ticket with an unripped perforation line left in a jacket pocket.",
            "tr": "Ceket cebinde unutulmuş, yırtma çizgisi hâlâ sağlam yazlık sinema bileti.",
        },
        color_grid=mem_01_grid,
        dark_keys={"R", "r", "G"},
    )

    # mem-02 (Order 4): Bent Rooftop TV Antenna & Perched Songbird (clean right sky margin)
    mem_02_grid = [
        "BBBBBRRBBB",
        "BBBBGRPRrB",
        "BWWWWWWBBB",
        "BBBBWBBBBB",
        "BBWWWWWWBB",
        "BBBBWBBBBB",
        "BBBWWWWBBB",
        "BBBBWBBBBB",
        "BbDDDDDDbB",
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
            "en": "An aluminum rooftop TV antenna with a red-breasted songbird perched on the upper bar.",
            "tr": "Üst çubuğuna kızıl göğüslü küçük bir kuşun konduğu alüminyum çatı anteni.",
        },
        color_grid=mem_02_grid,
        dark_keys={"R", "r", "P", "G", "W", "D"},
    )

    # mem-03 (Order 6): Iconic Pinched-Waist Turkish Tulip Tea Glass (hollow glass rim + true hourglass + saucer gap!)
    mem_03_grid = [
        "BBBBBWBBBB",
        "BBBBWBBBBB",
        "BBWWWWWWBB",
        "BBWbbbbWBB",
        "BBBWRRWBBB",
        "BBWRRRRWBB",
        "BBBWWWWBBB",
        "BBBBBBBBBB",
        "BGGGGGGGGB",
        "BBooooooBB",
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
            "en": "Pinched-waist glass on a warm ochre saucer with curling steam and clear upper rim.",
            "tr": "Hardal tabakta ince belli kıvrımı ve buharıyla duran çay bardağı.",
        },
        color_grid=mem_03_grid,
        dark_keys={"W", "R", "G"},
    )

    # mem-04 (Order 8): Pure Symmetric Sealed Yellowed Envelope with Crisp V-Flap & Centered Crimson Wax Seal
    mem_04_grid = [
        "BBBBBBBBBB",
        "dddddddddd",
        "dggggggggd",
        "ddggggggdd",
        "dgdgRRgdgd",
        "dggdRRdggd",
        "dgggRRgggd",
        "dwwwwwwwwd",
        "dddddddddd",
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
            "en": "A sealed yellowed envelope with a crisp folded V-flap and centered crimson wax seal.",
            "tr": "Üçgen kapaklı ve ortasında kırmızı mührü duran kapalı sararmış zarf.",
        },
        color_grid=mem_04_grid,
        dark_keys={"d", "R"},
    )

    # mem-07 (Order 10 — NEW): Horizontal Chamfered Laundry Bundle Tag with Top-Left Brass Safety Pin (zero padlock/A!)
    mem_07_grid = [
        "BGGGBBBBBB",
        "BGoGBBBBBB",
        "BBGWWWWWWB",
        "BWggggggWB",
        "WgGgRRRgWB",
        "WgGgRRggWB",
        "BWggggggWB",
        "BBWWWWWWWB",
        "BBBddddddB",
        "BBBBBBBBBB",
    ]
    mem_07 = _memory_spec(
        piece_id="mem-07",
        order_index=10,
        title={"en": "Brass Laundry Pin & Tag", "tr": "Çengelli İğneli Künye"},
        subtitle={"en": "Numbered bundle tag", "tr": "Bohça numara kâğıdı"},
        hem_ticket={
            "en": "A faded paper number pinned to every bundle's hem with a brass safety pin.",
            "tr": "Her bohçanın ucuna çengelli iğneyle tutturulmuş soluk numara kâğıdı.",
        },
        story_label={"en": "Bundle Tag", "tr": "Çamaşır Künyesi"},
        story_desc={
            "en": "A brass safety pin clipped through the eyelet of a chamfered cotton laundry number tag.",
            "tr": "Sarı pirinç çengelli iğneye takılı köşeli bez çamaşır numara etiketi.",
        },
        color_grid=mem_07_grid,
        dark_keys={"G", "W", "R"},
    )

    # mem-08 (Order 12 — NEW): Wooden Embroidery Hoop with Centered Rosebud & Tucked Threaded Needle
    mem_08_grid = [
        "BBBBGGBBBb",
        "BBBFooFBbR",
        "BBFFWWFFBB",
        "BFWWRRWWFB",
        "BFWPRRPWFB",
        "BFWSRRSWFB",
        "BFWWSSWWFB",
        "BBFFwwFFBB",
        "BBBFFFFBBB",
        "BBBBddBBBB",
    ]
    mem_08 = _memory_spec(
        piece_id="mem-08",
        order_index=12,
        title={"en": "Wooden Embroidery Hoop", "tr": "Ahşap Nakış Kasnağı"},
        subtitle={"en": "Needle tucked in the rim", "tr": "Kenarına batılı iğne"},
        hem_ticket={
            "en": "The needle was still tucked right into the rim of the wooden hoop.",
            "tr": "İğne hâlâ kasnağın kenarına batılı duruyordu.",
        },
        story_label={"en": "Tension Hoop", "tr": "Nakış Kasnağı"},
        story_desc={
            "en": "A round wooden embroidery hoop with a brass screw, tucked needle, and stitched crimson rosebud.",
            "tr": "Pirinç vidalı, kenarına iğnesi batılı ahşap kasnak içinde işlenmiş kırmızı gül motifi.",
        },
        color_grid=mem_08_grid,
        dark_keys={"G", "o", "F", "R", "P", "S", "b"},
    )

    # mem-05 (Order 14): Fair-Isle Knitted Wool Child's Mitten (staggered diagonal stitches + straight attached ribbed cuff!)
    mem_05_grid = [
        "BBBBBBBBBB",
        "BBBBRRRBBB",
        "BBBRRWRRBB",
        "BBRBRRRRBB",
        "BBRRRRWRBB",
        "BBBRWWRrBB",
        "BBBRRRRrBB",
        "BBBGWWGGBB",
        "BBBGoGoGBB",
        "BBBGGGGGBB",
    ]
    mem_05 = _memory_spec(
        piece_id="mem-05",
        order_index=14,
        title={"en": "Striped Mitten", "tr": "Çizgili Çocuk Eldiveni"},
        subtitle={"en": "Missing its match", "tr": "Tek teki kaldı"},
        hem_ticket={
            "en": "One mitten fell out of the quilt cover; its match has been missing for years.",
            "tr": "Tek teki yorganın kılıfından düştü; diğer eşi yıllardır kayıp.",
        },
        story_label={"en": "Single Mitten", "tr": "Tek Eldiven"},
        story_desc={
            "en": "A small Fair-Isle knitted wool mitten with ribbed ochre cuff found inside the guest quilt.",
            "tr": "Misafir yorganının içinden çıkan hardal bilekli tek desenli yün eldiven.",
        },
        color_grid=mem_05_grid,
        dark_keys={"R", "r", "G"},
    )

    # mem-09 (Order 16 — NEW): Iconic Blooming Geranium in Hollow-Tapered (8->6->4) Terracotta Clay Pot
    mem_09_grid = [
        "BBBPRRPBBB",
        "BBPRRRPRBB",
        "BSSSBsSSBB",
        "BBBBsSBBBB",
        "BtCCCCCCrB",
        "BBtCCCCrBB",
        "BBtCCCCrBB",
        "BBBtCCrBBB",
        "BBBrrrrBBB",
        "BBBddddBBB",
    ]
    mem_09_overrides = {(x, 4): "1" for x in range(1, 9)}
    mem_09_overrides.update({(x, 5): "0" for x in range(3, 7)})
    mem_09_overrides.update({(x, 6): "0" for x in range(3, 7)})
    mem_09_overrides.update({(x, 7): "0" for x in range(4, 6)})
    mem_09 = _memory_spec(
        piece_id="mem-09",
        order_index=16,
        title={"en": "Geranium Flowerpot", "tr": "Sardunya Saksısı"},
        subtitle={"en": "Tough against rooftop wind", "tr": "Rüzgâra dayanan tek saksı"},
        hem_ticket={
            "en": "The only flowerpot tough enough to survive the rooftop wind.",
            "tr": "Teras duvarında rüzgâra dayanabilen tek saksı.",
        },
        story_label={"en": "Terracotta Geranium", "tr": "Teras Sardunyası"},
        story_desc={
            "en": "A tapered terracotta clay pot holding sage leaves and a crimson geranium bloom.",
            "tr": "Kırmızı toprak saksıda yeşil yaprakları ve kızıl çiçeğiyle teras sardunyası.",
        },
        color_grid=mem_09_grid,
        dark_keys={"R", "P", "S", "t", "C", "r"},
        overrides=mem_09_overrides,
    )

    # mem-06 (Order 18 — Season 1 Finale): Half-Pulled Corrugated Shop Shutter & Clean Antique Key with Detached Crimson Ribbon
    mem_06_grid = [
        "DDDDDDDDDD",
        "bbbbbbbbbb",
        "DDwwwwwwDD",
        "BBBBBBBBBB",
        "BBWWWBBBBB",
        "BBWBWBBPRB",
        "BBWWWBBBRB",
        "BBBWBBBBBB",
        "BBBWWWBBBB",
        "BBBWWBBBBB",
    ]
    mem_06 = _memory_spec(
        piece_id="mem-06",
        order_index=18,
        title={"en": "Shop Shutter & Key", "tr": "Kepenk ve Anahtar"},
        subtitle={"en": "Ready to close", "tr": "Son gün"},
        hem_ticket={
            "en": "Once the last bundle hangs on the roof line, we are ready to pull the shutter down.",
            "tr": "Son bohça da teras ipine asılınca kepengi indirmeye hazırız.",
        },
        story_label={"en": "Closing Key", "tr": "Kepenk Anahtarı"},
        story_desc={
            "en": "Half-pulled corrugated metal shop shutter with the ribbon-tied iron shop key below.",
            "tr": "Yarı inik oluklu kepenk ve altında kırmızı bez bağlı demir dükkân anahtarı.",
        },
        color_grid=mem_06_grid,
        dark_keys={"D", "W", "w", "R", "P"},
    )

    return sorted(
        [mem_01, mem_02, mem_03, mem_04, mem_07, mem_08, mem_05, mem_09, mem_06],
        key=lambda s: s.order_index,
    )
