"""Nineteen standalone figured memory pieces paced 2-small-per-giant + closing finale in Season 1.

Early/mid memories are 10x10; the final five memories step up to varied 10x15, 15x10, and 15x15 silhouettes.
"""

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
    tile_width: int | None = None,
    tile_height: int | None = None,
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
        tile_width=tile_width,
        tile_height=tile_height,
    )


def build_memories() -> list[PieceSpec]:
    """Return all nineteen standalone figured memories sorted by order_index."""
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
        title={"en": "Wooden Clothespin", "tr": "Ahşap Mandal", "de": "Holzwäscheklammer"},
        subtitle={"en": "First peg on the morning line", "tr": "Sabah ipinin ilk mandalı", "de": "Erste Klammer am Morgen"},
        hem_ticket={
            "en": "Smoothed by ten summers of sun and salt breeze; always the first peg clipped on the wire.",
            "tr": "On yazın güneşiyle pürüzsüzleşmiş; sabah ipe her zaman ilk takılan ahşap mandal.",
            "de": "Von zehn Sommern Sonne und Meeresbrise glattgeschliffen; immer die erste Klammer an der Leine.",
        },
        story_label={"en": "Morning Peg", "tr": "İlk Mandal", "de": "Erste Klammer"},
        story_desc={
            "en": "A sun-worn split-wood clothespin with a brass spring clipped onto the rooftop wire.",
            "tr": "Pirinç yaylı, çatı ipine tutunmuş güneşten rengi açılmış ahşap çamaşır mandalı.",
            "de": "Eine sonnengebleichte Holzwäscheklammer mit Messingfeder, festgeklemmt an der Dachleine.",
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
        title={"en": "Open-Air Cinema Ticket", "tr": "Yazlık Sinema Bileti", "de": "Freiluftkino-Ticket"},
        subtitle={"en": "Unripped pocket stub", "tr": "Cebinden çıkan bilet", "de": "Unabgerissener Abschnitt"},
        hem_ticket={
            "en": "Found in a coat pocket; two back-row seats, still unripped.",
            "tr": "Ceket cebinden çıktı; arka sırada yan yana iki koltuk hâlâ yırtılmamış.",
            "de": "In einer Jackentasche gefunden; zwei Plätze in der letzten Reihe, noch unabgerissen.",
        },
        story_label={"en": "Pocket Stub", "tr": "Cep Hatırası", "de": "Taschenfund"},
        story_desc={
            "en": "A notched summer cinema ticket with an unripped perforation line left in a jacket pocket.",
            "tr": "Ceket cebinde unutulmuş, yırtma çizgisi hâlâ sağlam yazlık sinema bileti.",
            "de": "Eine gekerbte Sommerkino-Eintrittskarte mit unversehrter Abrisslinie aus einer Jackentasche.",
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
        title={"en": "Olive Oil Soap Bar", "tr": "Zeytinyağlı Kalıp Sabun", "de": "Olivenölseife"},
        subtitle={"en": "Laurel-stamped wash cake", "tr": "Defne damgalı yeşil sabun", "de": "Lorbeergestempelte Kernseife"},
        hem_ticket={
            "en": "Hand-cut olive soap stacked by the wash basin; its laurel scent lingers in every weave.",
            "tr": "Yıkama teknesinin kenarına dizili zeytinyağlı kalıp sabun; defne kokusu her dokumada kalır.",
            "de": "Handgeschnittene Olivenölseife am Waschzuber; ihr Lorbeerduft bleibt in jedem Gewebe.",
        },
        story_label={"en": "Laurel Stamp", "tr": "Defne Damgası", "de": "Lorbeerstempel"},
        story_desc={
            "en": "A green hand-cut olive-oil soap bar resting on pale linen with pearly floating bubbles.",
            "tr": "Açık keten bez üstünde inci köpükleriyle duran geleneksel yeşil zeytinyağlı sabun.",
            "de": "Ein grünes Stück Olivenölseife auf hellem Leinen, umgeben von feinen Seifenblasen.",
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
        title={"en": "Ball of Ginger Yarn", "tr": "Yün Yumak", "de": "Zimtfarbenes Wollknäuel"},
        subtitle={"en": "Rolled under the sofa", "tr": "Koltuk altına yuvarlanan", "de": "Unter das Sofa gerollt"},
        hem_ticket={
            "en": "Unwound half a meter across the floorboards—someone was playing before the afternoon nap.",
            "tr": "Parke boyunca yarım metre açılmış; öğle uykusundan önce biri bununla oynuyordu.",
            "de": "Einen halben Meter über die Dielen abgerollt — vor dem Mittagsschlaf spielte jemand damit.",
        },
        story_label={"en": "Loose Strand", "tr": "Sarkan İplik", "de": "Loser Faden"},
        story_desc={
            "en": "A warm ginger wool ball with crisscross yarn grooves and a loose trailing strand.",
            "tr": "Çapraz iplik kıvrımları ve ucundan sarkan ipiyle sıcak tarçın rengi yün yumak.",
            "de": "Ein warmes zimtfarbenes Wollknäuel mit gekreuzten Windungen und losem Fadenende.",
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
        title={"en": "Tulip Tea Glass", "tr": "İnce Belli Çay", "de": "Teeglas"},
        subtitle={"en": "Cooled on the shop stool", "tr": "Taburede soğuyan çay", "de": "Auf dem Hocker abgekühlt"},
        hem_ticket={
            "en": "Afternoon tea left to cool on the stool outside the shop.",
            "tr": "Dükkânın önündeki taburede unutulup soğuyan öğlen çayı.",
            "de": "Nachmittagstee, vergessen auf dem Hocker vor dem Laden.",
        },
        story_label={"en": "Shopfront Tea", "tr": "Öğlen Çayı", "de": "Nachmittagstee"},
        story_desc={
            "en": "Pinched-waist glass on a warm ochre saucer with curling steam and clear upper rim.",
            "tr": "Hardal tabakta ince belli kıvrımı ve buharıyla duran çay bardağı.",
            "de": "Tailliertes Teeglas auf ockerfarbener Untertasse mit zartem Dampf.",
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
        title={"en": "Crochet Hook & Spool", "tr": "Tığ ve İplik Makarası", "de": "Häkelnadel & Garnrolle"},
        subtitle={"en": "Last row of rose thread", "tr": "Son sıranın gül rengi ipi", "de": "Letzte Reihe Altrosa"},
        hem_ticket={
            "en": "When the ivory skein ran short on the final border, she finished the edge with faded rose.",
            "tr": "Son kenarda krem ip yetmeyince örtünün ucunu soluk gül rengi makarayla tamamlamış.",
            "de": "Als das elfenbeinfarbene Garn am Rand nicht reichte, vollendete sie die Kante mit Altrosa.",
        },
        story_label={"en": "Final Skein", "tr": "Son Makara", "de": "Letzte Rolle"},
        story_desc={
            "en": "A turned wooden spool wound with dusty-rose cotton yarn and a gleaming ivory-tipped crochet hook.",
            "tr": "Üzerine soluk gül rengi iplik sarılı ahşap makara ve parlayan ince dantel tığı.",
            "de": "Eine gedrechselte Holzrolle mit altrosafarbenem Baumwollgarn und feiner Häkelnadel.",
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
        title={"en": "Folded Envelope", "tr": "Katlanmış Mektup Zarfı", "de": "Gefalteter Briefumschlag"},
        subtitle={"en": "Leave upstairs", "tr": "Üst kata bırakılacak", "de": "Oben abzugeben"},
        hem_ticket={
            "en": "No street address on the front, just 'Leave upstairs.'",
            "tr": "Üstünde adres yok, sadece 'Üst kata bırakılacak' yazıyor.",
            "de": "Keine Adresse vorn drauf, nur der Vermerk ‚Oben abzugeben‘.",
        },
        story_label={"en": "Unaddressed Note", "tr": "Adressiz Zarf", "de": "Umschlag ohne Adresse"},
        story_desc={
            "en": "A sealed yellowed envelope with a crisp folded V-flap and centered crimson wax seal.",
            "tr": "Üçgen kapaklı ve ortasında kırmızı mührü duran kapalı sararmış zarf.",
            "de": "Ein vergilbter Umschlag mit dreieckiger Lasche und rotem Wachssiegel in der Mitte.",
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
        title={"en": "Brass House Key", "tr": "Pirinç Kapı Anahtarı", "de": "Messing-Hausschlüssel"},
        subtitle={"en": "Hidden under the kilim", "tr": "Kilimin altında saklı", "de": "Unter dem Kelim versteckt"},
        hem_ticket={
            "en": "Kept tucked under the turned-up corner of the hallway kilim for the neighbor who waters the plants.",
            "tr": "Çiçekleri sulayan komşu için kıvrık kilim köşesinin altında bırakılan yedek pirinç anahtar.",
            "de": "Unter der umgeschlagenen Kelimecke versteckt — für die Nachbarin, die die Blumen gießt.",
        },
        story_label={"en": "Spare Brass Key", "tr": "Yedek Anahtar", "de": "Ersatzschlüssel"},
        story_desc={
            "en": "A heavy square-bowed brass door key with twin notched teeth gleaming against slate.",
            "tr": "Kare halkalı, çift dişli ağır eski pirinç kapı anahtarı.",
            "de": "Ein schwerer alter Messingschlüssel mit eckiger Reide und Doppelbart.",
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
        title={"en": "Brass Laundry Pin & Tag", "tr": "Çengelli İğneli Künye", "de": "Wäscheschild & Nadel"},
        subtitle={"en": "Numbered bundle tag", "tr": "Bohça numara kâğıdı", "de": "Nummeriertes Bündelschild"},
        hem_ticket={
            "en": "A faded paper number pinned to every bundle's hem with a brass safety pin.",
            "tr": "Her bohçanın ucuna çengelli iğneyle tutturulmuş soluk numara kâğıdı.",
            "de": "Ein verblasstes Nummernschild, mit einer Messing-Sicherheitsnadel an jedem Bündel befestigt.",
        },
        story_label={"en": "Bundle Tag", "tr": "Çamaşır Künyesi", "de": "Wäschemarke"},
        story_desc={
            "en": "A brass safety pin clipped through the eyelet of a chamfered cotton laundry number tag.",
            "tr": "Sarı pirinç çengelli iğneye takılı köşeli bez çamaşır numara etiketi.",
            "de": "Eine Sicherheitsnadel aus Messing, durch die Öse eines Baumwoll-Nummernschilds gesteckt.",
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
        title={"en": "Copper Coffee Pot", "tr": "Bakır Cezve", "de": "Kupfer-Mokkakanne"},
        subtitle={"en": "Afternoon sunbeam brew", "tr": "İkindi güneşinde kahve", "de": "Kaffee in der Nachmittagssonne"},
        hem_ticket={
            "en": "Set on low flame while the afternoon light slides across the crimson Usak carpet.",
            "tr": "İkindi güneşi kırmızı Uşak halısından kayarken kısık ateşte pişen bakır cezve.",
            "de": "Auf kleiner Flamme angesetzt, während das Nachmittagslicht über den roten Uschak-Teppich wandert.",
        },
        story_label={"en": "Hammered Cezve", "tr": "Dövme Cezve", "de": "Gehämmerte Cezve"},
        story_desc={
            "en": "A flared hammered copper cezve with a dark wood handle and wisp of warm steam.",
            "tr": "Ahşap saplı, ince buharı tüten dövme bakır kahve cezvesi.",
            "de": "Eine gehämmerte Kupfer-Mokkakanne mit dunklem Holzgriff und feinem Dampf.",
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
        title={"en": "Wooden Embroidery Hoop", "tr": "Ahşap Nakış Kasnağı", "de": "Holz-Stickrahmen"},
        subtitle={"en": "Needle tucked in the rim", "tr": "Kenarına batılı iğne", "de": "Nadel noch am Rand"},
        hem_ticket={
            "en": "The needle was still tucked right into the rim of the wooden hoop.",
            "tr": "İğne hâlâ kasnağın kenarına batılı duruyordu.",
            "de": "Die Nadel steckte noch genau so am Rand des Holzrahmens.",
        },
        story_label={"en": "Tension Hoop", "tr": "Nakış Kasnağı", "de": "Stickrahmen"},
        story_desc={
            "en": "A round wooden embroidery hoop with a brass screw, tucked needle, and stitched crimson rosebud.",
            "tr": "Pirinç vidalı, kenarına iğnesi batılı ahşap kasnak içinde işlenmiş kırmızı gül motifi.",
            "de": "Ein runder Holz-Stickrahmen mit Messingschraube, eingesteckter Nadel und gestickter roter Rose.",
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
        title={"en": "Tailor Scissors", "tr": "Terzi Makası", "de": "Schneiderschere"},
        subtitle={"en": "Left by the linen hem", "tr": "Keten örtü kenarında", "de": "Am Leinensaum liegen gelassen"},
        hem_ticket={
            "en": "Heavy brass-ringed shears resting beside the unfinished rose petal on the table.",
            "tr": "Masadaki yarım kalmış gül nakışının yanında unutulan pirinç kulplu terzi makası.",
            "de": "Eine schwere Schere mit Messinggriffen neben der halbfertigen Rosenstickerei auf dem Tisch.",
        },
        story_label={"en": "Brass Shears", "tr": "Nakış Makası", "de": "Messingschere"},
        story_desc={
            "en": "Open steel-bladed tailor scissors with warm burnished brass finger rings.",
            "tr": "Açık çelik bıçaklı ve pirinç halkalı geleneksel nakış makası.",
            "de": "Geöffnete Schneiderschere mit Stahlklingen und warm schimmernden Messinggriffen.",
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
        title={"en": "Striped Mitten", "tr": "Çizgili Çocuk Eldiveni", "de": "Gestreifter Fäustling"},
        subtitle={"en": "Missing its match", "tr": "Tek teki kaldı", "de": "Ohne sein Gegenstück"},
        hem_ticket={
            "en": "One mitten fell out of the quilt cover; its match has been missing for years.",
            "tr": "Tek teki yorganın kılıfından düştü; diğer eşi yıllardır kayıp.",
            "de": "Ein Fäustling fiel aus dem Deckenbezug; der zweite fehlt seit Jahren.",
        },
        story_label={"en": "Single Mitten", "tr": "Tek Eldiven", "de": "Einzelner Fäustling"},
        story_desc={
            "en": "A small Fair-Isle knitted wool mitten with ribbed ochre cuff found inside the guest quilt.",
            "tr": "Misafir yorganının içinden çıkan hardal bilekli tek desenli yün eldiven.",
            "de": "Ein kleiner gemusterter Wollfäustling mit ockerfarbenem Bündchen aus der Gästedecke.",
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
        title={"en": "Mother-of-Pearl Button", "tr": "Sedef Gömlek Düğmesi", "de": "Perlmuttknopf"},
        subtitle={"en": "Saved in the tin box", "tr": "Teneke kutuda saklanan", "de": "In der Blechdose verwahrt"},
        hem_ticket={
            "en": "Snipped from an old winter shirt before the cloth went into the patchwork quilt.",
            "tr": "Kumaşı kırkyama yorgana eklenmeden önce eski kışlık gömlekten kesilip saklanan sedef düğme.",
            "de": "Von einem alten Winterhemd abgeschnitten, bevor der Stoff in die Patchworkdecke wanderte.",
        },
        story_label={"en": "Four-Hole Button", "tr": "Sedef Düğme", "de": "Vierlochknopf"},
        story_desc={
            "en": "A luminous ivory four-hole shirt button kept from a worn-out favorite shirt.",
            "tr": "Dört delikli, sıcak fildişi parıltılı eski gömlek düğmesi.",
            "de": "Ein sanft schimmernder elfenbeinfarbener Vierlochknopf von einem abgetragenen Lieblingshemd.",
        },
        color_grid=mem_17_grid,
        dark_keys={"W", "w"},
    )

    # mem-09 (Order 22, 10x15): Tall Blooming Geranium in Hollow-Tapered Terracotta Clay Pot
    mem_09_grid = [
        "BBBBPRRBBB",
        "BBPRRRRBBB",
        "BPRPRRRRPB",
        "BBPRRRPRBB",
        "BBBSsSSBBB",
        "BSSSBsSSSB",
        "BBSSBsSSBB",
        "BBBBsSBBBB",
        "BtCCCCCCrB",
        "BtCCCCCCrB",
        "BBtCCCCrBB",
        "BBtCCCCrBB",
        "BBBtCCrBBB",
        "BBBrrrrBBB",
        "BBddddddBB",
    ]
    mem_09_overrides: dict[tuple[int, int], str] = {
        (3, 2): "0",
        (6, 3): "0",
    }
    for x in range(3, 7):
        mem_09_overrides[(x, 9)] = "0"
        mem_09_overrides[(x, 10)] = "0"
        mem_09_overrides[(x, 11)] = "0"
    for x in range(4, 6):
        mem_09_overrides[(x, 12)] = "0"
    mem_09 = _memory_spec(
        piece_id="mem-09",
        order_index=22,
        title={"en": "Geranium Flowerpot", "tr": "Sardunya Saksısı", "de": "Geranientopf"},
        subtitle={"en": "Tough against rooftop wind", "tr": "Rüzgâra dayanan tek saksı", "de": "Trotzt dem Dachwind"},
        hem_ticket={
            "en": "The only flowerpot tough enough to survive the rooftop wind.",
            "tr": "Teras duvarında rüzgâra dayanabilen tek saksı.",
            "de": "Der einzige Blumentopf, der dem Wind auf der Dachterrasse standhält.",
        },
        story_label={"en": "Terracotta Geranium", "tr": "Teras Sardunyası", "de": "Terrassengeranie"},
        story_desc={
            "en": "A tall tapered terracotta clay pot holding sage leaves and a sunlit crimson geranium bloom.",
            "tr": "Kırmızı toprak saksıda yeşil yaprakları ve kızıl çiçeğiyle teras sardunyası.",
            "de": "Ein hoher Terrakottatopf mit grünen Blättern und leuchtend roter Geranienblüte.",
        },
        color_grid=mem_09_grid,
        dark_keys={"R", "P", "S", "s", "t", "C", "r", "d"},
        overrides=mem_09_overrides,
        tile_width=10,
        tile_height=15,
    )

    # mem-18 (Order 23, 15x10): Wide Indigo Enamel Watering Can on Warm Cream Linen with Brass Rose & Droplets
    mem_18_grid = [
        "wwwwwwwBBBBwwww",
        "wGGwwwBwwwwBwww",
        "GoGBwwBBBBBBwww",
        "wGGBwwBbbWBBBBB",
        "wwwBBwBbbWBwwwB",
        "wbwwBBBbbWBwwwB",
        "wbwwwBBbbWBwwwB",
        "wwwwwwBBBBBBBBw",
        "wwbwwwBBBBBBwww",
        "wwwwwwddddddwww",
    ]
    mem_18 = _memory_spec(
        piece_id="mem-18",
        order_index=23,
        title={"en": "Enamel Watering Can", "tr": "Emaye Sulama Kabı", "de": "Emaille-Gießkanne"},
        subtitle={"en": "Evening balcony rounds", "tr": "Akşamüstü balkon sulaması", "de": "Abendrunde auf dem Balkon"},
        hem_ticket={
            "en": "Filled at dusk for the balcony geraniums—the rag rug always caught a few stray drops.",
            "tr": "Akşamüstü balkon sardunyaları için doldurulur; çaput kilime hep birkaç damla düşerdi.",
            "de": "In der Abenddämmerung für die Balkongeranien gefüllt — ein paar Tropfen trafen immer den Teppich.",
        },
        story_label={"en": "Balcony Can", "tr": "Emaye İbrik", "de": "Balkonkanne"},
        story_desc={
            "en": "A deep-indigo enamel watering can with arched top handle, long spout, brass rose, and falling droplets.",
            "tr": "Üst kulplu, pirinç süzgeç uçlu ve ucundan damlalar düşen lacivert emaye balkon sulama kabı.",
            "de": "Eine indigoblaue Emaille-Gießkanne mit Bügelgriff, langem Ausguss, Messingbrause und Wassertropfen.",
        },
        color_grid=mem_18_grid,
        dark_keys={"B", "b", "G", "o", "d"},
        tile_width=15,
        tile_height=10,
    )

    # mem-02 (Order 25, 10x15): Tall Rooftop TV Antenna & Perched Red-Breasted Songbird over Tiled Ridge
    mem_02_grid = [
        "BBBBBRRBBB",
        "BBBBGRPRBB",
        "BBBBBRRRrB",
        "BWWWWWWBBB",
        "BBBBWBBBBB",
        "BwBBWBBwBB",
        "BWWWWWWWWB",
        "BwBBWBBwBB",
        "BBBBWBBBBB",
        "BBWWWWWWBB",
        "BBBBWBBBBB",
        "BBBBWBBBBB",
        "BBBbDDbBBB",
        "BBCCrrCCBB",
        "CrrCCrrCCr",
    ]
    mem_02 = _memory_spec(
        piece_id="mem-02",
        order_index=25,
        title={"en": "Rooftop Antenna & Bird", "tr": "Çatı Anteni ve Kuş", "de": "Dachantenne & Vogel"},
        subtitle={"en": "Sunday morning nudge", "tr": "Pazar sabahı çatı", "de": "Sonntagmorgen auf dem Dach"},
        hem_ticket={
            "en": "Every Sunday before the match, he climbed to the roof to nudge the antenna left.",
            "tr": "Pazar sabahları maçtan önce çatıya çıkıp anteni sola çevirirdi.",
            "de": "Jeden Sonntag vor dem Spiel stieg er aufs Dach, um die Antenne nach links zu drehen.",
        },
        story_label={"en": "Rooftop Signal", "tr": "Çatı Anteni", "de": "Dachantenne"},
        story_desc={
            "en": "A tall aluminum rooftop TV antenna rising above terracotta roof tiles with a red-breasted songbird perched on top.",
            "tr": "Kiremit çatı üstünde yükselen, üst çubuğuna kızıl göğüslü küçük bir kuş konmuş alüminyum çatı anteni.",
            "de": "Eine hohe Aluminium-Dachantenne über Terrakotta-Ziegeln mit einem kleinen Rotkehlchen auf der Spitze.",
        },
        color_grid=mem_02_grid,
        dark_keys={"R", "r", "P", "G", "W", "w", "D", "C"},
        tile_width=10,
        tile_height=15,
    )

    # mem-19 (Order 26, 15x10): Wide Hand-Knitted Wool House Slipper with Fair-Isle Stitches & Ochre Cuff/Toe
    mem_19_grid = [
        "BBBBBBBBGGGGGBB",
        "BBBBBBBGoWBGoBB",
        "BBBBBBBSSWSSSBB",
        "BBBBBBSSSWSSSBB",
        "BBGGGSSSSWSSSBB",
        "BGoGoSWSSWSSSBB",
        "BGoGGSSWSSWSsBB",
        "BBsssssWssWssBB",
        "BBdddddddddddBB",
        "BBBBBBBBBBBBBBB",
    ]
    mem_19 = _memory_spec(
        piece_id="mem-19",
        order_index=26,
        title={"en": "Knitted House Slipper", "tr": "Örgü Ev Terliği", "de": "Gestrickter Pantoffel"},
        subtitle={"en": "Waiting by the upstairs door", "tr": "Üst kat kapısında bekleyen", "de": "Wartet an der Wohnungstür"},
        hem_ticket={
            "en": "Hand-knitted in sage wool with an ochre toe cap, always lined up neatly at the parlor threshold.",
            "tr": "Adaçayı yününden hardal burunlu el örgüsü terlik; salon eşiğinde hep düzgünce yan yana dururdu.",
            "de": "Aus salbeigrüner Wolle mit ockerfarbener Spitze handgestrickt, stets ordentlich an der Schwelle geparkt.",
        },
        story_label={"en": "Threshold Slipper", "tr": "Eşik Terliği", "de": "Hauspantoffel"},
        story_desc={
            "en": "A cozy sage-green hand-knitted wool slipper with cream Fair-Isle stitches and warm ochre cuff and toe.",
            "tr": "Krem ilmek desenli, hardal bilekli ve burunlu yumuşak adaçayı yeşili el örgüsü ev terliği.",
            "de": "Ein gemütlicher salbeigrüner Strickpantoffel mit feinem Muster sowie ockerfarbenem Rand und Spitze.",
        },
        color_grid=mem_19_grid,
        dark_keys={"G", "o", "S", "s", "d"},
        tile_width=15,
        tile_height=10,
    )

    # mem-06 (Order 28 — Season 1 Grand Finale, 15x15): Corrugated Shop Shutter & Heavy Key with Crimson Ribbon
    mem_06_grid = [
        "DDDDDDDDDDDDDDD",
        "bbbbbbbbbbbbbbb",
        "DDDDDDDDDDDDDDD",
        "bwwwwwwwwwwwwwb",
        "DDDbbDDDDDbbDDD",
        "BBBBBBBBBBBBBBB",
        "BBBWWWWBBBBBBBB",
        "BBWWBBWWRRBBBBB",
        "BBWWBBWRPRRBBBB",
        "BBBWWWWBBRPRBBB",
        "BBBBWWBBBRBPRBB",
        "BBBBWWWWBBBRRBB",
        "BBBBWWBBBBBRGBB",
        "BBBBWWWWBBBBBBB",
        "BBBBWWBBBBBBBBB",
    ]
    mem_06 = _memory_spec(
        piece_id="mem-06",
        order_index=28,
        title={"en": "Shop Shutter & Key", "tr": "Kepenk ve Anahtar", "de": "Rollladen & Schlüssel"},
        subtitle={"en": "Ready to close", "tr": "Son gün", "de": "Bereit zum Schließen"},
        hem_ticket={
            "en": "Once the last bundle hangs on the roof line, we are ready to pull the shutter down.",
            "tr": "Son bohça da teras ipine asılınca kepengi indirmeye hazırız.",
            "de": "Sobald das letzte Bündel auf dem Dach hängt, können wir den Rollladen herunterlassen.",
        },
        story_label={"en": "Closing Key", "tr": "Kepenk Anahtarı", "de": "Ladenschlüssel"},
        story_desc={
            "en": "Half-pulled corrugated metal shop shutter above the heavy iron shop key and its fluttering crimson cloth ribbon.",
            "tr": "Yarı inik oluklu metal kepenk ve altında kırmızı kumaş kurdeleli ağır demir dükkân anahtarı.",
            "de": "Halb herabgelassener Wellblech-Rollladen über dem schweren eisernen Ladenschlüssel mit rotem Stoffband.",
        },
        color_grid=mem_06_grid,
        dark_keys={"D", "W", "R", "P", "r", "G"},
        tile_width=15,
        tile_height=15,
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
