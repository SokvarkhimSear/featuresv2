/* ============================================================
   OnlyLuy — Standalone JavaScript
   Three independent concerns:
     1. UI state  — billing toggle, modal open/close, tab switch
     2. GSAP      — pricing card fan-out (ScrollTrigger scrub)
     3. Vanilla   — timeline row slide-in (scroll + rAF)
   ============================================================ */

'use strict';

/* ── 1. UI STATE ─────────────────────────────────────────────────── */

/* Billing toggle
   ─────────────
   Swaps the Pro card price text and highlights the active button.     */
function setBilling(plan) {
  const priceEl  = document.getElementById('pro-price');
  const btnMonth = document.getElementById('btn-monthly');
  const btnYear  = document.getElementById('btn-yearly');

  if (plan === 'monthly') {
    priceEl.textContent = '$8/Month';
    btnMonth.classList.add('active');
    btnYear.classList.remove('active');
  } else {
    priceEl.textContent = '$6/Month (Annually)';
    btnYear.classList.add('active');
    btnMonth.classList.remove('active');
  }
}

/* Modal
   ─────
   openModal / closeModal toggle the overlay display.
   Body scroll is locked while the modal is open.                      */
function openModal() {
  document.getElementById('modal-overlay').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('modal-overlay').style.display = 'none';
  document.body.style.overflow = '';
}

/* Close modal on Escape key */
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') closeModal();
});

/* Modal tab switch
   ────────────────
   Shows the correct form and marks the active tab button.             */
function switchTab(tab) {
  const signinForm = document.getElementById('form-signin');
  const signupForm = document.getElementById('form-signup');
  const signinTab  = document.getElementById('tab-signin');
  const signupTab  = document.getElementById('tab-signup');

  if (tab === 'signin') {
    signinForm.style.display = '';
    signupForm.style.display = 'none';
    signinTab.classList.add('active');
    signupTab.classList.remove('active');
  } else {
    signinForm.style.display = 'none';
    signupForm.style.display = '';
    signupTab.classList.add('active');
    signinTab.classList.remove('active');
  }
}


/* ── 2. GSAP — PRICING CARD FAN-OUT ─────────────────────────────── */
/*
   Sequence (desktop ≥768px):
     · Free (#card-free) and Enterprise (#card-enterprise) start hidden
       directly behind the Pro card (#card-pro).
     · Pro scales in first with a quick punch (back.out overshoot).
     · Free fans out to the left, Enterprise to the right simultaneously.
     · ScrollTrigger scrub reverses the whole sequence on scroll-up.

   Mobile (<768px):
     · No horizontal fan; all three cards fade up with a vertical stagger.

   Technique:
     · v1HideX / v3HideX are measured from the live DOM so the offset is
       pixel-accurate regardless of card width or flex gap.
     · scrub: 1.5 smooths the animation without feeling laggy.
     · back.out(1.7) gives the Neo-brutalist "thwack" overshoot snap.    */

function initCardFanOut() {
  gsap.registerPlugin(ScrollTrigger);

  const container = document.getElementById('cards-container');
  const v1        = document.getElementById('card-free');
  const v2        = document.getElementById('card-pro');
  const v3        = document.getElementById('card-enterprise');
  if (!container || !v1 || !v2 || !v3) return;

  const mm = gsap.matchMedia();

  /* Desktop */
  mm.add('(min-width: 768px)', function () {
    /* Measure natural positions before applying any transforms */
    var r1 = v1.getBoundingClientRect();
    var r2 = v2.getBoundingClientRect();
    var r3 = v3.getBoundingClientRect();
    var v1HideX = r2.left - r1.left;  /* move Free rightward to sit behind Pro */
    var v3HideX = r2.left - r3.left;  /* move Enterprise leftward to sit behind Pro */

    /* Initial hidden state */
    gsap.set(v1, { x: v1HideX, scale: 0.8, opacity: 0, zIndex: 0 });
    gsap.set(v3, { x: v3HideX, scale: 0.8, opacity: 0, zIndex: 0 });
    gsap.set(v2, { zIndex: 2 });

    gsap.timeline({
      scrollTrigger: {
        trigger: container,
        start:   'top 80%',    /* animation begins when cards enter the viewport */
        end:     'center 40%', /* fully fanned out when section centre is at 40vh */
        scrub:   1.5,          /* 1.5 s lag → smooth but still tactile on scroll-up */
      },
    })
    /* Step 1 — Pro punches in */
    .to(v2, { scale: 1.08, duration: 0.25, ease: 'back.out(2.5)' })
    .to(v2, { scale: 1.0,  duration: 0.20, ease: 'power2.out'    })
    /* Step 2 — side cards fan out simultaneously */
    .to(v1, { x: 0, scale: 1, opacity: 1, ease: 'back.out(1.7)', duration: 0.65 }, 0.20)
    .to(v3, { x: 0, scale: 1, opacity: 1, ease: 'back.out(1.7)', duration: 0.65 }, 0.20);

    /* Cleanup when matchMedia context reverts */
    return function () {
      gsap.set([v1, v2, v3], { clearProps: 'all' });
    };
  });

  /* Mobile */
  mm.add('(max-width: 767px)', function () {
    gsap.set([v1, v2, v3], { y: 40, opacity: 0 });

    gsap.timeline({
      scrollTrigger: {
        trigger: container,
        start:   'top 85%',
        end:     'bottom 30%',
        scrub:   1,
      },
    })
    .to(v2, { y: 0, opacity: 1, ease: 'power2.out', duration: 0.5 })
    .to(v1, { y: 0, opacity: 1, ease: 'power2.out', duration: 0.4 }, 0.25)
    .to(v3, { y: 0, opacity: 1, ease: 'power2.out', duration: 0.4 }, 0.25);

    return function () {
      gsap.set([v1, v2, v3], { clearProps: 'all' });
    };
  });
}


/* ── 3. VANILLA — TIMELINE ROW SLIDE-IN ─────────────────────────── */
/*
   How it works:
     · A passive scroll listener fires on every scroll event.
     · One requestAnimationFrame is scheduled per event (throttle).
     · On each frame, each row's progress (0→1) is calculated from
       getBoundingClientRect() — no hardcoded positions, works at any
       scroll depth and at any viewport size.

   Progress formula per row:
     startTop = vh − rowHeight        ← rect.top when animation begins
                                        (row.bottom just hits viewport bottom)
     endTop   = vh/2 − rowHeight/2   ← rect.top when animation finishes
                                        (row centre aligns with viewport centre)
     progress = clamp(0, 1, (startTop − rect.top) / (startTop − endTop))
     translateX = offscreenPx × (1 − progress)   → 0 when progress === 1

   Directionality:
     Normal row  (.timeline-row)        — .timeline-card from LEFT, .timeline-image from RIGHT
     Reversed row (.timeline-row.reverse) — .timeline-image from LEFT, .timeline-card from RIGHT
     (matches CSS flex-direction: row-reverse on .reverse rows)

   Mobile guard:
     If viewport width ≤767px on load, the function returns immediately
     and no transforms are applied — CSS handles the vertical stack.     */

function initTimelineSlide() {
  /* Abort on mobile — CSS vertical-stack layout takes over */
  if (window.matchMedia('(max-width: 767px)').matches) return;

  var section = document.getElementById('timeline-section');
  if (!section) return;

  /* Build a lookup table of { row, leftEl, rightEl } once at load */
  var rowData = [];
  var rows    = section.querySelectorAll('.timeline-row');
  var offPx   = window.innerWidth * 1.1; /* initial off-screen distance */

  rows.forEach(function (row) {
    var card  = row.querySelector('.timeline-card');
    var image = row.querySelector('.timeline-image');
    if (!card || !image) return;

    var isReverse = row.classList.contains('reverse');
    /* visually LEFT element slides in from the left edge of the screen,
       visually RIGHT element slides in from the right edge              */
    var leftEl  = isReverse ? image : card;
    var rightEl = isReverse ? card  : image;

    /* Park elements off-screen immediately — prevents a flash at x:0
       before the first scroll event fires                               */
    leftEl.style.transform  = 'translateX(' + (-offPx) + 'px)';
    rightEl.style.transform = 'translateX(' + offPx    + 'px)';

    rowData.push({ row: row, leftEl: leftEl, rightEl: rightEl });
  });

  var rafId = 0;

  function update() {
    var vh  = window.innerHeight;
    /* Re-read innerWidth each frame so window resize is handled automatically */
    var off = window.innerWidth * 1.1;

    rowData.forEach(function (entry) {
      var rect    = entry.row.getBoundingClientRect();
      var rowH    = rect.height;

      /* rect.top value at the two animation boundaries */
      var startTop = vh - rowH;          /* progress = 0 */
      var endTop   = vh / 2 - rowH / 2; /* progress = 1 */
      var range    = startTop - endTop;
      if (range <= 0) return;            /* degenerate case guard */

      var raw      = (startTop - rect.top) / range;
      var progress = raw < 0 ? 0 : raw > 1 ? 1 : raw; /* clamp(0,1) */

      /* translateX interpolates linearly from ±off → 0 as progress 0→1.
         Scroll up → progress decreases → card slides back off screen.  */
      var tx = off * (1 - progress);
      entry.leftEl.style.transform  = 'translateX(' + (-tx) + 'px)';
      entry.rightEl.style.transform = 'translateX(' + tx    + 'px)';
    });
  }

  function onScroll() {
    /* One rAF per scroll event keeps updates in sync with the browser
       paint cycle and prevents redundant work on fast wheel events     */
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(update);
  }

  window.addEventListener('scroll', onScroll, { passive: true });

  /* Seed the initial positions immediately in case the page loads
     mid-scroll (e.g. user navigates back with the browser)            */
  rafId = requestAnimationFrame(update);
}


/* ── GSAP DEGRADATION FALLBACK ───────────────────────────────────── */
/*
   Called when GSAP or ScrollTrigger are unavailable (ad blocker, CDN
   timeout, strict privacy mode) or when an animation throws.

   What it does:
     · Clears any inline transform/opacity/visibility set by initCardFanOut
       or initTimelineSlide before the failure.
     · Adds the class 'gsap-disabled' to <body> so the CSS fallback block
       in style.css locks all animated elements to their natural positions.
     · Result: the page looks identical to a static layout — fully readable,
       zero content hidden off-screen.                                    */

function showStaticLayout() {
  /* Clear any inline styles already applied by animation init functions */
  var animatedIds = ['card-free', 'card-pro', 'card-enterprise'];
  animatedIds.forEach(function (id) {
    var el = document.getElementById(id);
    if (el) {
      el.style.transform  = '';
      el.style.opacity    = '';
      el.style.visibility = '';
      el.style.zIndex     = '';
    }
  });

  document.querySelectorAll('.timeline-card, .timeline-image').forEach(function (el) {
    el.style.transform  = '';
    el.style.opacity    = '';
    el.style.visibility = '';
  });

  /* CSS block in style.css handles the rest */
  document.body.classList.add('gsap-disabled');
}


/* ── BOOT ────────────────────────────────────────────────────────── */
/*
   Execution order:
     1. Check whether GSAP + ScrollTrigger are defined.
        If either is missing (CDN blocked, timeout), call showStaticLayout()
        and skip the fan-out entirely — all cards are already visible via CSS.
     2. If both are present, attempt initCardFanOut() inside a try/catch.
        Any runtime error (e.g. partial DOM, edge-case browser quirk) triggers
        showStaticLayout() as the safety net.
     3. initTimelineSlide() is pure vanilla — no GSAP dependency.
        It is still wrapped in try/catch: if it partially runs and parks
        elements off-screen before throwing, showStaticLayout() resets them.

   Font note:
     Google Fonts are loaded with display=swap in the <link> URL so the
     browser paints fallback text (Impact / Arial) immediately and swaps
     in the web font when it arrives — no invisible text flash, no layout
     shift from waiting on the font request.                              */

document.addEventListener('DOMContentLoaded', function () {
  var gsapReady = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';

  if (gsapReady) {
    try {
      initCardFanOut();
    } catch (e) {
      /* Animation crashed mid-init — reset everything to visible */
      showStaticLayout();
    }
  } else {
    /* GSAP never arrived — content is safe via .gsap-disabled CSS */
    showStaticLayout();
  }

  try {
    initTimelineSlide();
  } catch (e) {
    /* Timeline partially ran and may have parked cards off-screen */
    showStaticLayout();
  }
});
