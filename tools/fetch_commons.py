"""Collect Wikimedia Commons file metadata (thumbnail URL, licence, artist) for categories.
Usage: python tools/fetch_commons.py out.json "Category:A" "Category:B" ...
Polite: one request per category (generator), 4 s pause, honours 429.
"""
import sys, json, urllib.request, urllib.parse, time, os
API = "https://commons.wikimedia.org/w/api.php"
UA = {"User-Agent": "divine-comedy-edu-site/0.1 (educational, non-commercial)"}
def call(p):
    p = dict(p, format="json")
    url = API + "?" + urllib.parse.urlencode(p)
    for i in range(8):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return json.load(r)
        except Exception as e:
            time.sleep(10 + i * 10)
    raise SystemExit("failed " + url)
out = json.load(open(sys.argv[1], encoding="utf-8")) if os.path.exists(sys.argv[1]) else {}
for cat in sys.argv[2:]:
    if cat in out: continue
    recs, cont = [], {}
    while True:
        d = call(dict(action="query", generator="categorymembers", gcmtitle=cat, gcmtype="file", gcmlimit=100,
                      prop="imageinfo", iiprop="url|extmetadata|size", iiurlwidth=1600,
                      iiextmetadatafilter="LicenseShortName|Artist|DateTimeOriginal|ImageDescription|Credit", **cont))
        for pg in (d.get("query") or {}).get("pages", {}).values():
            ii = (pg.get("imageinfo") or [{}])[0]
            em = ii.get("extmetadata", {})
            g = lambda k: (em.get(k) or {}).get("value", "")
            recs.append({"title": pg["title"], "thumb": ii.get("thumburl"), "w": ii.get("width"), "h": ii.get("height"),
                         "page": ii.get("descriptionurl"), "license": g("LicenseShortName"), "artist": g("Artist")[:200],
                         "date": g("DateTimeOriginal")[:120], "desc": g("ImageDescription")[:300], "credit": g("Credit")[:200]})
        time.sleep(4)
        if "continue" not in d: break
        cont = {k: v for k, v in d["continue"].items()}
    out[cat] = recs
    print(cat, len(recs), file=sys.stderr, flush=True)
    json.dump(out, open(sys.argv[1], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
