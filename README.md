# Game Guides

Walkthroughs and trophy, achievement and RetroAchievements guides, published with
GitHub Pages at <https://mannydhesi.github.io/game-guides/>.

The guides are read on a phone and tablet, and inside a game launcher's in-game
overlay on PC and on a Legion Go 2 (1920×1200, controller only). **Every guide must
follow the rules below.** They exist so the launcher can find guides, drive them from a
controller and link straight to an achievement.

## Layout

```
index.html            hub page: one tile per guide (see the TILE TEMPLATE comment in it)
guides.json           machine-readable index of every guide (for the launcher)
assets/guide.css      shared layout; each guide sets its theme with CSS custom properties
assets/guide.js       shared navigation + the window.GameGuide API
img/                  hub artwork: <folder>-hero.jpg, <folder>-logo.png
<folder>/index.html   one guide
<folder>/img/         that guide's own images, maps and diagrams
```

## 1. Folders and `guides.json`

**Folder name** = the game's IGDB slug (from its `igdb.com/games/<slug>` URL), for
example `grand-theft-auto-vi`. If the same game has separate guides per platform,
each gets its own folder named `<slug>-<platform>` (`grand-theft-auto-vi-ps5`). Use the
plain slug when there's only one platform.

**Platform codes:** `pc`, `ps1`, `ps2`, `ps3`, `ps4`, `ps5`, `psp`, `vita`, `xbox`,
`x360`, `xone`, `xsx`, `gc`, `wii`, `wiiu`, `switch`, `n64`, `snes`, `nes`, `gb`, `gbc`,
`gba`, `nds`, `3ds`, `md`, `saturn`, `dc`.

**`guides.json`** sits at the site root. Update it whenever a guide is added or changed
(keep it sorted newest `updated` first):

```json
[{ "slug": "pokemon-colosseum", "igdb": 1234, "name": "Pokémon Colosseum",
   "platforms": ["gc"], "path": "pokemon-colosseum/", "kind": "retroachievements",
   "updated": "2026-12-12" }]
```

| Field | Meaning |
|---|---|
| `slug` | The game's IGDB slug (without any platform suffix). |
| `igdb` | The game's numeric IGDB id. `null` only while it can't be confirmed; never guess. |
| `name` | The full IGDB title. |
| `platforms` | Platform codes this guide covers. |
| `path` | Folder, relative to the site root, with a trailing slash. |
| `kind` | `retroachievements`, `trophies`, `achievements` or `walkthrough`. |
| `updated` | `YYYY-MM-DD` of the last change to the guide; same date as its hub tile. |

## 2. Script API: `window.GameGuide`

`assets/guide.js` exposes this for the launcher. Every guide must load it and use the
standard markup (`.page` sections, the `.pad-toggle` button) so the API works.

| Call | Does |
|---|---|
| `GameGuide.pages()` | `[{ id, title }]` for every `.page`, in document order. `title` is the page's `data-title` if set, else its first `h1`/`h2`. |
| `GameGuide.current()` | The id of the page showing. |
| `GameGuide.show(id)` | Shows that page, or the page containing that element (opening any `<details>` around it and scrolling to it), exactly like a tab link. Returns the page id. |
| `GameGuide.next()` / `GameGuide.prev()` | Moves one page forward or back (stops at the ends). Returns the new page id. |
| `GameGuide.setPad("xb" \| "alt")` | Sets the controller prompts without touching the toggle button. `alt` is the guide's second labelling (PlayStation, or the original retro console). |
| `document` event `guide:page` | Fires whenever the page changes, with `detail: { id }`. Also fires once on load. |

Calls made before the DOM is ready are run once it is. `show`, `next` and `prev` move
keyboard focus to the new page, so Tab carries on from there.

The existing rules still hold: **never change `location.hash`** (it triggers an "Open
Link" dialog in some in-app browsers), strip in-page `href`s once JS runs, and **no
storage** of any kind (no localStorage, sessionStorage, cookies or IndexedDB). The
launcher remembers the page per game itself.

## 3. Achievement anchors

Every achievement or trophy entry (`.tro`) gets **both** `id="ach-<id>"` and
`data-ach="ach-<id>"`, so the launcher can open the guide at an achievement
(`GameGuide.show("ach-<id>")`) and mark ones already unlocked.

- **RetroAchievements guides:** `<id>` is RetroAchievements' numeric achievement id
  (`ach-229593`), including subset achievements.
- **Trophy and achievement guides:** `<id>` is the trophy or achievement name made into
  a slug:
  1. strip accents (é → e)
  2. lower-case
  3. delete apostrophes (`'` and `’`)
  4. turn every other run of non-letters/digits into one hyphen
  5. trim hyphens from the ends

  So "The End of the Beginning" → `ach-the-end-of-the-beginning`, and
  "Vice City, Baby!" → `ach-vice-city-baby`.

Any in-page links that pointed at an old id must be updated to the new one.

## 4. Missable and collectible items

- Every walkthrough entry (`.entry`) and every achievement (`.tro`) carries `data-cat`:
  space-separated categories, used by the guide's own filter chips.
  - Entries start with a general kind: `story`, `side`, `por` (point of no return),
    `collect`, `boss`, `save`, `tip`, `anytime`, `missable` or `bug`.
  - Collectibles also name their type: `collect wasp`, `collect card`,
    `collect item`, `collect snag`.
- Anything that can be permanently missed also gets `data-missable="true"`, whether
  it's an entry or an achievement. That's how the launcher lists missables before you
  start.

## 5. Offline friendly

Everything a page needs lives in this repo: images, SVG maps, CSS, JS and hub artwork.

- **Google Fonts** are the only outside resource allowed, and only with a system font
  fallback already in the font stack.
- **No hotlinked images, outside scripts, analytics or trackers.**
- **Links out to source pages are fine.** They're links, not resources the page needs.

## 6. Controller and TV friendly

- **Keyboard reachable:** every link, button, chip and `<summary>` is reachable with
  Tab and works with Enter (and Space for buttons). In-page links get `role="link"` and
  `tabindex="0"` from the script.
- **Visible focus:** a clear outline on everything focusable. `assets/guide.css` sets a
  3px outline with `!important`; don't override it with `outline: none`.
- **Text at least 16px** everywhere, including tags, captions, tab labels and footers:
  no `font-size` below `1rem` / `1em` / `16px`. Text inside SVG maps should also come
  out at 16px or more at the size the map is shown.
- **Nothing depends on hover.** Hover may add emphasis, but anything shown on hover must
  also show on focus, or all the time.

## Guide page rules (from the original brief)

- Every page exists as real HTML; nothing is built by JavaScript at load.
- **Navigation works with JavaScript off**, using CSS `:target`:
  - the home page shows by default
  - `.page:has(:target)` keeps a chapter open when a link points inside it
  - never hide a page with a bare ID selector
- **Hide JS-only controls without JavaScript:** filter chips and toggles are hidden
  unless `html.js` is set.
- **Controller prompts:** both labellings are in the HTML as `.kx` (Xbox) and `.kp`
  (alternative), and `body.pad-xb` or `body.pad-ps` picks which one shows.
- **Spoilers** sit behind `<details>`.
- **Sticky header offsets:** jump targets use `scroll-margin-top`.
- **Mobile layout:** a bottom tab bar on phones, which scrolls sideways if the labels
  don't fit at 16px, and a side rail from 1000px wide.
- **Own words only:** directions are written in our own words, and source screenshots
  are never embedded.

## Checks before publishing

`tools/check_guides.py` runs all of these for every guide listed in `guides.json`
(needs Python Playwright with Chromium):

```
python3 tools/check_guides.py "$PWD"
```

It prints `ALL CHECKS PASSED` or a list of problems per guide, and saves screenshots to
`/tmp` to look at. It covers headless runs at 390×844 and 1920×1200, with JavaScript on
and off.

- **Navigation and API:**
  - pages render and navigation works
  - every `GameGuide` call behaves as described, and `guide:page` fires
  - `location.hash` stays empty after clicking around
- **Anchors and data:**
  - every `.tro` has a unique `ach-` id matching its `data-ach`
  - every in-page link target exists
  - `guides.json` matches the hub tiles
- **Accessibility and offline:**
  - no visible text renders below 16px
  - every focusable element shows an outline
  - no resource loads from outside the repo except Google Fonts
- **Console:** no errors.
