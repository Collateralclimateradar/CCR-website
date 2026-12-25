/* CCR marketing site behaviour. The page reads completely without this file. */
(() => {
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const { gsap, ScrollTrigger, SplitText } = window;
  const moves = () => gsap && !calm.matches;
  const rtl = root.dir === 'rtl';
  if (gsap) gsap.registerPlugin(...[ScrollTrigger, SplitText].filter(Boolean));

  /* Menu */
  const menuBtn = $('.menu-btn'), nav = $('#nav'), wide = matchMedia('(min-width: 1181px)');
  root.classList.add('js');
  const setMenu = (open) => { nav.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', open); };
  const syncMenu = () => { menuBtn.hidden = wide.matches; setMenu(false); };
  syncMenu(); wide.addEventListener('change', syncMenu);
  menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  document.addEventListener('click', (e) => { if (!e.target.closest('.menu-btn, #nav') || e.target.closest('#nav a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
  });

  /* Light and dark, as in the platform. Light is the default. */
  const theme = $('.theme');
  const label = () => { theme.textContent = root.dataset.theme === 'dark' ? theme.dataset.light : theme.dataset.dark; };
  theme.hidden = false; label();
  theme.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('ccr-site.theme', root.dataset.theme); } catch { /* private mode */ }
    label();
  });

  /* Mark the current section, and keep it when switching language */
  let current = '';
  const lang = $('.lang'), langHref = lang.getAttribute('href');
  const spy = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) current = e.target.id;
      else if (current === e.target.id) current = '';
    }
    $$('a', nav).forEach((a) => {
      if (current && a.hash === '#' + current) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    lang.setAttribute('href', langHref + (current ? '#' + current : ''));
  }, { rootMargin: '-45% 0px -54% 0px' });
  $$('main section[id]').forEach((s) => spy.observe(s));

  /* The one big moment: the wave from the logo rolls in over the coast like a
     tide. Each property takes its hazard colour as the wave passes it, then
     the wave draws back to sea and rests. */
  const REST = -140, IN = 2.6, FAR = 330;
  const replay = $('.replay'), wave = $('.wave'), pts = $$('.pt');
  let tide;
  const showAll = () => root.classList.remove('pre');
  function playTide() {
    if (!moves()) { showAll(); return; }
    tide?.kill();
    tide = gsap.timeline({ onComplete: () => gsap.set([wave, ...pts], { clearProps: 'all' }) });
    tide.fromTo(wave, { y: -150, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, ease: 'power2.out' }, 0)
      .to(wave, { y: FAR - REST, duration: IN, ease: 'none' }, 0.7)
      .to(wave, { y: 0, duration: 1.8, ease: 'power2.inOut' }, 0.7 + IN);
    pts.forEach((p) => {
      const at = 0.7 + ((+p.dataset.v - REST) / (FAR - REST)) * IN;
      tide.fromTo(p, { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.5, ease: 'power3.out' }, Math.max(0.7, at));
    });
    showAll();
  }
  function playHeadline() {
    if (!moves() || !SplitText) return;
    // Lines, never letters: splitting letters would break Arabic joins.
    const split = SplitText.create('.hero h1', { type: 'lines', mask: 'lines', linesClass: 'line' });
    gsap.from(split.lines, { yPercent: 120, duration: 0.8, stagger: 0.09, ease: 'power3.out', onComplete: () => split.revert() });
  }
  // Wait briefly for the fonts, so the headline is split where it really wraps.
  Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(() => { playTide(); playHeadline(); });
  const syncReplay = () => { replay.hidden = !moves(); if (calm.matches) tide?.progress(1); };
  syncReplay(); calm.addEventListener('change', syncReplay);
  replay.addEventListener('click', playTide);

  /* Quieter motion, each showing a relationship. Transforms and clips only. */
  if (gsap && ScrollTrigger) {
    const start = rtl ? '100% 50%' : '0% 50%', end = rtl ? '0% 50%' : '100% 50%';
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
      // The bank's records flow through CCR to the team.
      gsap.fromTo('.flow-line', { clipPath: rtl ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0%)', ease: 'none',
        scrollTrigger: { trigger: '.flow', start: 'top 85%', end: 'top 40%', scrub: 0.4 } });

      // The value shrinks past the loan, and the uncovered part appears.
      const W = 0.62, L = 0.78, cross = (1 - L) / (1 - W);
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.bal', start: 'top 80%', end: 'bottom 55%', scrub: 0.5 } })
        .from('.b-val', { scaleX: 1 / W, transformOrigin: start, duration: 1 }, 0)
        .from('.b-gap', { scaleX: 0, transformOrigin: end, duration: 1 - cross }, cross)
        .from('.bal em', { autoAlpha: 0, duration: 0.15 }, 0.85);

      // Each screen works once, when it is first seen.
      const once = (trigger) => ({ trigger, start: 'top 62%', once: true });
      gsap.timeline({ scrollTrigger: once('.dist') })
        .from('.app-map .pin', { scale: 0, transformOrigin: '50% 50%', duration: 0.5, stagger: 0.07, ease: 'power3.out' }, 0)
        .from('.dist-bar', { scaleX: 0, transformOrigin: start, duration: 0.7, stagger: 0.12, ease: 'power3.out' }, 0.1);
      const falls = gsap.timeline({ scrollTrigger: once('.tb-mizan') });
      $$('.tb-mizan .bar').forEach((bar, i) => {
        const g = $('.g', bar), after = +bar.style.getPropertyValue('--after'), loan = +bar.style.getPropertyValue('--loan');
        const at = 0.25 + i * 0.09;
        if (after < 1) falls.from($('.v', bar), { scaleX: 1 / after, transformOrigin: start, duration: 0.9, ease: 'none' }, at);
        if (g) falls.from(g, { scaleX: 0, transformOrigin: end, duration: 0.9 * (loan - after) / (1 - after), ease: 'none' }, at + 0.9 * (1 - loan) / (1 - after));
      });
      falls.from('.tb-mizan .bad', { autoAlpha: 0, duration: 0.3, stagger: 0.09 }, 1.1);
      gsap.from('.tb-plan tbody tr', { y: 18, autoAlpha: 0, duration: 0.45, stagger: 0.16, ease: 'power3.out', scrollTrigger: once('.tb-plan') });
    });
    document.fonts.ready.then(() => ScrollTrigger.refresh());
    // Opening an answer changes the page height.
    $$('.faq details').forEach((d) => d.addEventListener('toggle', () => ScrollTrigger.refresh()));
  }

  /* AI on or off: the words go, the results stay */
  const sw = $('.switch'), demo = $('.demo'), state = $('b', sw);
  sw.hidden = false;
  sw.addEventListener('click', () => {
    const on = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', on);
    state.textContent = on ? state.dataset.on : state.dataset.off;
    demo.classList.toggle('ai-off', !on);
    if (moves()) gsap.fromTo($(on ? '.words-on' : '.words-off', demo), { opacity: 0 }, { opacity: 1, duration: 0.3, overwrite: true });
  });
})();
