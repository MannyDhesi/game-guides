"""Checks every guide against README rules. Usage: python3 check_guides.py ROOT"""
import sys, json, re
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT = sys.argv[1].rstrip('/')
GUIDES = [g['path'].rstrip('/') for g in json.load(open(ROOT + '/guides.json'))]
ALLOWED = ('fonts.googleapis.com', 'fonts.gstatic.com')
problems = {}

def note(g, msg):
    problems.setdefault(g, []).append(msg)

SMALL_TEXT_JS = r"""() => {
  const out = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const t = walk.currentNode; if (!t.textContent.trim()) continue;
    const el = t.parentElement; if (!el || el.closest('svg,script,style,.sr-only')) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const fs = parseFloat(cs.fontSize);
    if (fs < 15.95) out.push(fs.toFixed(1) + 'px ' + el.tagName.toLowerCase() + '.' + (el.className || '') + ': ' + t.textContent.trim().slice(0, 30));
  }
  return out;
}"""

with sync_playwright() as p:
    b = p.chromium.launch()
    for g in GUIDES:
        url = f'file://{ROOT}/{g}/index.html'
        ctx = b.new_context(viewport={'width': 1920, 'height': 1200})
        pg = ctx.new_page()
        errs, ext = [], set()
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('request', lambda r: (urlparse(r.url).scheme in ('http', 'https') and urlparse(r.url).hostname not in ALLOWED) and ext.add(r.url))
        pg.add_init_script("window.__ev=[];document.addEventListener('guide:page',e=>window.__ev.push(e.detail.id));")
        pg.goto(url); pg.wait_for_timeout(400)

        # --- API ---
        api = pg.evaluate("typeof window.GameGuide==='object' && ['pages','current','show','next','prev','setPad'].every(k=>typeof GameGuide[k]==='function')")
        if not api: note(g, 'GameGuide API missing'); continue
        pages = pg.evaluate("GameGuide.pages()")
        if not pages or any(not x['id'] or not x['title'] for x in pages): note(g, f'pages() bad: {pages[:3]}')
        if pg.evaluate("GameGuide.current()") != pages[0]['id'] and pg.evaluate("GameGuide.current()") != 'home':
            note(g, 'current() not home on load')
        if not pg.evaluate("window.__ev.length"): note(g, 'guide:page did not fire on load')
        for x in pages:
            r = pg.evaluate(f"GameGuide.show({json.dumps(x['id'])})")
            vis = pg.evaluate("[...document.querySelectorAll('.page')].filter(p=>getComputedStyle(p).display!=='none').map(p=>p.id)")
            if r != x['id'] or vis != [x['id']] or pg.evaluate("GameGuide.current()") != x['id']:
                note(g, f"show({x['id']}) -> {r}, visible {vis}")
        pg.evaluate(f"GameGuide.show({json.dumps(pages[0]['id'])})")
        seq = [pg.evaluate("GameGuide.next()") for _ in range(len(pages) + 1)]
        if seq[:len(pages) - 1] != [x['id'] for x in pages[1:]] or seq[-1] != pages[-1]['id']:
            note(g, f'next() sequence wrong: {seq}')
        back = [pg.evaluate("GameGuide.prev()") for _ in range(len(pages) + 1)]
        if back[-1] != pages[0]['id']: note(g, 'prev() did not stop at first page')
        before = pg.evaluate("window.__ev.length"); pg.evaluate(f"GameGuide.show({json.dumps(pages[2]['id'])})")
        if pg.evaluate("window.__ev[window.__ev.length-1]") != pages[2]['id'] or pg.evaluate("window.__ev.length") != before + 1:
            note(g, 'guide:page detail wrong')
        for mode, cls, shown in (('xb', 'pad-xb', '.kx'), ('alt', 'pad-ps', '.kp'), ('xb', 'pad-xb', '.kx')):
            pg.evaluate(f"GameGuide.setPad('{mode}')")
            ok = pg.evaluate(f"document.body.classList.contains('{cls}')")
            hidden_other = pg.evaluate(f"[...document.querySelectorAll('{'.kp' if shown=='.kx' else '.kx'}')].every(e=>getComputedStyle(e).display==='none')")
            if not ok or not hidden_other: note(g, f'setPad({mode}) failed')

        # --- achievements ---
        tros = pg.evaluate("[...document.querySelectorAll('.tro')].map(t=>[t.id,t.dataset.ach||''])")
        bad = [t for t in tros if not t[0].startswith('ach-') or t[0] != t[1]]
        ids = [t[0] for t in tros]
        if bad: note(g, f'{len(bad)} achievements without matching ach- id/data-ach: {bad[:3]}')
        if len(ids) != len(set(ids)): note(g, 'duplicate achievement ids')
        if pg.evaluate("document.querySelectorAll('[id]').length") != pg.evaluate("new Set([...document.querySelectorAll('[id]')].map(e=>e.id)).size"):
            note(g, 'duplicate element ids in page')
        last = ids[len(ids) // 2]
        r = pg.evaluate(f"GameGuide.show('{last}')")
        inview = pg.evaluate(f"(()=>{{const e=document.getElementById('{last}');const r=e.getBoundingClientRect();return r.height>0 && r.top>=0 && r.top<innerHeight}})()")
        if not inview: note(g, f'show({last}) did not bring the achievement into view')
        miss_t = pg.evaluate("document.querySelectorAll('.tro[data-missable=true]').length")
        miss_e = pg.evaluate("document.querySelectorAll('.entry[data-missable=true]').length")
        no_cat = pg.evaluate("document.querySelectorAll('.entry:not([data-cat]), .tro:not([data-cat])').length")
        if no_cat: note(g, f'{no_cat} entries/achievements without data-cat')

        # --- links ---
        if pg.evaluate("document.querySelectorAll('a[href^=\"#\"]').length"): note(g, 'a[href^="#"] left in DOM')
        dead = pg.evaluate("[...document.querySelectorAll('[data-target]')].map(a=>a.dataset.target).filter(t=>!document.getElementById(t.slice(1)))")
        if dead: note(g, f'{len(dead)} in-page links to missing ids: {sorted(set(dead))[:5]}')
        for i in range(min(6, pg.evaluate("document.querySelectorAll('.g-rail [data-target]').length"))):
            pg.locator('.g-rail [data-target]').nth(i).click()
        if pg.evaluate("location.hash"): note(g, 'location.hash changed')

        # --- 16px text: every page, all <details> opened ---
        small = set()
        for x in pages:
            pg.evaluate(f"GameGuide.show({json.dumps(x['id'])})")
            pg.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)")
            small.update(pg.evaluate(SMALL_TEXT_JS))
        if small: note(g, f'{len(small)} text runs under 16px at 1920: {sorted(small)[:6]}')

        # --- focus outlines: tab through the first 60 stops ---
        pg.evaluate(f"GameGuide.show({json.dumps(pages[0]['id'])})")
        pg.evaluate("document.activeElement && document.activeElement.blur()")
        nofocus = []
        for _ in range(60):
            pg.keyboard.press('Tab')
            info = pg.evaluate("(()=>{const e=document.activeElement;if(!e||e===document.body)return null;const cs=getComputedStyle(e);return [e.tagName+'.'+e.className, cs.outlineStyle, parseFloat(cs.outlineWidth)]})()")
            if info and (info[1] == 'none' or info[2] < 2): nofocus.append(info[0])
        if nofocus: note(g, f'focus without outline: {sorted(set(nofocus))[:5]}')
        # Enter on a focused in-page link navigates
        pg.evaluate("GameGuide.show('home')" if pg.evaluate("!!document.getElementById('home')") else "0")
        first = pg.locator('.g-rail [data-target]').nth(1)
        tgt = first.get_attribute('data-target'); first.focus(); pg.keyboard.press('Enter')
        if pg.evaluate("GameGuide.current()") != tgt[1:] and not pg.evaluate(f"!!document.getElementById('{tgt[1:]}').closest('.page.active')"):
            note(g, 'Enter on a rail link did not navigate')

        if ext: note(g, f'outside resources: {sorted(ext)[:4]}')
        if errs: note(g, f'console errors: {errs[:3]}')
        print(f'{g}: {len(pages)} pages, {len(tros)} achievements, missable {miss_t} achievements + {miss_e} entries')
        pg.screenshot(path=f'/tmp/{g}-1920.png')
        ctx.close()

        # --- phone width: small text and layout screenshot ---
        ctx = b.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page(); pg.goto(url); pg.wait_for_timeout(300)
        small = pg.evaluate(SMALL_TEXT_JS)
        if small: note(g, f'{len(small)} text runs under 16px at phone width: {small[:4]}')
        over = pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
        if over: note(g, 'page scrolls sideways at phone width')
        pg.screenshot(path=f'/tmp/{g}-phone.png'); ctx.close()

        # --- JavaScript off ---
        ctx = b.new_context(java_script_enabled=False, viewport={'width': 390, 'height': 844}); pg = ctx.new_page()
        pg.goto(url)
        if pg.evaluate("[...document.querySelectorAll('.page')].filter(p=>getComputedStyle(p).display!=='none').map(p=>p.id)") != ['home']:
            note(g, 'no-JS: home not the only page shown')
        other = pages[2]['id']
        pg.goto(url + '#' + other)
        if pg.evaluate("[...document.querySelectorAll('.page')].filter(p=>getComputedStyle(p).display!=='none').map(p=>p.id)") != [other]:
            note(g, f'no-JS: #{other} did not show only that page')
        pg.goto(url + '#' + last)
        if pg.evaluate("[...document.querySelectorAll('.page')].filter(p=>getComputedStyle(p).display!=='none').length") != 1 or \
           not pg.evaluate(f"getComputedStyle(document.getElementById('{last}').closest('.page')).display!=='none'"):
            note(g, 'no-JS: achievement anchor did not keep its page open')
        ctx.close()
    b.close()

print(json.dumps(problems, indent=1) if problems else 'ALL CHECKS PASSED')
