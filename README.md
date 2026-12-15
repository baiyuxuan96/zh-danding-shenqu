# 神曲之旅

A Traditional Chinese illustrated retelling of Dante's *Divine Comedy* for readers aged 10–16. It is a static site with no build step: open `index.html` directly, or serve the folder with any static host (for example `python -m http.server`).

## Structure

| Path | Contents |
|---|---|
| `index.html` | Page shell. Loads the data files first, then the scripts. |
| `css/style.css` | Visual design. Each realm has its own colour variables. `--depth` (0–1) makes Hell darker and Paradise brighter as the reader goes further. |
| `js/app.js` | Hash router and the page views: home, realm intros, cantos, map, index, topics, credits. Also scroll reveals, parallax, and the lightbox. |
| `js/map.js` | SVG maps of the three realms (Hell's funnel, the mountain of Purgatory, the heavenly spheres), drawn with read, current, next and unknown states. |
| `js/audio.js` | Background music manager (`DCAudio`): picks the track for the current section, crossfades, and draws the floating music button. |
| `audio/` | The four soundtracks: `main-menu.mp3` (homepage and all other pages), `inferno.mp3`, `purgatory.mp3`, `paradise.mp3`. |
| `js/progress.js` | Reading progress, kept in `localStorage` only. |
| `data/realms.js` | Map regions for each realm, which cantos belong to them, the figures met there, and the three main characters. |
| `data/topics.js` | Realm introductions and the "認識但丁的世界" background articles. |
| `data/inferno-a.js`, `inferno-b.js` | Inferno 1–34, full versions. |
| `data/purgatorio-a.js`, `purgatorio-b.js` | Purgatorio cantos 1–17 and 18–33, full versions (they override the synopses in `purgatorio.js`). |
| `data/paradiso-a.js`, `paradiso-b.js` | Paradiso cantos 1–17 and 18–33, full versions. |
| `data/purgatorio.js`, `paradiso.js` | Synopsis versions of all 33 cantos each, kept as a fallback. All 100 cantos now have full versions. |
| `data/images.js` | Generated image registry. Do not edit by hand. |
| `tools/` | Scripts that fetch Wikimedia Commons metadata and rebuild `images.js`. |

## Canto fields

Full version: `n, title, hook, place, where, sections[{h, p[]}], quotes[{it, zh, lines, why}], discover[{tag, t, d}], next`

Synopsis version: `n, title, hook, summary, quotes?`

- To upgrade a canto, add the full-version fields to its entry.
- `discover.tag` is one of `history`, `myth`, `faith`, `dante`, `symbol` or `life`. Each tag shows as a coloured label that separates historical fact, classical myth, Christian tradition and Dante's own inventions.
- Mark emphasis inside paragraphs with `**粗體**`.

## Images

- Every image comes from Wikimedia Commons, and each file was checked as "Public domain" before use. The images are Doré's engravings (1861 and 1868), Blake's watercolours (1824–27) and Botticelli's drawings (c. 1480–95), plus a few portraits.
- To rebuild the registry:

  ```
  python tools/fetch_commons.py tools/dore.json "Category:Gustave Doré - Inferno Canto 01" …
  python tools/build_images.py
  ```

- To use a different image for a canto, set `img: 'id'` on that canto, or set `plates: [...]` to choose its inline illustrations.

## Music

`app.js` tells `DCAudio` which section the reader is in after every page change: `inferno`, `purgatorio` or `paradiso` for the realm pages and cantos, and `main` for everything else (homepage, map, canto index, articles, credits).

- Each track loops. Moving between pages of the same section never restarts it.
- When the section changes, the new track fades in over 10 seconds while the old one fades out over 5. Each track keeps its position, so returning to a realm continues where it stopped.
- A track is downloaded only the first time its section is visited.
- The button in the bottom-right corner opens a popover with an on/off switch and a 0–100% volume slider (default 35%). Both are saved in `localStorage` under `dc-audio-v1`. When music is off, nothing plays and no audio is downloaded.
- If the browser blocks autoplay, the button shows a dashed ring and a short hint, and music starts with the reader's first click, tap or key press.
- To swap a track, replace the file in `audio/` with one of the same name, or change the paths at the top of `js/audio.js`.

## Text and copyright

All retellings, explanations and quotation translations are original to this site. The quotations are translated directly from Dante's public-domain Italian text; no modern translation was used.
