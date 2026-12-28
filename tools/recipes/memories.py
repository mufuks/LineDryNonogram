"""Nineteen standalone 10x10 figured memory pieces paced 2-small-per-giant + closing finale in Season 1."""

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
    """Return all nineteen 10x10 standalone figured memories sorted by order_index."""
    # mem-10 (Order 1): Wooden Clothespin clipped directly onto the clothesline wire
    mem_10_grid = [
        "BBBBBBBBBB",
        "BBBFFBFFBB",
        "BBBFFBFFBB",
        "BBBFoBoFBB",
        "BBBGGGGGBB",
        "BBBFooBFBB",
        "BBBFfBfFBB",
        "wwwFFfFFww",
        "BBBBFFBBBB",
        "BBBBBBBBBB",
    ]
    mem_10 = _memory_spec(
        piece_id="mem-10",
        order_index=1,
        title={"en": "Wooden Clothespin", "tr": "Ahşap Mandal"},
        subtitle={"en": "First peg on the morning line", "tr": "Sabah ipinin ilk mandalı"},
        hem_ticket={
            "en": "Smoothed by ten summers of sun and salt breeze; always the first peg clipped on the wire.",
            "tr": "On yazın güneşiyle pürüzsüzleşmiş; sabah ipe her zaman ilk takılan ahşap mandal.",
        },
        story_label={"en": "Morning Peg", "tr": "İlk Mandal"},
        story_desc={
            "en": "A sun-worn split-wood clothespin with a brass spring clipped onto the rooftop wire.",
            "tr": "Pirinç yaylı, çatı ipine tutunmuş güneşten rengi açılmış ahşap çamaşır mandalı.",
        },
        color_grid=mem_10_grid,
        dark_keys={"F", "f", "G", "o", "w"},
    )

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

    # mem-11 (Order 4): Olive Oil Soap Bar on warm cream cloth with floating soap bubbles
    mem_11_grid = [
        "wwwwwwbwww",
        "wwwwwbWbww",
        "wwwwwwwwbw",
        "wwSSSSSSww",
        "wSSSWWSSSw",
        "wSSWWSSSSw",
        "wSssssssSw",
        "wssssssssw",
        "wwddddddww",
        "wwwwwwwwww",
    ]
    mem_11 = _memory_spec(
        piece_id="mem-11",
        order_index=4,
        title={"en": "Olive Oil Soap Bar", "tr": "Zeytinyağlı Kalıp Sabun"},
        subtitle={"en": "Laurel-stamped wash cake", "tr": "Defne damgalı yeşil sabun"},
        hem_ticket={
            "en": "Hand-cut olive soap stacked by the wash basin; its laurel scent lingers in every weave.",
            "tr": "Yıkama teknesinin kenarına dizili zeytinyağlı kalıp sabun; defne kokusu her dokumada kalır.",
        },
        story_label={"en": "Laurel Stamp", "tr": "Defne Damgası"},
        story_desc={
            "en": "A green hand-cut olive-oil soap bar resting on pale linen with pearly floating bubbles.",
            "tr": "Açık keten bez üstünde inci köpükleriyle duran geleneksel yeşil zeytinyağlı sabun.",
        },
        color_grid=mem_11_grid,
        dark_keys={"S", "s", "d", "b"},
    )

    # mem-12 (Order 5): Ball of Ginger Yarn
    mem_12_grid = [
        "BBBBBBBBBB",
        "BBBtCCCBBB",
        "BBtCcCCCBB",
        "BtCcCCcCCB",
        "BCCCcCCcCB",
        "BCcCCCcCCB",
        "BBCCcCCCBB",
        "BBBCCCCcBB",
        "BBBBBBcCCB",
        "BBBBBBBBBB",
    ]
    mem_12 = _memory_spec(
        piece_id="mem-12",
        order_index=5,
        title={"en": "Ball of Ginger Yarn", "tr": "Yün Yumak"},
        subtitle={"en": "Rolled under the sofa", "tr": "Koltuk altına yuvarlanan"},
        hem_ticket={
            "en": "Unwound half a meter across the floorboards—someone was playing before the afternoon nap.",
            "tr": "Parke boyunca yarım metre açılmış; öğle uykusundan önce biri bununla oynuyordu.",
        },
        story_label={"en": "Loose Strand", "tr": "Sarkan İplik"},
        story_desc={
            "en": "A warm ginger wool ball with crisscross yarn grooves and a loose trailing strand.",
            "tr": "Çapraz iplik kıvrımları ve ucundan sarkan ipiyle sıcak tarçın rengi yün yumak.",
        },
        color_grid=mem_12_grid,
        dark_keys={"C", "c", "t"},
        overrides={(4, 3): "0", (5, 4): "0", (3, 5): "0", (6, 5): "0", (4, 6): "0"},
    )

    # mem-03 (Order 7): Iconic Pinched-Waist Turkish Tulip Tea Glass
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
        order_index=7,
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

    # mem-13 (Order 8): Crochet Hook & Wooden Thread Spool (gleaming ivory/brass hook tip)
    mem_13_grid = [
        "BBBBBBBWWB",
        "BFFFFFBBWB",
        "BfoooofWBB",
        "BBPRRPGBBB",
        "BBPRRGPBBB",
        "BBPRGRPBBB",
        "BBPGRRPBBB",
        "BfoooofBBB",
        "BFFFFFBBBB",
        "BBBBBBBBBB",
    ]
    mem_13 = _memory_spec(
        piece_id="mem-13",
        order_index=8,
        title={"en": "Crochet Hook & Spool", "tr": "Tığ ve İplik Makarası"},
        subtitle={"en": "Last row of rose thread", "tr": "Son sıranın gül rengi ipi"},
        hem_ticket={
            "en": "When the ivory skein ran short on the final border, she finished the edge with faded rose.",
            "tr": "Son kenarda krem ip yetmeyince örtünün ucunu soluk gül rengi makarayla tamamlamış.",
        },
        story_label={"en": "Final Skein", "tr": "Son Makara"},
        story_desc={
            "en": "A turned wooden spool wound with dusty-rose cotton yarn and a gleaming ivory-tipped crochet hook.",
            "tr": "Üzerine soluk gül rengi iplik sarılı ahşap makara ve parlayan ince dantel tığı.",
        },
        color_grid=mem_13_grid,
        dark_keys={"F", "f", "o", "R", "W", "G"},
    )

    # mem-04 (Order 10): Pure Symmetric Sealed Yellowed Envelope with Crisp V-Flap & Centered Crimson Wax Seal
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
        order_index=10,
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

    # mem-14 (Order 11): Brass House Key
    mem_14_grid = [
        "BBBBBBBBBB",
        "BWGGGGBBBB",
        "BGoooGBBBB",
        "BGoBoGBBBB",
        "BGoooGGGGG",
        "BGGGGGoGoG",
        "BBBBBBBoBG",
        "BBBBBBBoBG",
        "BBBBBBBBBB",
        "BBBBBBBBBB",
    ]
    mem_14 = _memory_spec(
        piece_id="mem-14",
        order_index=11,
        title={"en": "Brass House Key", "tr": "Pirinç Kapı Anahtarı"},
        subtitle={"en": "Hidden under the kilim", "tr": "Kilimin altında saklı"},
        hem_ticket={
            "en": "Kept tucked under the turned-up corner of the hallway kilim for the neighbor who waters the plants.",
            "tr": "Çiçekleri sulayan komşu için kıvrık kilim köşesinin altında bırakılan yedek pirinç anahtar.",
        },
        story_label={"en": "Spare Brass Key", "tr": "Yedek Anahtar"},
        story_desc={
            "en": "A heavy square-bowed brass door key with twin notched teeth gleaming against slate.",
            "tr": "Kare halkalı, çift dişli ağır eski pirinç kapı anahtarı.",
        },
        color_grid=mem_14_grid,
        dark_keys={"W", "G", "o"},
    )

    # mem-07 (Order 13): Horizontal Chamfered Laundry Bundle Tag with Top-Left Brass Safety Pin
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
        order_index=13,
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

    # mem-15 (Order 14): Hammered Copper Coffee Pot (Cezve)
    mem_15_grid = [
        "BBBBWBBBBB",
        "BBBWBWBBBB",
        "BBCCCCCCBB",
        "BBBCCCCBBB",
        "BBCCtCCFFd",
        "BBCtttCFfd",
        "BBCtttCBBB",
        "BBcCCCCBBB",
        "BBccccccBB",
        "BBBBBBBBBB",
    ]
    mem_15 = _memory_spec(
        piece_id="mem-15",
        order_index=14,
        title={"en": "Copper Coffee Pot", "tr": "Bakır Cezve"},
        subtitle={"en": "Afternoon sunbeam brew", "tr": "İkindi güneşinde kahve"},
        hem_ticket={
            "en": "Set on low flame while the afternoon light slides across the crimson Usak carpet.",
            "tr": "İkindi güneşi kırmızı Uşak halısından kayarken kısık ateşte pişen bakır cezve.",
        },
        story_label={"en": "Hammered Cezve", "tr": "Dövme Cezve"},
        story_desc={
            "en": "A flared hammered copper cezve with a dark wood handle and wisp of warm steam.",
            "tr": "Ahşap saplı, ince buharı tüten dövme bakır kahve cezvesi.",
        },
        color_grid=mem_15_grid,
        dark_keys={"W", "C", "c", "F", "f", "d"},
    )

    # mem-08 (Order 16): Wooden Embroidery Hoop with Centered Rosebud & Tucked Threaded Needle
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
        order_index=16,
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

    # mem-16 (Order 17): Brass-Handled Tailor Scissors
    mem_16_grid = [
        "BBBBBBBBBB",
        "BbbBBBBbBB",
        "BBWbBBbWBB",
        "BBBWbbWBBB",
        "BBBBWWBBBB",
        "BBBGbbGBBB",
        "BBGoBBoGBB",
        "BGoGBBGoGB",
        "BGGGGBGGBB",
        "BBBBBBBBBB",
    ]
    mem_16 = _memory_spec(
        piece_id="mem-16",
        order_index=17,
        title={"en": "Tailor Scissors", "tr": "Terzi Makası"},
        subtitle={"en": "Left by the linen hem", "tr": "Keten örtü kenarında"},
        hem_ticket={
            "en": "Heavy brass-ringed shears resting beside the unfinished rose petal on the table.",
            "tr": "Masadaki yarım kalmış gül nakışının yanında unutulan pirinç kulplu terzi makası.",
        },
        story_label={"en": "Brass Shears", "tr": "Nakış Makası"},
        story_desc={
            "en": "Open steel-bladed tailor scissors with warm burnished brass finger rings.",
            "tr": "Açık çelik bıçaklı ve pirinç halkalı geleneksel nakış makası.",
        },
        color_grid=mem_16_grid,
        dark_keys={"b", "W", "G", "o"},
    )

    # mem-05 (Order 19): Fair-Isle Knitted Wool Child's Mitten with clear protruding left thumb
    mem_05_grid = [
        "BBBBBBBBBB",
        "BBBBBRRRBB",
        "BBBBRRWRRB",
        "BBBBRRRRWB",
        "BBRBWRRRrB",
        "BRRRRRWrrB",
        "BBBRRRRRrB",
        "BBBBGWWGGB",
        "BBBBGoGoGB",
        "BBBBGGGGGB",
    ]
    mem_05 = _memory_spec(
        piece_id="mem-05",
        order_index=19,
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

    # mem-17 (Order 20): Mother-of-Pearl Shirt Button
    mem_17_grid = [
        "BBBBBBBBBB",
        "BBBWWWWBBB",
        "BBWWwwWWBB",
        "BWWdWWdWWB",
        "BWWwwwwWWB",
        "BWWwwwwWWB",
        "BWWdWWdWWB",
        "BBWWwwWWBB",
        "BBBWWWWBBB",
        "BBBBBBBBBB",
    ]
    mem_17 = _memory_spec(
        piece_id="mem-17",
        order_index=20,
        title={"en": "Mother-of-Pearl Button", "tr": "Sedef Gömlek Düğmesi"},
        subtitle={"en": "Saved in the tin box", "tr": "Teneke kutuda saklanan"},
        hem_ticket={
            "en": "Snipped from an old winter shirt before the cloth went into the patchwork quilt.",
            "tr": "Kumaşı kırkyama yorgana eklenmeden önce eski kışlık gömlekten kesilip saklanan sedef düğme.",
        },
        story_label={"en": "Four-Hole Button", "tr": "Sedef Düğme"},
        story_desc={
            "en": "A luminous ivory four-hole shirt button kept from a worn-out favorite shirt.",
            "tr": "Dört delikli, sıcak fildişi parıltılı eski gömlek düğmesi.",
        },
        color_grid=mem_17_grid,
        dark_keys={"W", "w"},
    )

    # mem-09 (Order 22): Iconic Blooming Geranium in Hollow-Tapered Terracotta Clay Pot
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
        order_index=22,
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

    # mem-18 (Order 23): High-Contrast Indigo Enamel Watering Can on Warm Cream Linen with Brass Rose & Droplet
    mem_18_grid = [
        "wwwwwwwwww",
        "wGGwwwwwww",
        "wGoBwwBBBB",
        "wwbBwwBwwB",
        "wwwBwBBbbB",
        "wBwwBbbWBB",
        "wwwwBbbWBB",
        "wwwwBBBBBB",
        "wwwwddddww",
        "wwwwwwwwww",
    ]
    mem_18 = _memory_spec(
        piece_id="mem-18",
        order_index=23,
        title={"en": "Enamel Watering Can", "tr": "Emaye Sulama Kabı"},
        subtitle={"en": "Evening balcony rounds", "tr": "Akşamüstü balkon sulaması"},
        hem_ticket={
            "en": "Filled at dusk for the balcony geraniums—the rag rug always caught a few stray drops.",
            "tr": "Akşamüstü balkon sardunyaları için doldurulur; çaput kilime hep birkaç damla düşerdi.",
        },
        story_label={"en": "Balcony Can", "tr": "Emaye İbrik"},
        story_desc={
            "en": "A deep-indigo enamel watering can with a brass sprinkler rose and stray water drop on warm linen.",
            "tr": "Pirinç süzgeç uçlu ve ucundan damla düşen lacivert emaye balkon sulama kabı.",
        },
        color_grid=mem_18_grid,
        dark_keys={"B", "b", "G", "o", "d"},
    )

    # mem-02 (Order 25): Bent Rooftop TV Antenna & Perched Songbird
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
        order_index=25,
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

    # mem-19 (Order 26): Knitted Wool House Slipper
    mem_19_grid = [
        "BBBBBBBBBB",
        "BBBBBGGGGB",
        "BBBBGSssSB",
        "BBBBSSWSSB",
        "BBBBBSWSSB",
        "BGGGSSSSSB",
        "BGGoSSWSsB",
        "BssssssssB",
        "BBddddddBB",
        "BBBBBBBBBB",
    ]
    mem_19 = _memory_spec(
        piece_id="mem-19",
        order_index=26,
        title={"en": "Knitted House Slipper", "tr": "Örgü Ev Terliği"},
        subtitle={"en": "Waiting by the upstairs door", "tr": "Üst kat kapısında bekleyen"},
        hem_ticket={
            "en": "Hand-knitted in sage wool with an ochre toe cap, always lined up neatly at the parlor threshold.",
            "tr": "Adaçayı yününden hardal burunlu el örgüsü terlik; salon eşiğinde hep düzgünce yan yana dururdu.",
        },
        story_label={"en": "Threshold Slipper", "tr": "Eşik Terliği"},
        story_desc={
            "en": "A cozy sage-green hand-knitted wool slipper accented with warm ochre cuff and toe.",
            "tr": "Hardal bilekli ve burunlu, yumuşak adaçayı yeşili el örgüsü ev terliği.",
        },
        color_grid=mem_19_grid,
        dark_keys={"S", "s", "G", "o", "d"},
    )

    # mem-06 (Order 28 — Season 1 Finale): Half-Pulled Corrugated Shop Shutter & Key with Attached Crimson Ribbon
    mem_06_grid = [
        "DDDDDDDDDD",
        "bbbbbbbbbb",
        "DDwwwwwwDD",
        "BBBBBBBBBB",
        "BBWWWBBBBB",
        "BBWBWRRBBB",
        "BBWWWRPRBB",
        "BBBWBBBRrB",
        "BBBWWBBBGB",
        "BBBWWBBBBB",
    ]
    mem_06 = _memory_spec(
        piece_id="mem-06",
        order_index=28,
        title={"en": "Shop Shutter & Key", "tr": "Kepenk ve Anahtar"},
        subtitle={"en": "Ready to close", "tr": "Son gün"},
        hem_ticket={
            "en": "Once the last bundle hangs on the roof line, we are ready to pull the shutter down.",
            "tr": "Son bohça da teras ipine asılınca kepengi indirmeye hazırız.",
        },
        story_label={"en": "Closing Key", "tr": "Kepenk Anahtarı"},
        story_desc={
            "en": "Half-pulled corrugated metal shop shutter with the iron shop key and tied crimson cloth ribbon.",
            "tr": "Yarı inik oluklu kepenk ve halkasına kırmızı kurdele bağlı demir dükkân anahtarı.",
        },
        color_grid=mem_06_grid,
        dark_keys={"D", "W", "w", "R", "P", "r", "G"},
    )

    return sorted(
        [
            mem_10,
            mem_01,
            mem_11,
            mem_12,
            mem_03,
            mem_13,
            mem_04,
            mem_14,
            mem_07,
            mem_15,
            mem_08,
            mem_16,
            mem_05,
            mem_17,
            mem_09,
            mem_18,
            mem_02,
            mem_19,
            mem_06,
        ],
        key=lambda s: s.order_index,
    )
