// local/resume-site/web/motion.js
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const counters = document.querySelectorAll('[data-count]');
  if (reduce || !window.gsap || !window.ScrollTrigger) {
    counters.forEach((el) => { el.textContent = el.dataset.final; });
    root.classList.add('static');
    return;
  }
  gsap.registerPlugin(ScrollTrigger);
  const fmt = (v, d) => (d > 0 ? v.toFixed(d) : Math.round(v).toLocaleString('en-US'));
  counters.forEach((el) => {
    const to = Number(el.dataset.count), dec = Number(el.dataset.decimals || 0);
    const pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
    const o = { v: 0 };
    el.textContent = `${pre}0${suf}`;
    gsap.to(o, { v: to, duration: 1.6, ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 85%', once: true },
      onUpdate: () => { el.textContent = `${pre}${fmt(o.v, dec)}${suf}`; },
      onComplete: () => { el.textContent = el.dataset.final; } });
  });
  gsap.utils.toArray('.chapter').forEach((ch) => gsap.from(ch.querySelectorAll('.reveal'),
    { y: 36, opacity: 0, stagger: 0.12, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: ch, start: 'top 75%' } }));
  gsap.from('.shelf .swatch', { y: -60, opacity: 0, stagger: 0.07, duration: 0.6, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.shelf', start: 'top 85%' } });
  gsap.utils.toArray('.funnel .bar').forEach((b) => gsap.fromTo(b, { scaleX: 0.25, transformOrigin: 'left center' },
    { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.funnel', start: 'top 85%', end: 'bottom 45%', scrub: true } }));
  const path = document.querySelector('.growth-fallback path');
  if (path) { const len = path.getTotalLength(); gsap.fromTo(path, { strokeDasharray: len, strokeDashoffset: len },
    { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: path, start: 'top 85%', end: 'bottom 40%', scrub: true } }); }
  gsap.from('.tiers .tier', { y: 40, opacity: 0, stagger: 0.18, duration: 0.6, ease: 'power2.out', scrollTrigger: { trigger: '.tiers', start: 'top 85%' } });
  gsap.timeline({ scrollTrigger: { trigger: '.ending', start: 'top 70%' } })
    .from('.phone .comment', { y: 20, opacity: 0, duration: 0.5 })
    .from('.phone .typing', { opacity: 0, duration: 0.3 }, '+=0.3')
    .to('.phone .typing', { opacity: 0, duration: 0.2 }, '+=0.8')
    .from('.phone .dm', { y: 20, opacity: 0, duration: 0.5 })
    .from('.phone .dm .btn', { y: 10, opacity: 0, stagger: 0.1, duration: 0.3 });
})();
