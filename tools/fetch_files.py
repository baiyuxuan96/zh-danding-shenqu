"""Fetch metadata for specific Commons files. Usage: python tools/fetch_files.py out.json "File:A.jpg" ..."""
import sys, json, urllib.request, urllib.parse, time
UA = {"User-Agent": "divine-comedy-edu-site/0.1 (educational, non-commercial)"}
p = dict(action="query", titles="|".join(sys.argv[2:]), prop="imageinfo", iiprop="url|extmetadata|size", iiurlwidth=1600,
         iiextmetadatafilter="LicenseShortName|Artist|DateTimeOriginal|ImageDescription|Credit", format="json")
d = json.load(urllib.request.urlopen(urllib.request.Request("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(p), headers=UA), timeout=60))
out = {}
for pg in d["query"]["pages"].values():
    ii = (pg.get("imageinfo") or [{}])[0]; em = ii.get("extmetadata", {}); g = lambda k: (em.get(k) or {}).get("value", "")
    out[pg["title"]] = {"title": pg["title"], "thumb": ii.get("thumburl"), "w": ii.get("width"), "h": ii.get("height"), "page": ii.get("descriptionurl"),
        "license": g("LicenseShortName"), "artist": g("Artist")[:200], "date": g("DateTimeOriginal")[:120], "credit": g("Credit")[:200], "missing": "missing" in pg}
json.dump(out, open(sys.argv[1], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for k, v in out.items(): print(k[5:80], v["w"], v["license"], v["missing"], (v["credit"] or "")[:80])
