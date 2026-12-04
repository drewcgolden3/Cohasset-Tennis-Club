/* ==========================================================================
   COHASSET TENNIS CLUB — shared behavior
   Nav state · mobile menu · staggered scroll-reveal
   ========================================================================== */
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- Nav: solidify on scroll ------------------------------------------ */
  var nav = document.getElementById("navbar");
  function onScroll() {
    if (!nav) return;
    if (window.scrollY > 24) nav.classList.add("scrolled");
    else nav.classList.remove("scrolled");
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---- Mobile menu ------------------------------------------------------- */
  var burger = document.getElementById("hamburger");
  var menu = document.getElementById("mobileMenu");
  function toggleMenu(open) {
    if (!burger || !menu) return;
    var isOpen = open === undefined ? !menu.classList.contains("open") : open;
    menu.classList.toggle("open", isOpen);
    burger.classList.toggle("open", isOpen);
    burger.setAttribute("aria-expanded", isOpen ? "true" : "false");
    document.body.style.overflow = isOpen ? "hidden" : "";
    // The nav renders above the menu overlay, so it needs to know.
    document.body.classList.toggle("menu-open", isOpen);
  }
  if (burger) burger.addEventListener("click", function () {
    toggleMenu();
    burger.setAttribute("aria-label", menu.classList.contains("open") ? "Close menu" : "Open menu");
  });
  window.closeMobile = function () { toggleMenu(false); if (burger) burger.setAttribute("aria-label", "Open menu"); };
  // The menu is a panel from the left: Escape or a click outside closes it.
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && menu && menu.classList.contains("open")) { window.closeMobile(); burger.focus(); }
  });
  document.addEventListener("click", function (e) {
    if (!menu || !menu.classList.contains("open")) return;
    if (menu.contains(e.target) || burger.contains(e.target)) return;
    window.closeMobile();
  });

  /* ---- Homepage hero: slow cross-fade through the photographs ----------- */
  (function heroSlides() {
    var host = document.getElementById("heroSlides");
    if (!host) return;
    var els = host.querySelectorAll(".hero-slide");
    if (els.length < 2 || reduce) return;          // reduced motion: hold on the courts
    var HOLD = 2750, FADE = 2600, i = 0, timer = null, inView = true;
    host.closest(".hero").style.setProperty("--hero-fade", FADE + "ms");
    function advance() {
      var next = (i + 1) % els.length;
      var img = els[next].querySelector("img");
      if (img && !img.complete) {                   // never fade to a half-loaded frame
        img.loading = "eager";
        img.addEventListener("load", advance, { once: true });
        return;
      }
      els[i].classList.remove("is-active");
      i = next;
      els[i].classList.add("is-active");
      schedule();
    }
    function schedule() {
      clearTimeout(timer);
      if (!inView || document.hidden) return;
      timer = setTimeout(advance, HOLD + FADE);
    }
    // Start fetching the next photograph once the first has painted.
    window.addEventListener("load", function () {
      els.forEach(function (el) { var im = el.querySelector("img"); if (im) im.loading = "eager"; });
    });
    document.addEventListener("visibilitychange", schedule);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) { inView = e[0].isIntersecting; schedule(); }).observe(host);
    }
    schedule();
  })();

  /* ---- Homepage hero: the logo rides up into the nav bar ----------------
     The logo is lifted out to <body> and fixed over its slot. While the page
     scrolls through the travel distance its vertical move is exactly
     -scrollY, so it rises with the page, drifting left and shrinking until it
     parks on the bar's logo. Cream fades to navy as it crosses onto ivory. */
  (function heroLogoFlight() {
    var logo = document.getElementById("heroLogo");
    var slot = document.querySelector(".hero-logo-slot");
    var target = document.querySelector("#navbar .nav-logo-img");
    if (!logo || !slot || !target) return;
    var light = logo.querySelector(".hl-light");
    var dark = logo.querySelector(".hl-dark");
    var sx = 0, sy = 0, tx = 0, ty = 0, endScale = 1, dist = 1, ticking = false;

    document.body.appendChild(logo);
    logo.classList.add("is-flying");
    document.body.classList.add("flight-on");

    function measure() {
      var s = slot.getBoundingClientRect();
      sx = s.left; sy = s.top + window.scrollY;
      logo.style.width = s.width + "px";
      var t = target.getBoundingClientRect();     // the bar is fixed, so this holds
      endScale = s.width ? t.width / s.width : 1;
      tx = t.left; ty = t.top;
      dist = Math.max(1, sy - ty);
      render();
    }
    function render() {
      var p = Math.min(1, Math.max(0, window.scrollY / dist));
      if (reduce) p = p >= 0.5 ? 1 : 0;
      var x = sx + (tx - sx) * p;
      var k = 1 + (endScale - 1) * p;
      // While travelling, the logo sits in the page at its slot's height and
      // rides the native scroll, so phones never see it lag a frame behind.
      // Only the drift and shrink are scripted. Once parked it pins to the bar.
      var parked = p >= 1;
      var y = parked ? ty : sy;
      var pos = parked ? "fixed" : "absolute";
      if (logo.style.position !== pos) logo.style.position = pos;
      logo.style.transform = "translate3d(" + x + "px," + y + "px,0) scale(" + k + ")";
      var swap = Math.min(1, Math.max(0, (p - 0.62) / 0.28));
      light.style.opacity = String(1 - swap);
      dark.style.opacity = String(swap);
    }
    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { render(); ticking = false; });
    }, { passive: true });
    window.addEventListener("resize", measure);
    window.addEventListener("load", measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    measure();
  })();

  /* ---- Homepage: the next junior session -------------------------------
     Start dates match the season calendar on junior-tennis.html (#sessions);
     update both together. Runs every year without editing. */
  (function nextJuniorSession() {
    var el = document.querySelector("[data-next-session]");
    if (!el) return;
    var starts = [
      { name: "Session I", m: 8, d: 2 },    // September 2
      { name: "Session II", m: 9, d: 19 },  // October 19
      { name: "Session III", m: 0, d: 5 },  // January 5
      { name: "Session IV", m: 2, d: 23 }   // March 23
    ];
    var months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
    var now = new Date(); now.setHours(0, 0, 0, 0);
    var best = null;
    starts.forEach(function (s) {
      var d = new Date(now.getFullYear(), s.m, s.d);
      if (d < now) d = new Date(now.getFullYear() + 1, s.m, s.d);
      if (!best || d < best.date) best = { name: s.name, date: d };
    });
    el.textContent = "Next: " + best.name + " starts " + months[best.date.getMonth()] + " " + best.date.getDate();
    el.hidden = false;
  })();

  /* ---- Junior page: mark the session in progress and the next one ------- */
  (function markSessions() {
    var rows = document.querySelectorAll("[data-session-list] .srow[data-start]");
    if (!rows.length) return;
    var now = new Date(); now.setHours(0, 0, 0, 0);
    var y = now.getFullYear();
    function md(str, yr) { var p = str.split("-"); return new Date(yr, +p[0] - 1, +p[1]); }
    var current = -1, next = -1, nextDate = null;
    rows.forEach(function (r, i) {
      var s = md(r.dataset.start, y), e = md(r.dataset.end, y);
      if (e < s) { if (now.getMonth() < 6) s = md(r.dataset.start, y - 1); else e = md(r.dataset.end, y + 1); }
      if (now >= s && now <= e) current = i;
      var ns = md(r.dataset.start, y); if (ns <= now) ns = md(r.dataset.start, y + 1);
      if (!nextDate || ns < nextDate) { nextDate = ns; next = i; }
    });
    function tag(i, label, cls) {
      if (i < 0) return;
      var t = document.createElement("span"); t.className = "stag"; t.textContent = label;
      rows[i].classList.add(cls); rows[i].querySelector(".sname").appendChild(t);
    }
    tag(current, "In progress", "is-now");
    if (next !== current) tag(next, "Next", "is-next");
  })();

  /* ---- Footer year ------------------------------------------------------- */
  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();

  /* ---- Booking-intent tracking ------------------------------------------
     Any link carrying data-book (CourtReserve reservations, membership
     purchase, member log in) pings Switchboard on click, so the club's
     dashboard shows how many people the site actually pushed into booking.
     Fire-and-forget with keepalive — the navigation is never delayed. */
  var TRACK_BASE = "https://switchboard-os.vercel.app";
  var TRACK_SLUG = "cohasset-tennis-club";

  function trackSessionId() {
    try {
      var key = "sb_sid", id = sessionStorage.getItem(key);
      if (!id) {
        id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
           : String(Date.now()) + Math.random().toString(36).slice(2);
        sessionStorage.setItem(key, id);
      }
      return id;
    } catch (e) { return null; }
  }

  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[data-book]") : null;
    if (!a) return;
    var payload = { clientSlug: TRACK_SLUG, path: "/book-click/" + a.getAttribute("data-book"),
                    referrer: location.pathname, sessionId: trackSessionId() };
    try {
      var utm = JSON.parse(sessionStorage.getItem("ctc_utm") || "{}");
      for (var k in utm) payload[k] = utm[k];
      var lead = localStorage.getItem("sb_lead_" + TRACK_SLUG);
      if (lead) payload.leadId = lead;
    } catch (err) {}
    try {
      fetch(TRACK_BASE + "/api/track", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload), keepalive: true,
      }).catch(function () {});
    } catch (err) {}
  }, true);

  /* ---- Scroll reveal (staggered) ---------------------------------------- */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
  if (reduce || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  } else {
    // Assign stagger delay to children of [data-reveal-stagger]
    document.querySelectorAll("[data-reveal-stagger]").forEach(function (parent) {
      var kids = parent.querySelectorAll("[data-reveal]");
      Array.prototype.forEach.call(kids, function (kid, i) {
        kid.style.transitionDelay = (i * 90) + "ms";
      });
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
      // Pre-trigger: a positive bottom margin extends the root box *below* the
      // viewport, so a section reveals just before it scrolls into view rather
      // than 12% after it already has. The old negative margin was why content
      // read as blank on arrival and popped in late on the way down.
    }, { threshold: 0, rootMargin: "0px 0px 18% 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  }
})();
