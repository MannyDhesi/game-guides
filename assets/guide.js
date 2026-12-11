/* Shared guide script. Loaded (not deferred) in <head>: marks JS as
   available straight away, then wires navigation once the DOM is ready.
   Rules: never touch location.hash, strip in-page hrefs, no storage. */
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

  function show(target, opts) {
    var id = (target || "").replace(/^#/, "");
    var el = id ? document.getElementById(id) : null;
    var page = pageOf(el) || document.getElementById("home");
    if (!page) return;
    var pages = document.querySelectorAll(".page");
    for (var i = 0; i < pages.length; i++) {
      pages[i].classList.toggle("active", pages[i] === page);
    }
    markNav(page.id);
    if (el && el !== page) {
      // open any <details> the target sits in, then jump to it
      var d = el.closest("details");
      while (d) { d.open = true; d = d.parentElement ? d.parentElement.closest("details") : null; }
      if (el.tagName === "DETAILS") el.open = true;
      el.scrollIntoView({ block: "start" });
    } else if (!(opts && opts.keepScroll)) {
      window.scrollTo(0, 0);
    }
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

  function setupPadToggle() {
    var btn = document.querySelector(".pad-toggle");
    if (!btn) return;
    var body = document.body;
    // data-alt names the second labelling (default "PlayStation"); retro
    // guides set it to the original console, e.g. data-alt="GameCube".
    var alt = btn.getAttribute("data-alt") || "PlayStation";
    function label() {
      var ps = body.classList.contains("pad-ps");
      btn.textContent = ps ? "Prompts: " + alt : "Prompts: Xbox";
      btn.setAttribute("aria-pressed", ps ? "false" : "true");
    }
    btn.addEventListener("click", function () {
      var ps = body.classList.contains("pad-ps");
      body.classList.toggle("pad-ps", !ps);
      body.classList.toggle("pad-xb", ps);
      label();
    });
    label();
  }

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
