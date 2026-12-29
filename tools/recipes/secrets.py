"""Nine 15x15 Balcony Secret keepsakes placed along the rooftop stone parapet between each memory pair."""

from __future__ import annotations

from tools.solver import PieceSpec


def _mask_from_grid(
    color_grid: list[str],
    empty_codes: set[str] | None = None,
    overrides: dict[tuple[int, int], str] | None = None,
) -> list[str]:
    """Derive 15x15 binary solveMask where 'X' and bright highlight codes map to '0'."""
    empties = {"X"} | (empty_codes or set())
    ov = overrides or {}
    rows: list[str] = []
    for r, row in enumerate(color_grid):
        bits = []
        for c, ch in enumerate(row):
            if (r, c) in ov:
                bits.append(ov[(r, c)])
            else:
                bits.append("0" if ch in empties else "1")
        rows.append("".join(bits))
    return rows


def _secret_spec(
    piece_id: str,
    order_index: int,
    slot_position: float,
    title: dict[str, str],
    subtitle: dict[str, str],
    hem_ticket: dict[str, str],
    story_label: dict[str, str],
    story_desc: dict[str, str],
    color_grid: list[str],
    empty_codes: set[str] | None = None,
    overrides: dict[tuple[int, int], str] | None = None,
    explicit_mask: list[str] | None = None,
) -> PieceSpec:
    solve_mask = (
        explicit_mask
        if explicit_mask is not None
        else _mask_from_grid(color_grid, empty_codes=empty_codes, overrides=overrides)
    )
    return PieceSpec(
        id=piece_id,
        season=1,
        order_index=order_index,
        slot_position=slot_position,
        kind="secret",
        category="secret",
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


def build_balcony_secrets() -> list[PieceSpec]:
    """Return all 9 standalone 15x15 balcony secret keepsakes with crisp high-contrast monochrome line art."""
    # 1. secret-01 (slot 0.5): Dried Lavender Pitcher — airy lavender flower stalks + bright highlighted terracotta pitcher & open handle
    lavender_grid = [
        "XXXBXXBXXBXXBXX",
        "XXBPXBPPBPPXBPX",
        "bXBBXBBBBBBXBBb",
        "XssBBsssssBBssX",
        "XXsssSSSSSsssXX",
        "XXXXsSSSSSsXXXX",
        "XXXddPPPPPddXXX",
        "XXXXdRRPRRdXXXX",
        "XXXdRPPPRRRdddX",
        "XXdRPPPPPPRdXXd",
        "XXdRPPPRRRRdddX",
        "XXdRRPPrrrrdXXX",
        "XXdRRRRrrrrdXXX",
        "XXXdrrrrrrdXXXX",
        "XXXXddddddXXXXX",
    ]
    s01 = _secret_spec(
        piece_id="secret-01",
        order_index=1,
        slot_position=0.5,
        title={
            "en": "Dried Lavender Pitcher",
            "tr": "Kuru Lavanta Testisi",
            "de": "Getrockneter Lavendelkrug",
        },
        subtitle={
            "en": "Sun-dried stalks in a clay pitcher",
            "tr": "Toprak testide kurutulmuş lavanta",
            "de": "Sonnengetrocknete Stängel im Tonkrug",
        },
        hem_ticket={
            "en": "Picked on the hillside in July; still scents the whole parapet whenever the noon breeze turns.",
            "tr": "Temmuz sıcağında yamaçtan toplanmış; öğle rüzgârı döndükçe hâlâ tüm duvara koku salıyor.",
            "de": "Im Juli am Hang gepflückt; noch immer duftet die ganze Brüstung, wenn der Mittagswind dreht.",
        },
        story_label={"en": "Lavender Pitcher", "tr": "Lavanta Testisi", "de": "Lavendelkrug"},
        story_desc={
            "en": "A rustic terracotta pitcher overflowing with dried lavender stems and sage sprigs.",
            "tr": "Adaçayı yaprakları ve kuru lavanta dallarıyla dolu küçük toprak testi.",
            "de": "Ein kleiner Terrakottakrug voller getrockneter Lavendelzweige und Salbeiblätter.",
        },
        color_grid=lavender_grid,
        empty_codes={"P", "S"},
    )

    # 2. secret-02 (slot 3.5): Curled Rooftop Cat — crisp sleeping tabby with bright ears, sleepy face, clear tiger stripes & curled tail gap
    cat_grid = [
        "XXddXXXddXXXXXX",
        "XdPtdXdPtdXXXXX",
        "XdCCdddCCddddXX",
        "dCtcCCCcCCtcCdX",
        "dCCtCtCCcCtCtCd",
        "dCdgCCCgdCCtCCd",
        "dCtttPtttCcCtCd",
        "XdCttWttCCcCtCd",
        "XXdCtttCCctCCcd",
        "XdCWWWWWWCtCtCd",
        "XdWWWWWWWWtCCCd",
        "XXdddttttdtttCd",
        "XXXXdCccCdCCcdX",
        "XXXXXddCCccCdXX",
        "XXXXXXddddddXXX",
    ]
    s02 = _secret_spec(
        piece_id="secret-02",
        order_index=2,
        slot_position=3.5,
        title={
            "en": "Curled Rooftop Cat",
            "tr": "Uyuyan Tekir",
            "de": "Schlafende Dachkatze",
        },
        subtitle={
            "en": "Napping where the stone stays warmest",
            "tr": "Taşın en sıcak köşesinde kestiriyor",
            "de": "Schlummert auf dem wärmsten Stein",
        },
        hem_ticket={
            "en": "Never begs for scraps, never chases the robin — just claims the sunlit coping from noon till four.",
            "tr": "Ne yemek ister ne de kızılgerdanı kovalar; öğleden dörde kadar güneşli taşın tek sahibidir.",
            "de": "Bettelt nie und jagt kein Rotkehlchen — beansprucht einfach die sonnige Mauer von zwölf bis vier.",
        },
        story_label={"en": "Sun-Warmed Tabby", "tr": "Güneşlenen Tekir", "de": "Sonniger Kater"},
        story_desc={
            "en": "A plump ginger tabby tucked paws-first into a tight cinnamon swirl on the balcony wall.",
            "tr": "Patilerini içine toplayıp balkon duvarına kıvrılmış tarçın sarısı tekir kedi.",
            "de": "Ein kugelrunder roter Kater, der sich mit eingezogenen Pfoten auf der Balkonmauer zusammenrollt.",
        },
        color_grid=cat_grid,
        empty_codes={"g", "W", "t"},
    )

    # 3. secret-03 (slot 6.5): Blue Evil-Eye Charm — hemp loop, wooden bead & crisp concentric cobalt glass eye with specular glint
    nazar_grid = [
        "XXXXXXGGGXXXXXX",
        "XXXXXGoXoGXXXXX",
        "XXXXXGoXoGXXXXX",
        "XXXXXXdGdXXXXXX",
        "XXXXBBBBBBBXXXX",
        "XXBBbWWWWWBbBXX",
        "XBBWWWWWWWWWBBX",
        "BBWWbbbbbbbWWBB",
        "BBWbWWDDDDDbWBB",
        "BBWbWDDDDDDbWBB",
        "BBWbDDDDDDDbWBB",
        "BBWWbbbbbbbWWBB",
        "XBBWWWWWWWWWBBX",
        "XXBBbWWWWWBbBXX",
        "XXXXBBBBBBBXXXX",
    ]
    s03 = _secret_spec(
        piece_id="secret-03",
        order_index=3,
        slot_position=6.5,
        title={
            "en": "Blue Evil-Eye Charm",
            "tr": "Nazar Boncuğu",
            "de": "Nazar-Amulett",
        },
        subtitle={
            "en": "Hand-blown glass & hemp twine",
            "tr": "El üflemesi cam ve kendir ip",
            "de": "Mundgeblasenes Glas & Hanfschnur",
        },
        hem_ticket={
            "en": "Hung on the day the laundry shop opened; its cobalt eye has watched thirty summers pass.",
            "tr": "Dükkânın açıldığı gün asılmış; lacivert gözü otuz yazın geçişine tanık olmuş.",
            "de": "Aufgehängt am Eröffnungstag der Wäscherei; sein kobaltblaues Auge sah dreißig Sommer ziehen.",
        },
        story_label={"en": "Glass Amulet", "tr": "Cam Nazarlık", "de": "Glasamulett"},
        story_desc={
            "en": "A deep-blue Aegean glass charm with bright ivory and slate-blue rings on a braided hemp loop.",
            "tr": "Kendir ip halkalı, fildişi ve açık mavi halkalı geleneksel Ege cam nazarlığı.",
            "de": "Ein tiefblaues ägäisches Glasamulett mit weißen und hellblauen Ringen an geflochtener Hanfschnur.",
        },
        color_grid=nazar_grid,
        empty_codes={"W"},
    )

    # 4. secret-04 (slot 9.5): Copper Coffee Pot (Cezve) — bright rim mouth, gleaming vertical copper shine & sleek diagonal walnut handle
    cezve_grid = [
        "XXXXwXXXXXXXXdd",
        "XXXwwXXXXXXXdFd",
        "XXXXwXXXXXXdFFd",
        "XXXXXXXXXXdFdXX",
        "XddddddddXdFdXX",
        "dddWWWWdddFdXXX",
        "XXdCCCCCCGdXXXX",
        "XXdCPPPCCdXXXXX",
        "XXdCPPCCcdXXXXX",
        "XdCPPPCCCcdXXXX",
        "XdCPPCCCCcdXXXX",
        "XdCCPPCCccdXXXX",
        "XdCCrrrcccdXXXX",
        "XXdrrrrrrdXXXXX",
        "XXXddddddXXXXXX",
    ]
    s04 = _secret_spec(
        piece_id="secret-04",
        order_index=4,
        slot_position=9.5,
        title={
            "en": "Copper Coffee Pot",
            "tr": "Bakır Cezve",
            "de": "Kupfer-Cezve",
        },
        subtitle={
            "en": "Hammered copper with walnut handle",
            "tr": "Dövme bakır ve ceviz sap",
            "de": "Gehämmertes Kupfer mit Nussbaumgriff",
        },
        hem_ticket={
            "en": "Two spoonfuls of dark roast, slow embers, and a quiet pause before the afternoon folding.",
            "tr": "İki kaşık koyu kahve, kısık ateş ve öğleden sonra katlama işinden önce sakin bir mola.",
            "de": "Zwei Löffel dunkler Kaffee, sanfte Glut und eine stille Pause vor dem Nachmittagsfalten.",
        },
        story_label={"en": "Hammered Cezve", "tr": "Dövme Bakır Cezve", "de": "Gehämmerte Cezve"},
        story_desc={
            "en": "A burnished hammered copper cezve cooling on the stone ledge with a long diagonal walnut handle.",
            "tr": "Taş kenarda soğuyan, uzun ceviz saplı ve üstünden hafif buhar yükselen dövme bakır cezve.",
            "de": "Eine polierte Kupfer-Cezve auf der Steinbrüstung mit langem Nussbaumgriff und feinem Dampf.",
        },
        color_grid=cezve_grid,
        empty_codes={"W", "P"},
    )

    # 5. secret-05 (slot 12.5): Folded Paper Boat — 3D sunlit white vs shaded origami folds + crimson corner stamp
    boat_grid = [
        "XXXXXXXbXXXXXXX",
        "XXXXXXbbbXXXXXX",
        "XXXXXbbbbbXXXXX",
        "XXXXbwwbWbbXXXX",
        "XXXXbwwbWWbbXXX",
        "XXXbwwwbWWbbXXX",
        "XXbwwwwbWWWbbXX",
        "bbXbwwwbWWWbXbb",
        "bWbbwwwbWWWbbWb",
        "bbbbbbbbbbbbbbb",
        "XbbWWWWWWWWWRbX",
        "XXbbWWWWWWWbbXX",
        "XXXbbWWWWWbbXXX",
        "XXXbbbbbbbbbXXX",
        "XXXXbbbbbbbXXXX",
    ]
    s05 = _secret_spec(
        piece_id="secret-05",
        order_index=5,
        slot_position=12.5,
        title={
            "en": "Folded Paper Boat",
            "tr": "Kâğıt Gemi",
            "de": "Papierboot",
        },
        subtitle={
            "en": "Creased from Sunday's newspaper",
            "tr": "Pazar gazetesinden katlanmış",
            "de": "Aus der Sonntagszeitung gefaltet",
        },
        hem_ticket={
            "en": "Left on the parapet after a rainstorm; still waiting for the next rooftop puddle to set sail.",
            "tr": "Bir yaz yağmurundan sonra duvarda unutulmuş; bir sonraki su birikintisinde yüzmeyi bekliyor.",
            "de": "Nach einem Sommerregen auf der Mauer vergessen; wartet auf die nächste Dachpfütze zum Ablegen.",
        },
        story_label={"en": "Origami Boat", "tr": "Gazeteden Gemi", "de": "Origami-Boot"},
        story_desc={
            "en": "A crisp paper boat folded from cream newsprint with slate ink creases and a tiny red corner stamp.",
            "tr": "Kıvrımlarında ince çizgiler ve kenarında küçük kırmızı damgası olan katlanmış kâğıt gemi.",
            "de": "Ein scharf gefaltetes Papierboot aus cremefarbenem Papier mit feinem rotem Eckstempel.",
        },
        color_grid=boat_grid,
        empty_codes={"W"},
    )

    # 6. secret-06 (slot 15.5): Brass Balcony Lantern — crisp airy brass frame, glowing candle flame & wax pillar
    lantern_grid = [
        "XXXXXXDDDXXXXXX",
        "XXXXXDXXXDXXXXX",
        "XXXXXDDDDDXXXXX",
        "XXXDDoooooDDXXX",
        "XDDDoooooooDDDX",
        "XXXDgggggggDXXX",
        "XXXDgggGgggDXXX",
        "XXXDggGWGggDXXX",
        "XXXDggGGGggDXXX",
        "XXXDggWdWggDXXX",
        "XXXDggWdWggDXXX",
        "XXXDgggggggDXXX",
        "XXDDoooooooDDXX",
        "XDDDDDDDDDDDDDX",
        "DDDDDDDDDDDDDDD",
    ]
    s06 = _secret_spec(
        piece_id="secret-06",
        order_index=6,
        slot_position=15.5,
        title={
            "en": "Brass Balcony Lantern",
            "tr": "Balkon Feneri",
            "de": "Balkonlaterne",
        },
        subtitle={
            "en": "Warm candle glow for dusk laundry",
            "tr": "Akşam çamaşırı için sıcak fener",
            "de": "Warmes Kerzenlicht für die Abendwäsche",
        },
        hem_ticket={
            "en": "Lit whenever twilight catches the last heavy carpet still damp on the far end of the line.",
            "tr": "Akşam karanlığı ipin ucundaki son ağır halıyı yakaladığında mutlaka bu fener yanar.",
            "de": "Wird entzündet, wenn die Dämmerung den letzten feuchten Teppich am Ende der Leine einholt.",
        },
        story_label={"en": "Dusk Lantern", "tr": "Akşam Feneri", "de": "Abendlaterne"},
        story_desc={
            "en": "An aged brass balcony lantern sheltering a warm glowing candle behind clear glass panes.",
            "tr": "Sıcak mum alevini cam fanusun içinde koruyan eskitme pirinç balkon feneri.",
            "de": "Eine antike Messinglaterne, die eine warm leuchtende Kerze hinter klarem Glas hütet.",
        },
        color_grid=lantern_grid,
        empty_codes={"g", "W"},
    )

    # 7. secret-07 (slot 18.5): Turkish Double Teapot (Emaye Çaydanlık) — crisp white upper demlik with dark rosette medallion + shiny caramel lower kettle + twin brass handles
    teapot_grid = [
        "XXXXXGGGXXXXXXX",
        "XXXXGGXGGXXXXXX",
        "XXXDWWWWWDDXXXX",
        "DDXGGGGGGGGXXXX",
        "DDWdWWDDWWdGGGG",
        "XDDWWDcCDWWdXXG",
        "XXDDWDcCDWWdXXG",
        "XXXDDWWWWWddXXG",
        "ccXdGGGGGGGdXXX",
        "cccCCPPCCCCdGGG",
        "XccCPPPCCCCdXXG",
        "XXdCPPCCCCCdXXG",
        "XXdCCPPCCCCdXXG",
        "XXdrrrrrrrrdXXX",
        "XXXddddddddXXXX",
    ]
    s07 = _secret_spec(
        piece_id="secret-07",
        order_index=7,
        slot_position=18.5,
        title={
            "en": "Turkish Double Teapot",
            "tr": "Emaye Çaydanlık",
            "de": "Türkische Doppelkanne",
        },
        subtitle={
            "en": "Medallion enamel demlik & caramel kettle",
            "tr": "Madalyonlu beyaz demlik ve karamel altlık",
            "de": "Weißer Aufsatz mit Medaillon & Karamellkessel",
        },
        hem_ticket={
            "en": "Bottom kettle simmering, top medallion demlik steeped dark — nothing pairs with rooftop breeze like fresh tea.",
            "tr": "Altta su fokurdar, üstte madalyonlu beyaz demlik ağır ağır demlenir; çatı rüzgârına en çok taze çay yakışır.",
            "de": "Unten köchelt das Wasser, oben zieht der Tee in der weißen Medaillonkanne — perfekt zur Dachbrise.",
        },
        story_label={"en": "Double Çaydanlık", "tr": "Çift Katlı Çaydanlık", "de": "Doppel-Teekanne"},
        story_desc={
            "en": "A stacked Turkish enamel teapot: patterned ivory demlik with rosette medallion atop a warm caramel kettle with twin brass handles.",
            "tr": "Üstte gül madalyonlu beyaz demliği, altta parlak karamel gövdesi ve ikiz pirinç kulplarıyla iki katlı emaye çaydanlık.",
            "de": "Eine zweistöckige türkische Emaillekanne: weißer Medaillon-Aufsatz auf karamellbraunem Kessel mit zwei Messinggriffen.",
        },
        color_grid=teapot_grid,
        empty_codes={"W", "P"},
    )

    # 8. secret-08 (slot 21.5): Vintage Tabletop Radio — sleek aerial, airy fabric grille, distinct rotary knobs & glowing dial
    radio_grid = [
        "XXbbbXXXXXXXXXX",
        "XXXXbbbXXXXXXXX",
        "XXXXXXbbbXXXXXX",
        "XXXXXXXXbbbXXXX",
        "XdddddddddddddX",
        "dFFFFFFFFFFFFFd",
        "dFgggggggggggFd",
        "dFgWWWWWWWWWgFd",
        "dFgWgggggggWgFd",
        "dFgWWWWWWWWWgFd",
        "dFdddddddddddFd",
        "dFdGWdGGGdWGdFd",
        "dFgWWgggggWWgFd",
        "XdddddddddddddX",
        "XXdddXXXXXdddXX",
    ]
    s08 = _secret_spec(
        piece_id="secret-08",
        order_index=8,
        slot_position=21.5,
        title={
            "en": "Vintage Tabletop Radio",
            "tr": "Eski Kutu Radyo",
            "de": "Altes Tischradio",
        },
        subtitle={
            "en": "Warm walnut case & brass dial",
            "tr": "Ceviz kasa ve ışıklı pirinç kadran",
            "de": "Nussbaumgehäuse & Messingskala",
        },
        hem_ticket={
            "en": "Tuned slightly off-station so old coastal waltzes drift softly out between the drying sheets.",
            "tr": "İstasyonu hafif cızırtılı ayarlı; kuruyan çarşafların arasından eski kıyı ezgileri süzülür.",
            "de": "Leicht neben dem Sender eingestellt, sodass alte Küstenwalzer sanft zwischen den Laken schweben.",
        },
        story_label={"en": "Walnut Radio", "tr": "Ceviz Radyo", "de": "Nussbaum-Radio"},
        story_desc={
            "en": "A retro walnut tabletop box radio with tilted telescopic aerial, woven grille, and warm brass dial.",
            "tr": "Eğik teleskopik antenli, kumaş hoparlör ızgaralı ve pirinç kadranlı 70'ler ceviz masa radyosu.",
            "de": "Ein 70er-Jahre-Holzradio mit schräger Antenne, Stoffgitter und warmer Messingskala.",
        },
        color_grid=radio_grid,
        empty_codes={"W", "g"},
    )

    # 9. secret-09 (slot 24.5): Painted Birdhouse — crisp gable terracotta roof with shingle highlights, teal planks, round doorway & perch
    birdhouse_grid = [
        "XXXXXXXRXXXXXXX",
        "XXXXXXRRRXXXXXX",
        "XXXXXRRPRRXXXXX",
        "XXXXRRPPPRRXXXX",
        "XXXRRPPPPPPRXXX",
        "XXRRPrrrrrPRRXX",
        "XRRdSSSSSSSdRRX",
        "RRXdSWDDDWSdXRR",
        "XXXdWDDDDDWdXXX",
        "XXXdSWDDDWSdXXX",
        "XXXdSgggggSdXXX",
        "XXXdSgFFFgSdXXX",
        "XXXdSgggggSdXXX",
        "XXdFFFFFFFFFdXX",
        "XXdddddddddddXX",
    ]
    s09 = _secret_spec(
        piece_id="secret-09",
        order_index=9,
        slot_position=24.5,
        title={
            "en": "Painted Birdhouse",
            "tr": "Boyalı Kuş Evi",
            "de": "Kleines Vogelhaus",
        },
        subtitle={
            "en": "Tiled roof waiting for the robin",
            "tr": "Kızılgerdanı bekleyen kiremit çatı",
            "de": "Ziegeldach fürs Rotkehlchen",
        },
        hem_ticket={
            "en": "Built from leftover shutter slats and painted weathered teal; every spring a robin checks the perch.",
            "tr": "Artan kepenk çıtalarından yapılıp soluk yeşile boyanmış; her bahar bir kızılgerdan tüneği yoklar.",
            "de": "Aus alten Fensterladenleisten gezimmert und türkisgrün bemalt; jeden Frühling prüft ein Rotkehlchen die Stange.",
        },
        story_label={"en": "Rooftop Birdhouse", "tr": "Çatı Kuş Evi", "de": "Dach-Vogelhaus"},
        story_desc={
            "en": "A cozy wooden birdhouse with a pitched terracotta shingle roof, teal walls, round entry hole, and perch.",
            "tr": "Kiremit çatılı, soluk yeşil ahşap duvarlı, yuvarlak girişli ve tünekli küçük kuş evi.",
            "de": "Ein gemütliches Holz-Vogelhaus mit Terrakotta-Ziegeldach, türkisgrünen Wänden, Schlupfloch und Stange.",
        },
        color_grid=birdhouse_grid,
        empty_codes={"P", "g", "W"},
    )

    return [s01, s02, s03, s04, s05, s06, s07, s08, s09]
