/* CCR marketing site behaviour: menu, language link, hero sweep, example board.
   The page reads completely without this file. */
(() => {
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const gsap = window.gsap;
  const canMove = () => gsap && !calm.matches;
  root.classList.add('js');
  const plugins = ['Flip', 'ScrollTrigger', 'SplitText', 'DrawSVGPlugin'].map((n) => window[n]).filter(Boolean);
  if (gsap) gsap.registerPlugin(...plugins);

  /* Menu */
  const menuBtn = $('.menu-btn'), nav = $('#nav');
  menuBtn.hidden = false;
  const wide = matchMedia('(min-width: 1081px)');
  const setMenu = (open) => { nav.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', open); };
  const syncMenu = () => { menuBtn.hidden = wide.matches; setMenu(false); };
  syncMenu(); wide.addEventListener('change', syncMenu);
  menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.top')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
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

  /* Hero: one radar turn finds the example properties, then the surge comes
     inland and marks the exposed ones. Plays once, then rests. */
  const TURN = 3.2;
  const replay = $('.replay');
  let show;
  const reveal = () => root.classList.remove('pre');
  function playHeadline() {
    if (!canMove() || !window.SplitText) return;
    // Lines, never letters: splitting letters would break Arabic joins.
    const split = SplitText.create('.hero h1', { type: 'lines', mask: 'lines', linesClass: 'line' });
    gsap.from(split.lines, { yPercent: 130, duration: 0.9, stagger: 0.1, ease: 'power3.out', onComplete: () => split.revert() });
  }
  function playSweep() {
    if (!canMove()) { reveal(); return; }
    show?.progress(1).kill();
    const pts = $$('.hero .pt'), alerts = $$('.hero .alert');
    show = gsap.timeline({ onComplete: () => gsap.set([...pts, ...alerts, '.surge', '.hero .coast', '.depths g', '.sweep'], { clearProps: 'all' }) });
    if (window.DrawSVGPlugin) show.fromTo('.hero .coast', { drawSVG: '0%' }, { drawSVG: '100%', duration: 1.5, ease: 'power2.inOut' }, 0);
    show
      .fromTo('.hero .depths > g', { strokeWidth: 0 }, { strokeWidth: (i) => [120, 66, 24][i], duration: 1.3, stagger: 0.12, ease: 'power2.out' }, 0)
      .fromTo('.sweep', { rotation: 0 }, { rotation: 360, duration: TURN, ease: 'none' }, 0.5)
      .fromTo('.sweep', { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.5)
      .to('.sweep', { opacity: 0, duration: 0.7 }, 0.5 + TURN - 0.3);
    pts.forEach((p) => show.fromTo(p, { scale: 0, svgOrigin: '0 0' }, { scale: 1, duration: 0.45, ease: 'power3.out' }, 0.5 + p.dataset.a * TURN));
    show
      .fromTo('.surge', { strokeWidth: 0 }, { strokeWidth: 22, duration: 1.4, ease: 'power2.inOut' }, 0.5 + TURN - 0.4)
      .fromTo(alerts, { scale: 0, svgOrigin: '0 0' }, { scale: 1, duration: 0.5, stagger: 0.05, ease: 'power3.out' }, 0.5 + TURN + 0.2);
    reveal();
  }
  // Wait briefly for the fonts, so the headline is split where it really wraps.
  Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(() => { playSweep(); playHeadline(); });
  const syncReplay = () => { replay.hidden = !canMove(); if (calm.matches) show?.progress(1); };
  syncReplay(); calm.addEventListener('change', syncReplay);
  replay.addEventListener('click', playSweep);

  /* Example board */
  const board = $('.board'), list = $('.loans', board), loans = $$('.loan', board);
  const slider = $('#shock'), shockBox = $('.shock', board), tabs = $$('.tabs button', board), summary = $('.summary', board);
  const Flip = window.Flip;
  $('.tabs', board).hidden = false;
  let step = 0, shock = 0, used = false, tween;

  // Simplified for illustration: value falls with exposure and with the size of the shock.
  const valueAfter = (li) => li.dataset.cover * (1 - li.dataset.exp * shock * 0.55);

  function render() {
    let under = 0;
    const scored = loans.map((li) => {
      const v = valueAfter(li), short = v < 0.999;
      if (short) under++;
      li.style.setProperty('--v', v.toFixed(4));
      li.classList.toggle('under', short);
      $('.state', li).textContent = short ? board.dataset.under : board.dataset.ok;
      return { li, v };
    });
    const order = step === 2 ? [...scored].sort((a, b) => a.v - b.v).map((x) => x.li) : loans;
    order.forEach((li, i) => {
      $('.rank', li).textContent = step === 2 && li.classList.contains('under') ? board.dataset.review.replace('{n}', i + 1) : '';
    });
    if (order.some((li, i) => list.children[i] !== li)) {
      const state = canMove() && Flip ? Flip.getState(loans) : null;
      list.append(...order);
      if (state) Flip.from(state, { duration: 0.7, ease: 'power2.inOut' });
    }
    const text = under ? board.dataset.ssome.replace('{n}', under) : step === 0 ? board.dataset.s0 : board.dataset.snone;
    if (summary.textContent !== text) summary.textContent = text;
    slider.value = Math.round(shock * 100);
  }
  function moveShock(to, done) {
    tween?.kill();
    if (!canMove()) { shock = to; render(); done?.(); return; }
    const s = { v: shock };
    tween = gsap.to(s, { v: to, duration: 1.1, ease: 'power2.inOut', onUpdate: () => { shock = s.v; render(); }, onComplete: done });
  }
  function go(next) {
    if (next === step) return;
    step = next;
    board.dataset.step = step;
    shockBox.hidden = step === 0;
    tabs.forEach((b, i) => b.setAttribute('aria-pressed', i === step));
    if (step === 0) moveShock(0);
    else if (!used && shock < 0.6) moveShock(0.6);
    else render();
  }
  tabs.forEach((b) => b.addEventListener('click', () => { used = used && +b.dataset.go !== 0; go(+b.dataset.go); }));
  slider.addEventListener('input', () => { tween?.kill(); used = true; shock = slider.value / 100; render(); });

  // Beside the sticky board, reading a step also moves the board to it.
  const side = matchMedia('(min-width: 901px)');
  const steps = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting && side.matches) go(+e.target.dataset.step);
  }), { rootMargin: '-40% 0px -58% 0px' });
  $$('.steps li[data-step]').forEach((li) => steps.observe(li));

  /* Scroll-linked: the surge scene and the line beside the steps.
     Both follow the scrollbar; nothing is pinned or hijacked. */
  if (gsap && window.ScrollTrigger) {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.scene', start: 'top 70%', end: 'bottom 75%', scrub: 0.6 } })
        .from('.s-water', { y: 92, duration: 1 }, 0)
        .from('.s-value', { scaleY: 250 / 150, transformOrigin: '50% 100%', duration: 1 }, 0)
        .from('.s-gap', { scaleY: 0, transformOrigin: '50% 0%', duration: 0.6 }, 0.4);
    });
    mm.add('(prefers-reduced-motion: no-preference) and (min-width: 901px)', () => {
      gsap.from('.rail i', { scaleY: 0, ease: 'none', scrollTrigger: { trigger: '.steps', start: 'top 40%', end: 'bottom 75%', scrub: 0.4 } });
    });
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }

  /* AI on or off: the words go, the results stay */
  const sw = $('.switch'), demo = $('.split-demo');
  sw.hidden = false;
  sw.addEventListener('click', () => {
    const on = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', on);
    $('b', sw).textContent = on ? $('b', sw).dataset.on : $('b', sw).dataset.off;
    demo.classList.toggle('ai-off', !on);
    if (canMove()) gsap.fromTo($(on ? '.words' : '.words-off', demo), { opacity: 0 }, { opacity: 1, duration: 0.3, overwrite: true });
  });

  /* Mizan: the balance tips once, when it comes into view */
  const mizan = $('.fig-mizan');
  if (!calm.matches) {
    mizan.classList.add('level');
    const tip = new IntersectionObserver(([e]) => { if (e.isIntersecting) { mizan.classList.remove('level'); tip.disconnect(); } }, { threshold: 0.8 });
    tip.observe(mizan);
  }
})();
