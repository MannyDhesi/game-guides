/* Shared guide script. Loaded (not deferred) in <head>: marks JS as
   available straight away, then wires navigation once the DOM is ready.
   Rules: never touch location.hash, strip in-page hrefs, no storage.

   Public API for the game launcher overlay (see README.md):
     GameGuide.pages()    -> [{ id, title }] for every .page, in order
     GameGuide.current()  -> id of the page showing
     GameGuide.show(id)   -> show that page, or the page holding that element
     GameGuide.next() / GameGuide.prev() -> move one page (no wrap); return the new id
     GameGuide.setPad("xb" | "alt") -> controller prompts, without the toggle
     document fires "guide:page" with detail { id } whenever the page changes. */
(function () {
  "use strict";
  var root = document.documentElement;
  root.classList.add("js");

  function pageOf(el) {
    return el && el.closest ? el.closest(".page") : null;
  }

  function markNav(pageId) {
    var links = document.querySelectorAll(".g-tabs [data-target], .g-rail [data-target]");
    for (var i = 0; i < links.length; i++) {
      var t = links[i].getAttribute("data-target");
      links[i].classList.toggle("on", t === "#" + pageId);
    }
  }

  var currentId = null;

  function show(target, opts) {
    var id = (target || "").replace(/^#/, "");
    var el = id ? document.getElementById(id) : null;
    var page = pageOf(el) || document.getElementById("home") || document.querySelector(".page");
    if (!page) return null;
    var pages = document.querySelectorAll(".page");
    for (var i = 0; i < pages.length; i++) {
      pages[i].classList.toggle("active", pages[i] === page);
    }
    markNav(page.id);
    if (page.id !== currentId) {
      currentId = page.id;
      var ev;
      try { ev = new CustomEvent("guide:page", { detail: { id: page.id } }); }
      catch (err) { ev = document.createEvent("CustomEvent"); ev.initCustomEvent("guide:page", false, false, { id: page.id }); }
      document.dispatchEvent(ev);
    }
    if (el && el !== page) {
      // open any <details> the target sits in, then jump to it
      var d = el.closest("details");
      while (d) { d.open = true; d = d.parentElement ? d.parentElement.closest("details") : null; }
      if (el.tagName === "DETAILS") el.open = true;
      el.scrollIntoView({ block: "start" });
    } else if (!(opts && opts.keepScroll)) {
      window.scrollTo(0, 0);
    }
    if (opts && opts.focus) {
      // controller use: put focus at the top of the new page so Tab starts there
      if (!page.hasAttribute("tabindex")) page.setAttribute("tabindex", "-1");
      try { (el && el !== page ? el : page).focus({ preventScroll: true }); } catch (err) {}
    }
    return page.id;
  }

  function convertLinks(scope) {
    var links = (scope || document).querySelectorAll('a[href^="#"]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      a.setAttribute("data-target", a.getAttribute("href"));
      a.removeAttribute("href");
      a.setAttribute("role", "link");
      a.setAttribute("tabindex", "0");
    }
  }

  function padLabel() {
    var btn = document.querySelector(".pad-toggle");
    if (!btn) return;
    // data-alt names the second labelling (default "PlayStation"); retro
    // guides set it to the original console, e.g. data-alt="GameCube".
    var alt = btn.getAttribute("data-alt") || "PlayStation";
    var ps = document.body.classList.contains("pad-ps");
    btn.textContent = ps ? "Prompts: " + alt : "Prompts: Xbox";
    btn.setAttribute("aria-pressed", ps ? "false" : "true");
  }

  function setPad(which) {
    var alt = which === "alt" || which === "ps";
    document.body.classList.toggle("pad-ps", alt);
    document.body.classList.toggle("pad-xb", !alt);
    padLabel();
    return alt ? "alt" : "xb";
  }

  function setupPadToggle() {
    var btn = document.querySelector(".pad-toggle");
    if (!btn) return;
    btn.addEventListener("click", function () {
      setPad(document.body.classList.contains("pad-ps") ? "xb" : "alt");
    });
    padLabel();
  }

  function pageList() {
    var pages = document.querySelectorAll(".page");
    var out = [];
    for (var i = 0; i < pages.length; i++) {
      var p = pages[i];
      var h = p.querySelector("h1, h2");
      var title = p.getAttribute("data-title") || (h ? h.textContent : p.id);
      out.push({ id: p.id, title: title.replace(/\s+/g, " ").trim() });
    }
    return out;
  }

  function step(delta) {
    var list = pageList(), cur = currentId, i;
    for (i = 0; i < list.length; i++) if (list[i].id === cur) break;
    var n = Math.max(0, Math.min(list.length - 1, (i < list.length ? i : 0) + delta));
    return list.length ? show(list[n].id, { focus: true }) : null;
  }

  // Calls made before the DOM is ready are run once it is.
  function whenReady(fn) {
    return function () {
      var args = arguments;
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", function () { fn.apply(null, args); });
        return null;
      }
      return fn.apply(null, args);
    };
  }

  window.GameGuide = {
    version: 1,
    pages: whenReady(pageList),
    current: function () { return currentId; },
    show: whenReady(function (id) { return show(String(id || ""), { focus: true }); }),
    next: whenReady(function () { return step(1); }),
    prev: whenReady(function () { return step(-1); }),
    setPad: whenReady(setPad)
  };

  function setupFilters() {
    var groups = document.querySelectorAll(".chips[data-for]");
    for (var g = 0; g < groups.length; g++) {
      (function (group) {
        var list = document.querySelector(group.getAttribute("data-for"));
        if (!list) return;
        var chips = group.querySelectorAll(".chip");
        group.addEventListener("click", function (e) {
          var chip = e.target.closest(".chip");
          if (!chip) return;
          var f = chip.getAttribute("data-filter");
          for (var c = 0; c < chips.length; c++) chips[c].setAttribute("aria-pressed", chips[c] === chip ? "true" : "false");
          var items = list.querySelectorAll("[data-cat]");
          for (var i = 0; i < items.length; i++) {
            var cats = " " + items[i].getAttribute("data-cat") + " ";
            items[i].classList.toggle("is-filtered", f !== "all" && cats.indexOf(" " + f + " ") === -1);
          }
        });
      })(groups[g]);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    convertLinks(document);

    document.addEventListener("click", function (e) {
      var link = e.target.closest("[data-target]");
      if (!link) return;
      e.preventDefault();
      show(link.getAttribute("data-target"));
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var link = e.target.closest && e.target.closest("[data-target]");
      if (!link || link !== e.target) return;
      e.preventDefault();
      show(link.getAttribute("data-target"));
    });
    // hashes typed by hand or reached with back/forward still work
    window.addEventListener("hashchange", function () { show(location.hash); });

    setupPadToggle();
    setupFilters();
    show(location.hash, { keepScroll: false });
  });
})();
