/* Bhagyashree Nandoskar · Swipe Deck site
   Everything works without this file. It adds: the swipeable deck, the "deal" into case cards,
   expanding stories, the comment-to-DM demo, gentle reveals and smooth scroll on desktop.
   Motion is skipped for prefers-reduced-motion and whenever the visitor presses "Pause motion". */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const desktopQuery = matchMedia('(min-width: 960px) and (pointer: fine)');
  const hasGsap = typeof window.gsap !== 'undefined';

  const store = {
    get() { try { return localStorage.getItem('motion') === 'off'; } catch { return false; } },
    set(off) { try { localStorage.setItem('motion', off ? 'off' : 'on'); } catch { /* private mode */ } },
  };
  let paused = store.get();
  const motionOK = () => hasGsap && !reduceQuery.matches && !paused;

  /* ---------- Top bar ---------- */
  const topbar = $('.topbar');
  const onScroll = () => topbar.classList.toggle('is-scrolled', window.scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Deck ---------- */
  const deck = $('.deck-cards');
  const cards = $$('.deck-card', deck);
  const indexEl = $('.deck-index');
  let order = cards.map((_, i) => i);
  let busy = false;

  function applyOrder() {
    order.forEach((cardIdx, pos) => {
      const card = cards[cardIdx];
      card.style.setProperty('--o', pos);
      card.setAttribute('aria-hidden', pos === 0 ? 'false' : 'true');
      card.querySelector('.card-inner').tabIndex = pos === 0 ? 0 : -1;
    });
    if (indexEl) indexEl.textContent = String(order[0] + 1);
    window.dispatchEvent(new CustomEvent('deck:change'));
  }

  function unflipAll() { cards.forEach((c) => c.classList.remove('is-flipped')); }

  function next() {
    if (busy) return;
    unflipAll();
    const front = cards[order[0]];
    const instant = !motionOK();
    if (instant) { order.push(order.shift()); applyOrder(); return; }
    busy = true;
    front.classList.add('is-thrown');
    setTimeout(() => {
      front.classList.add('is-dragging');
      front.classList.remove('is-thrown');
      order.push(order.shift());
      applyOrder();
      requestAnimationFrame(() => { front.classList.remove('is-dragging'); busy = false; });
    }, 320);
  }

  function prev() {
    if (busy) return;
    unflipAll();
    order.unshift(order.pop());
    applyOrder();
  }

  function bringToFront(cardIdx) {
    while (order[0] !== cardIdx) order.push(order.shift());
    unflipAll();
    applyOrder();
  }

  // Click: flip the front card, or bring a card from the back to the front.
  let suppressClick = false;
  cards.forEach((card, i) => {
    card.querySelector('.card-inner').addEventListener('click', (e) => {
      if (suppressClick) { e.preventDefault(); return; }
      if (order[0] !== i) { bringToFront(i); return; }
      card.classList.toggle('is-flipped');
    });
  });
  $('.deck-next')?.addEventListener('click', next);
  $('.deck-prev')?.addEventListener('click', prev);
  $('.deck')?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
  });

  // Drag / swipe the front card horizontally; vertical movement stays page scroll.
  let drag = null;
  deck.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const front = cards[order[0]];
    if (!front.contains(e.target)) return;
    drag = { x: e.clientX, y: e.clientY, dx: 0, active: false, card: front, id: e.pointerId };
  });
  deck.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.active) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      drag.active = true;
      deck.setPointerCapture(e.pointerId);
      drag.card.classList.add('is-dragging');
    }
    drag.dx = dx;
    drag.card.style.transform = `translate3d(${dx}px, ${Math.abs(dx) * 0.04}px, 0) rotate(${dx * 0.045}deg)`;
  });
  const endDrag = (e) => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const { card, dx, active } = drag;
    drag = null;
    if (!active) return;
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 60);
    card.classList.remove('is-dragging');
    card.style.transform = '';
    if (dx < -70) next();
    else if (dx > 70) prev();
  };
  deck.addEventListener('pointerup', endDrag);
  deck.addEventListener('pointercancel', endDrag);

  // Desktop tilt toward the cursor (front card only).
  const deckWrap = $('.deck-wrap');
  if (matchMedia('(pointer: fine)').matches) {
    deckWrap.addEventListener('pointermove', (e) => {
      if (!motionOK() || drag) return;
      const inner = cards[order[0]].querySelector('.card-inner');
      if (cards[order[0]].classList.contains('is-flipped')) return;
      const r = deck.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      inner.classList.add('is-tilting');
      inner.style.setProperty('--tilt-y', `${(px * 14).toFixed(2)}deg`);
      inner.style.setProperty('--tilt-x', `${(-py * 10).toFixed(2)}deg`);
    });
    deckWrap.addEventListener('pointerleave', () => {
      cards.forEach((c) => {
        const inner = c.querySelector('.card-inner');
        inner.classList.remove('is-tilting');
        inner.style.removeProperty('--tilt-x');
        inner.style.removeProperty('--tilt-y');
      });
    });
  }
  applyOrder();

  /* ---------- Case stories ---------- */
  $$('.case-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.case');
      const open = !card.classList.contains('is-open');
      card.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? 'Close the story' : 'Read the story';
      if (hasGsap && window.ScrollTrigger) setTimeout(() => window.ScrollTrigger.refresh(), 600);
    });
  });

  /* ---------- Comment-to-DM demo ---------- */
  const form = $('.funnel-form');
  const thread = $('.funnel-thread');
  const input = $('#funnel-input');
  const error = $('.funnel-error');
  const keyword = 'HIRE';
  const later = (ms) => new Promise((r) => setTimeout(r, motionOK() ? ms : 120));

  function bubble(cls, who, text) {
    const p = document.createElement('p');
    p.className = `bubble ${cls}`;
    const b = document.createElement('b');
    b.textContent = who;
    p.append(b, ` ${text}`);
    return p;
  }
  function push(node) {
    thread.append(node);
    while (thread.children.length > 6) thread.firstElementChild.remove();
    if (motionOK()) window.gsap.from(node, { y: 14, opacity: 0, duration: 0.45, ease: 'power3.out' });
  }
  function typing() {
    const t = document.createElement('p');
    t.className = 'bubble bubble-reply typing';
    t.setAttribute('aria-hidden', 'true');
    t.textContent = '…';
    return t;
  }

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) { error.hidden = false; input.focus(); return; }
    error.hidden = true;
    input.value = '';
    push(bubble('bubble-you', 'you', text));
    const dots = typing();
    await later(500);
    push(dots);
    await later(700);
    dots.remove();
    if (text.toUpperCase().replace(/[^A-Z]/g, '') !== keyword) {
      push(bubble('bubble-reply', 'tinysoho', `Almost! The keyword is ${keyword}. Try again?`));
      return;
    }
    push($('#reply-template').content.firstElementChild.cloneNode(true));
    await later(900);
    push($('#dm-template').content.firstElementChild.cloneNode(true));
  });
  input?.addEventListener('input', () => { error.hidden = true; });

  /* ---------- Motion (GSAP) ---------- */
  let ctx = null;
  let lenis = null;
  let tickerFn = null;

  function startSmoothScroll() {
    if (!window.Lenis || !desktopQuery.matches || window.innerWidth < 1024) return;
    lenis = new window.Lenis({ anchors: { offset: -72 }, lerp: 0.11 });
    lenis.on('scroll', window.ScrollTrigger.update);
    tickerFn = (t) => lenis.raf(t * 1000);
    window.gsap.ticker.add(tickerFn);
    window.gsap.ticker.lagSmoothing(0);
  }
  function stopSmoothScroll() {
    if (tickerFn) window.gsap.ticker.remove(tickerFn);
    lenis?.destroy();
    lenis = null; tickerFn = null;
  }

  function countUp(el, delay = 0) {
    const text = el.textContent;
    const m = /([\d,]+(?:\.\d+)?)/.exec(text);
    if (!m) return;
    const target = Number(m[1].replace(/,/g, ''));
    const decimals = (m[1].split('.')[1] || '').length;
    const withCommas = m[1].includes(',');
    const fmt = (v) => {
      const s = v.toFixed(decimals);
      return withCommas ? Number(s).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : s;
    };
    const obj = { v: 0 };
    window.gsap.to(obj, {
      v: target, duration: 1.6, delay, ease: 'power3.out',
      onUpdate: () => { el.textContent = text.replace(m[1], fmt(obj.v)); },
      onComplete: () => { el.textContent = text; },
    });
  }

  function intro(gsap) {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    if (window.SplitText) {
      // autoSplit re-splits after the web fonts load or the width changes, so lines always match the real wrap.
      window.SplitText.create('#hero-title', {
        type: 'lines', mask: 'lines', linesClass: 'line', autoSplit: true,
        onSplit: (self) => gsap.from(self.lines, { yPercent: 105, duration: 1.1, stagger: 0.08, ease: 'expo.out' }),
      });
    }
    tl.from('.hero .eyebrow, .hero .lede, .hero .cta-row', { y: 18, opacity: 0, duration: 0.9, stagger: 0.07 }, 0.15);
    deck.classList.add('no-trans');
    tl.fromTo(deck, { '--spread': 0, y: 40, opacity: 0 }, { '--spread': 1, y: 0, opacity: 1, duration: 1.4, onComplete: () => deck.classList.remove('no-trans') }, 0.25);
    tl.from('.deck-controls, .deck-hint', { opacity: 0, duration: 0.6 }, 0.9);
    countUp($('.deck-card[data-id="followers"] .value'), 0.45);
    // A small nudge so visitors see the deck can move.
    tl.to(cards[order[0]], { x: -16, rotation: -2.5, duration: 0.35, ease: 'power2.out', yoyo: true, repeat: 1, clearProps: 'x,rotation,transform' }, 1.9);
  }

  /* The deal: on desktop, five deck cards fly down and land as the four case cards. */
  const DEAL = { followers: 'tinysoho', adoption: 'urbanholds', lines: 'shoppers-stop', deals: 'consulting' };

  function deal(gsap, ScrollTrigger) {
    if (!desktopQuery.matches) return;
    const layer = document.createElement('div');
    layer.className = 'deal-layer';
    document.body.append(layer);

    const docRect = (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
    };
    const pairs = cards.map((card) => {
      const target = DEAL[card.dataset.id] && $(`.case[data-id="${DEAL[card.dataset.id]}"]`);
      const ghost = document.createElement('div');
      ghost.className = 'deal-ghost';
      const face = card.querySelector('.face');
      const clone = face.cloneNode(true);
      const look = getComputedStyle(face);
      clone.style.background = look.backgroundColor;   // keep each card's color in flight
      clone.style.color = look.color;
      ghost.append(clone);
      ghost.style.visibility = 'hidden';
      layer.append(ghost);
      return { card, target, ghost };
    });
    const caseCards = $$('.case');
    const start = (card) => {
      const base = docRect(deck);
      const o = Number(getComputedStyle(card).getPropertyValue('--o')) || 0;
      const css = getComputedStyle(deck);
      const fanX = parseFloat(css.getPropertyValue('--fan-x')) / 100;
      const fanY = parseFloat(css.getPropertyValue('--fan-y')) / 100;
      const fanR = parseFloat(css.getPropertyValue('--fan-r'));
      return { x: base.x + o * fanX * base.w, y: base.y + o * fanY * base.h, w: base.w, h: base.h, rotation: o * fanR };
    };

    gsap.set(caseCards, { opacity: 0 });
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: '#work', start: 'top 92%', end: 'top 22%', scrub: 0.7, invalidateOnRefresh: true,
        onToggle: (self) => {
          const on = self.isActive || self.progress > 0;
          cards.forEach((c) => c.classList.toggle('is-gone', on));
          pairs.forEach((p) => { p.ghost.style.visibility = on ? 'visible' : 'hidden'; });
          if (on) unflipAll();
        },
        onLeave: () => { pairs.forEach((p) => { p.ghost.style.visibility = 'hidden'; }); },
        onEnterBack: () => { pairs.forEach((p) => { p.ghost.style.visibility = 'visible'; }); },
      },
    });
    pairs.forEach(({ card, target, ghost }, i) => {
      if (!target) {
        tl.fromTo(ghost, {
          x: () => start(card).x, y: () => start(card).y, width: () => start(card).w, height: () => start(card).h,
          rotation: () => start(card).rotation, opacity: 1,
        }, { opacity: 0, scale: 0.9, duration: 0.3 }, 0);
        return;
      }
      tl.fromTo(ghost, {
        x: () => start(card).x, y: () => start(card).y, width: () => start(card).w, height: () => start(card).h,
        rotation: () => start(card).rotation, opacity: 1,
      }, {
        x: () => docRect(target).x, y: () => docRect(target).y, width: () => docRect(target).w, height: () => docRect(target).h,
        rotation: 0, duration: 1, ease: 'power2.inOut',
      }, i * 0.05);
    });
    tl.to(caseCards, { opacity: 1, duration: 0.18, stagger: 0.03 }, 0.92);
    tl.to(pairs.map((p) => p.ghost), { opacity: 0, duration: 0.15 }, 1.02);

    const refreshDeal = () => tl.invalidate();
    window.addEventListener('deck:change', refreshDeal);
    return () => {
      window.removeEventListener('deck:change', refreshDeal);
      layer.remove();
      cards.forEach((c) => c.classList.remove('is-gone'));
    };
  }

  function reveals(gsap) {
    const groups = ['#work .section-head', '#funnel .funnel-copy', '#funnel .phone', '#feed .section-head', '.about-photo', '.about-copy', '.contact > *'];
    groups.forEach((sel) => {
      $$(sel).forEach((el) => {
        gsap.from(el, { y: 36, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
      });
    });
    if (!desktopQuery.matches) {
      $$('.case').forEach((el) => gsap.from(el, { y: 40, opacity: 0, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } }));
    }
    if (desktopQuery.matches) {
      gsap.fromTo('.feed-strip', { x: 60 }, { x: -60, ease: 'none', scrollTrigger: { trigger: '#feed', start: 'top bottom', end: 'bottom top', scrub: true } });
      gsap.fromTo('.about-photo img', { rotation: -5, y: 30 }, { rotation: 1, y: -30, ease: 'none', scrollTrigger: { trigger: '#about', start: 'top bottom', end: 'bottom top', scrub: true } });
    }
  }

  function startMotion() {
    if (!motionOK() || ctx) return;
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger, ...(window.SplitText ? [window.SplitText] : []));
    let undoDeal = null;
    ctx = gsap.context(() => {
      intro(gsap);
      undoDeal = deal(gsap, ScrollTrigger);
      reveals(gsap);
    });
    ctx.add(() => () => undoDeal?.());
    startSmoothScroll();
    // Fonts change line breaks; measure again once they are in.
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
  }

  function stopMotion() {
    stopSmoothScroll();
    if (ctx) { ctx.revert(); ctx = null; }
    deck.classList.remove('no-trans');
    $$('.case').forEach((el) => { el.style.opacity = ''; });
    $$('.deal-layer').forEach((el) => el.remove());
    cards.forEach((c) => c.classList.remove('is-gone'));
  }

  /* ---------- Pause motion ---------- */
  const pauseBtn = $('#pause-motion');
  const pauseText = $('.pause-text', pauseBtn);
  function renderPause() {
    root.classList.toggle('motion-paused', paused);
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseText.textContent = paused ? 'Play motion' : 'Pause motion';
  }
  pauseBtn.addEventListener('click', () => {
    paused = !paused;
    store.set(paused);
    renderPause();
    if (paused) stopMotion(); else startMotion();
  });
  reduceQuery.addEventListener?.('change', () => { if (reduceQuery.matches) stopMotion(); else startMotion(); });
  renderPause();

  try { startMotion(); } catch (err) { stopMotion(); console.warn('Motion disabled:', err); }
})();
