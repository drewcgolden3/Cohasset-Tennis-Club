/* ==========================================================================
   COHASSET TENNIS CLUB — native forms bridge

   Every request mirrors into Switchboard OS, which both files it in the
   Leads dashboard and emails the club's inbox — so a request that arrives
   while nobody is at the desk still lands somewhere a person reads.

   Where the club already had a Google Form (junior registration, lesson
   requests) we keep posting there too, so their existing sheet and workflow
   are untouched. A form with no Google action (membership requests) goes to
   Switchboard alone. Client-side validation, in-page success, no backend.
   ========================================================================== */
(function () {
  "use strict";

  var form = document.querySelector("form[data-gform], form[data-leadform]");
  if (!form) return;

  /* Tier buttons on membership.html link here as membership-request.html?tier=family,
     so the tier question is already answered when the form opens. An unknown or
     missing tier just leaves the select on "Not sure yet". */
  (function preselectTier() {
    var tierField = document.getElementById("mb-tier");
    if (!tierField) return;
    var slugs = { junior: "Junior", individual: "Individual", couples: "Couples", family: "Family", trial: "Junior Trial", "adult-trial": "Adult Trial" };
    var wanted = null;
    try { wanted = slugs[(new URLSearchParams(location.search).get("tier") || "").toLowerCase()]; } catch (e) {}
    if (!wanted) return;

    for (var i = 0; i < tierField.options.length; i++) {
      if (tierField.options[i].value !== wanted) continue;
      tierField.selectedIndex = i;

      var pick = document.getElementById("tierPick");
      if (pick) {
        // Prices are no longer published, so only the name is shown.
        var price = "";
        document.getElementById("tierPickName").textContent = wanted + " membership";
        document.getElementById("tierPickPrice").textContent = price ? "· " + price.trim() : "";
        pick.hidden = false;
      }
      var title = document.getElementById("request-title");
      if (title) title.textContent = "Inquire About " + wanted + " Membership";
      document.title = "Inquire About " + wanted + " Membership | Cohasset Tennis Club";
      break;
    }
  })();

  // Google Form is optional — membership enquiries have no sheet behind them.
  var gformAction = form.getAttribute("action") || "";

  var statusEl = document.getElementById("formStatus");
  var submitBtn = form.querySelector('button[type="submit"]');
  var errorSummary = document.getElementById("formErrorSummary");

  function groupInvalid(group) {
    var type = group.getAttribute("data-required");
    if (type === "text" || type === "select") {
      var f = group.querySelector("input, select, textarea");
      return !f || f.value.trim() === "";
    }
    // radio / checkbox group
    var checked = group.querySelectorAll("input:checked");
    return checked.length === 0;
  }

  function setError(group, on) {
    var err = group.querySelector(".form-error");
    if (err) err.classList.toggle("show", on);
    group.classList.toggle("has-error", on);
  }

  function validate() {
    var groups = form.querySelectorAll(".fgroup[data-required]");
    var firstBad = null;
    groups.forEach(function (g) {
      var bad = groupInvalid(g);
      setError(g, bad);
      if (bad && !firstBad) firstBad = g;
    });
    if (errorSummary) errorSummary.classList.toggle("show", !!firstBad);
    if (firstBad) {
      var focusable = firstBad.querySelector("input, select, textarea");
      var y = firstBad.getBoundingClientRect().top + window.scrollY - 110;
      window.scrollTo({ top: y, behavior: "smooth" });
      if (focusable) { try { focusable.focus({ preventScroll: true }); } catch (e) {} }
    }
    return !firstBad;
  }

  // Clear a group's error as soon as the user fixes it
  form.addEventListener("input", function (e) {
    var g = e.target.closest(".fgroup[data-required]");
    if (g && g.classList.contains("has-error") && !groupInvalid(g)) setError(g, false);
  });
  form.addEventListener("change", function (e) {
    var g = e.target.closest(".fgroup[data-required]");
    if (g && g.classList.contains("has-error") && !groupInvalid(g)) setError(g, false);
  });

  /* Mirror the enquiry into Switchboard OS so it shows up in the club's
     Leads dashboard alongside chat leads. Fire-and-forget: Google Forms
     stays the system of record and the UI never waits on this. */
  function mirrorLead() {
    var val = function (id) {
      var el = document.getElementById(id);
      return el && el.value.trim() ? el.value.trim() : null;
    };

    var isJunior = !!document.getElementById("jr-player");
    var isMembership = !!document.getElementById("mb-name");
    var body;

    if (isMembership) {
      /* Membership enquiries are the club's most valuable lead: staff meet
         the person and show them round before anyone joins, so this has to
         reach the Leads dashboard, not just an inbox. */
      var tierEl = document.getElementById("mb-tier");
      body = {
        clientSlug: "cohasset-tennis-club",
        name: val("mb-name") || "Website visitor",
        email: val("mb-email"),
        phone: val("mb-phone"),
        interest: "Membership Inquiry" + (tierEl && tierEl.value ? " — " + tierEl.value : ""),
        source: "Membership Inquiry Form",
        notes: val("mb-notes"),
        contactType: "prospect",
      };
    } else {
      var player = val(isJunior ? "jr-player" : "a-player");
      var parent = val(isJunior ? "jr-parent" : "a-parent");
      body = {
        clientSlug: "cohasset-tennis-club",
        // For juniors the parent is the person the club actually contacts.
        name: (isJunior ? parent || player : player) || "Website visitor",
        email: val(isJunior ? "jr-email" : "a-email"),
        phone: isJunior ? null : val("a-phone"),
        interest: isJunior ? "Junior Program Registration" : "Private Lesson Request",
        source: isJunior ? "Junior Registration Form" : "Lesson Request Form",
        notes: isJunior && parent && player ? "Player: " + player : null,
      };
      /* Members signing up for programs aren't sales leads: Switchboard
         alerts staff and skips the membership follow-ups. */
      var memberEl = form.querySelector('input[name="sb_member"]:checked');
      if (memberEl) body.contactType = memberEl.value;
    }

    var honeypot = form.querySelector('[name="company"]');
    if (honeypot && honeypot.value.trim()) body.company = honeypot.value.trim();

    body.path = location.pathname;
    body.referrer = document.referrer || null;
    try {
      var utm = JSON.parse(sessionStorage.getItem("ctc_utm") || "{}");
      for (var k in utm) body[k] = utm[k];
    } catch (err) {}
    try {
      fetch("https://switchboard-os.vercel.app/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        keepalive: true,
      })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          // Same key the chat widget uses, so a later booking-option click
          // in the chat is attributed to this person.
          if (d && d.id) localStorage.setItem("sb_lead_cohasset-tennis-club", d.id);
        })
        .catch(function () {});
    } catch (err) {}
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validate()) return;

    mirrorLead();

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.dataset.label = submitBtn.textContent;
      submitBtn.textContent = "Sending…";
    }

    var body = new URLSearchParams();
    new FormData(form).forEach(function (value, key) {
      // sb_* fields are for Switchboard only; Google Forms never sees them.
      if (key.indexOf("sb_") === 0) return;
      if (String(value).trim() !== "") body.append(key, value);
    });

    var done = false;
    function finish() {
      if (done) return; done = true;
      if (statusEl) {
        form.style.display = "none";
        statusEl.classList.add("show");
        window.scrollTo({ top: statusEl.getBoundingClientRect().top + window.scrollY - 120, behavior: "smooth" });
      }
    }

    if (gformAction) {
      // Fire-and-forget POST to Google Forms. no-cors -> opaque response,
      // but the submission is recorded. We resolve the UI either way.
      fetch(gformAction, { method: "POST", mode: "no-cors", body: body })
        .then(finish)
        .catch(finish);
    } else {
      // Switchboard-only form: mirrorLead() has already fired.
      setTimeout(finish, 400);
    }
    // Safety net in case the network promise stalls.
    setTimeout(finish, 2500);
  });
})();
