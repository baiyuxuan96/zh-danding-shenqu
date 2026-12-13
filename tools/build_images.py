"""Build data/images.js from the Commons metadata collected by fetch_commons.py / fetch_files.py.
Picks, for every canto, a main Doré plate plus a few extra plates (Doré, Blake, Botticelli).
Only files whose Commons licence reads "Public domain" are used."""
import json, re, html, urllib.parse
J = lambda p: json.load(open(p, encoding="utf-8"))
dore, others, extra = J("tools/dore.json"), J("tools/others.json"), J("tools/extra.json")
REALMS = [("inferno", "Inferno", "inf", 34, "地獄篇"), ("purgatorio", "Purgatorio", "pur", 33, "煉獄篇"), ("paradiso", "Paradiso", "par", 33, "天堂篇")]

def clean(recs):
    out = {}
    for r in recs:
        if r.get("thumb") and r["title"] not in out: out[r["title"]] = r
    return [r for r in out.values() if r["license"].lower().startswith("public domain")]

def strip(s): return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s or ""))).strip()

def entry(r, artist, artistZh, titleZh, date, collection):
    t = r["thumb"].split("?")[0].replace("thumb.wikimedia.org", "upload.wikimedia.org")
    m = re.match(r"(.*/thumb/(.+?)/)(\d+)px-([^/]+)$", t)
    if m:
        src = m.group(1) + "{w}px-" + m.group(4)
        orig = "https://upload.wikimedia.org/wikipedia/commons/" + m.group(2)
    else:
        src = orig = t
    name = r["title"][5:]
    return {"src": src, "orig": orig, "w": r["w"], "h": r["h"], "page": r["page"], "license": "公有領域（Public domain）",
            "artist": artist, "artistZh": artistZh, "title": re.sub(r"\.(jpe?g|png|tiff?)$", "", name, flags=re.I),
            "titleZh": titleZh, "date": date, "collection": collection}

images, sets = {}, {}
DORE_DATE = {"inferno": "1861 年出版", "purgatorio": "1868 年出版", "paradiso": "1868 年出版"}
def dore_coll(r):
    if "Gottliche" in r["title"] or re.search(r"\(14\d{7}\)", r["title"]):
        return "德文版《神曲》（1870–71）書中插圖掃描，Internet Archive Book Images"
    c = strip(r.get("credit"))
    return (c[:110] + "…") if len(c) > 110 else c or "Wikimedia Commons"

blake = clean(others["Category:William Blake's illustrations to the Divine Comedy"])
bott = clean(others["Category:Sandro Botticelli's illustrations to the Divine Comedy"])
def find(lst, pat):
    c = [r for r in lst if re.search(pat, r["title"])]
    c.sort(key=lambda r: -(r["w"] or 0))
    return c[0] if c else None

BLAKE = {("inferno", 1): r"object 1 Butlin 812-1Dante Running", ("inferno", 2): r"Butlin 812-3 The Mission of Virgil",
         ("inferno", 3): r"Butlin 812-4 The Inscription", ("inferno", 4): r"Homer and the Ancient Poets Blake",
         ("inferno", 5): r"Butlin 812-10 The Circle of the Lustful", ("inferno", 6): r"Butlin 812-11 recto\) The Circle of the Gluttons",
         ("inferno", 7): r"Butlin 812-14 Plutus", ("inferno", 8): r"Butlin 812-17 Dante and Virgil about to Pass",
         ("inferno", 10): r"Blake Dante Hell X Farinata", ("inferno", 12): r"Blake Dante Hell XII\.", ("inferno", 13): r"The Wood of the Self-Murderers",
         ("inferno", 14): r"Capaneum", ("inferno", 17): r"Geryon Conveying", ("inferno", 22): r"Butlin 812-42\) The Baffled Devils",
         ("inferno", 25): r"Butlin 812-51 recto\) The Six-Footed", ("inferno", 26): r"Blake Dante Hell XXVI Ulisses",
         ("inferno", 29): r"Bentley 448-6\) The Pit of Disease", ("inferno", 32): r"Butlin 812-65 Dante Striking",
         ("inferno", 33): r"Blake Hell 33 Ugolino", ("inferno", 34): r"Blake Hell 34 Lucifer",
         ("purgatorio", 1): r"Blake Dante Purgatory I ", ("purgatorio", 30): r"Beatrice Addressing Dante \(by William Blake\)\.jpg",
         ("paradiso", 25): r"St Peter and St James with Dante", ("paradiso", 30): r"Dante in the Empyrean Drinking"}

for realm, Rit, ab, count, zh in REALMS:
    for n in range(1, count + 1):
        cat = f"Category:Gustave Doré - {Rit} Canto {n:02d}"
        recs = clean(dore.get(cat, []))
        chosen = []
        plates = sorted([r for r in recs if re.search(r"Dante Alighieri - Inferno - Plate (\d+)", r["title"])],
                        key=lambda r: int(re.search(r"Plate (\d+)", r["title"]).group(1)))
        ia, seen = [], set()
        for r in sorted(recs, key=lambda r: r["title"]):
            m = re.search(r"\((14\d{7})\)", r["title"])
            if m and m.group(1) not in seen and (r["w"] or 0) > 1500:
                seen.add(m.group(1)); ia.append(r)
        if realm == "inferno" and plates: chosen = plates
        elif ia: chosen = ia
        else:
            big = sorted([r for r in recs if (r["w"] or 0) >= 1500 and "Astronomy" not in r["title"]], key=lambda r: -r["w"])
            small = sorted([r for r in recs if re.match(r"File:(Pur \d\d|Par \d\d|Inferno Canto \d+ )", r["title"])], key=lambda r: -r["w"])
            chosen = big[:1] or small[:1]
        ids = []
        for i, r in enumerate(chosen[:4]):
            k = f"{ab}{n:02d}" + ("" if i == 0 else "bcd"[i - 1])
            images[k] = entry(r, "Gustave Doré", "古斯塔夫·多雷", f"《{zh}》第 {n} 曲插圖" + (f"（之{i + 1}）" if len(chosen) > 1 else ""),
                              DORE_DATE[realm], dore_coll(r))
            ids.append(k)
        if (realm, n) in BLAKE:
            r = find(blake, BLAKE[(realm, n)])
            if r:
                k = f"{ab}{n:02d}-blake"
                images[k] = entry(r, "William Blake", "威廉·布萊克", f"布萊克為《{zh}》第 {n} 曲所繪水彩", "1824–1827 年",
                                  strip(r.get("credit"))[:110] or "Wikimedia Commons")
                ids.append(k)
        r = find(bott, rf"Kupferstichkabinett - Botticelli, {Rit} {n}(,1)?\.jpg$") or find(bott, rf"^File:Botticelli, {Rit} {n}(,1)?\.jpg$")
        if r is None and realm == "inferno" and n == 16: r = find(bott, r"Inf 16, sandro botticelli")
        if r:
            k = f"{ab}{n:02d}-bott"
            images[k] = entry(r, "Sandro Botticelli", "桑德羅·波提切利", f"波提切利為《{zh}》第 {n} 曲所繪素描", "約 1480–1495 年",
                              "柏林國家博物館版畫素描館（Kupferstichkabinett）" if "Kupferstichkabinett" in r["title"] else (strip(r.get("credit"))[:110] or "Wikimedia Commons"))
            ids.append(k)
        sets[f"{realm}-{n}"] = ids

# 天堂篇第 31 曲有兩幅多雷插圖：光之玫瑰移到第 33 曲（全詩終點），聖母那幅留在第 31 曲
if "par31b" in images:
    images["par33"] = dict(images["par31"], titleZh="《天堂篇》至高天的光之玫瑰（多雷為第 31 曲所作）")
    images["par31"] = dict(images["par31b"], titleZh="《天堂篇》第 31 曲插圖"); del images["par31b"]
    sets["paradiso-31"] = [k for k in sets["paradiso-31"] if k != "par31b"]
    sets["paradiso-33"] = ["par33"] + sets["paradiso-33"]
X = {r["title"]: r for r in extra.values()}
def add(k, title, artist, artistZh, titleZh, date, coll):
    r = X[title]; assert r["license"].lower().startswith("public domain"), title
    images[k] = entry(r, artist, artistZh, titleZh, date, coll)
add("portrait-dante", "File:Sandro Botticelli - Portrait of Dante - WGA02802.jpg", "Sandro Botticelli", "桑德羅·波提切利", "但丁肖像", "1495 年", "私人收藏（日內瓦）")
add("portrait-virgil", "File:Gustave Doré - Dante Alighieri - Inferno - Plate 4 (Dante meets Virgil).jpg", "Gustave Doré", "古斯塔夫·多雷", "但丁遇見維吉爾（《地獄篇》第 1 曲）", "1861 年出版", "Wikimedia Commons")
add("portrait-beatrice", "File:Henry Holiday - Dante and Beatrice - Google Art Project.jpg", "Henry Holiday", "亨利·霍利迪", "但丁與貝雅特麗采", "1883 年", "英國利物浦沃克美術館（Walker Art Gallery）")
add("michelino", "File:Domenico di Michelino - Dante and the Three Kingdoms - WGA06421.jpg", "Domenico di Michelino", "多梅尼科·迪·米凱利諾", "但丁與三個國度", "1465 年", "義大利佛羅倫斯主教座堂")
add("bott-map", "File:Botticelli ChartOfDantesHell.jpg", "Sandro Botticelli", "桑德羅·波提切利", "地獄圖", "約 1480–1490 年", "梵蒂岡宗座圖書館")
add("blake-beatrice", "File:Beatrice Addressing Dante (by William Blake).jpg", "William Blake", "威廉·布萊克", "貝雅特麗采從戰車上對但丁說話", "1824–1827 年", "倫敦泰特美術館")

missing = [k for k, v in sets.items() if not v]
js = "/* 自動產生：python tools/build_images.py（資料來源：Wikimedia Commons，皆已核對為公有領域） */\n"
js += "window.DC = window.DC || {};\nDC.images = " + json.dumps(images, ensure_ascii=False, indent=0) + ";\n"
js += "DC.imageSets = " + json.dumps(sets, ensure_ascii=False) + ";\n"
open("data/images.js", "w", encoding="utf-8").write(js)
print(len(images), "images; cantos without any image:", missing)
print({k: len(v) for k, v in sets.items() if len(v) < 2})
