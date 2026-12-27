// Builds index.html (English) and ar.html (Arabic) from one template.
// Run: node src/build.mjs   (no dependencies)
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import en from './content.en.mjs';
import ar from './content.ar.mjs';
import * as legal from './legal.mjs';

// The public contact address. Rebuild after changing it.
const CONTACT_EMAIL = 'collateralclimateradar@gmail.com';

const map = JSON.parse(readFileSync(new URL('./map.json', import.meta.url)));

// Both languages must have exactly the same keys.
const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
const [enKeys, arKeys] = [keys({ ...en, legal: legal.en }), keys({ ...ar, legal: legal.ar })];
const missing = [...new Set([...enKeys, ...arKeys])].filter((k) => !enKeys.includes(k) || !arKeys.includes(k));
if (missing.length) throw new Error('Content mismatch: ' + missing.join(', '));

// Six invented properties. Every figure on the page is worked out from these.
// rate: fall in value in the scenario, %. In Mizan it depends on the flood zone and type of the property, not on the emirate.
const LEVELS = ['low', 'moderate', 'high', 'very_high'];
// The platform screens at emirate level, so a level belongs to an emirate and never to one property.
// Invented levels: flood, coastal, extreme heat.
const HAZARDS = { AD: [0, 2, 2], DU: [1, 3, 2], SH: [0, 0, 0], UQ: [0, 0, 0], RK: [1, 1, 1], FU: [1, 1, 1] };
const top = (emirate) => Math.max(...HAZARDS[emirate]);
const props = [
  { ref: 'L-104', type: 'apartment', place: 'dubai', at: [1466, 893], value: 4e6, loan: 3.4e6, emirate: 'DU', rate: 30 },
  { ref: 'L-118', type: 'villa', place: 'rak', at: [1590, 768], value: 6e6, loan: 4.8e6, emirate: 'RK', rate: 25 },
  { ref: 'L-121', type: 'hotel', place: 'abudhabi', at: [1356, 1010], value: 24e6, loan: 18e6, emirate: 'AD', rate: 30 },
  { ref: 'L-133', type: 'warehouse', place: 'alain', at: [1546, 1030], value: 9e6, loan: 6e6, emirate: 'AD', rate: 0 },
  { ref: 'L-140', type: 'commercial', place: 'dubai', at: [1500, 884], value: 12e6, loan: 7e6, emirate: 'DU', rate: 10 },
  { ref: 'L-152', type: 'villa', place: 'alain', at: [1570, 1058], value: 3e6, loan: 2.2e6, emirate: 'AD', rate: 0 },
].map((p) => {
  const after = (p.value * (100 - p.rate)) / 100;
  return { ...p, hazards: HAZARDS[p.emirate], after, gap: Math.max(0, p.loan - after) };
});
const sum = (f) => props.reduce((a, p) => a + f(p), 0);
const T = { value: sum((p) => p.value), loan: sum((p) => p.loan), after: sum((p) => p.after), gap: sum((p) => p.gap), gapBefore: sum((p) => Math.max(0, p.loan - p.value)) };
const plan = props.filter((p) => p.gap).sort((a, b) => b.gap - a.gap);

// The hero wave runs along the coast. "v" is how far inland a point is from it.
const WAVE = { x: 1440, y: 920, deg: -27 };
const inland = (x, y) => { const r = (WAVE.deg * Math.PI) / 180; return -(x - WAVE.x) * Math.sin(r) + (y - WAVE.y) * Math.cos(r); };
// The logo's own curve, repeated.
const waveLine = (n, w, h) => { let d = `M${(-n * w) / 2} 0`; for (let i = 0; i < n; i++) d += `c${w * 0.157} ${-h} ${w * 0.307} ${-h} ${w * 0.5} 0s${w * 0.343} ${h} ${w * 0.5} 0`; return d; };

// Only the site's own files and the inline scripts written below may run. The hashes are worked out
// from the finished page. Style attributes stay allowed: the bars use them, and so does GSAP.
const secure = (html) => {
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  const csp = `default-src 'none'; script-src 'self' ${hashes.join(' ')}; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'`;
  return html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="${csp}">\n  <meta name="referrer" content="strict-origin-when-cross-origin">`);
};

// Links to the legal page, used in both footers.
const legalLinks = (c, t, esc, file) => { const g = legal[c.lang]; return `<nav class="foot-legal" aria-label="${esc(g.linksLabel)}"><ul>${Object.entries(g.links).map(([id, text]) => `<li><a href="${file}#${id}">${t(text)}</a></li>`).join('')}</ul></nav>`; };

function page(c) {
  const rtl = c.dir === 'rtl';
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '’');
  // Latin product names keep their own direction inside Arabic text.
  const t = (s) => (rtl ? esc(s).replace(/Climate Guard AI( 1\.0)?|CCR|Natural Earth/g, (m) => `<bdi lang="en">${m}</bdi>`) : esc(s));
  const n = (v) => new Intl.NumberFormat('en-GB').format(v);
  const aed = (v) => `<span class="num">${t(c.app.aed).replace('{n}', `<bdi>${n(v)}</bdi>`)}</span>`;
  const pct = (v) => `<bdi dir="ltr" class="num">${+v.toFixed(1)}%</bdi>`;
  const fill = (s, o) => t(s).replace(/\{(\w+)\}/g, (_, k) => o[k]);
  const mail = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(c.contact.subject)}`;
  const logo = '<svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="5" fill="#101D2B" /><path d="M5 13c2.2-1.8 4.3-1.8 7 0s4.8 1.8 7 0" fill="none" stroke="#D4B77A" stroke-width="2" stroke-linecap="round" /></svg>';
  const level = (i) => `<span class="level"><i class="sw l${i}"></i>${t(c.levels[LEVELS[i]])}</span>`;
  const legend = `<ul class="legend">${LEVELS.map((_, i) => `<li>${level(i)}</li>`).join('')}</ul>`;
  const what = (p) => t(c.app.types[p.type]);
  const where = (p) => t(c.app.places[p.place]);
  const label = (k, dx, dy, end) => `<text x="${map.places[k][0] + dx}" y="${map.places[k][1] + dy}" text-anchor="${end !== rtl ? 'end' : 'start'}">${t(c.places[k])}</text>`;

  const points = map.points.map((p) => {
    const v = inland(p.x, p.y);
    const l = top(p.emirate);
    return `<g transform="translate(${p.x} ${p.y})"><circle class="pt-base" r="3.4" /><circle class="pt l${l}" data-v="${v.toFixed(0)}" r="${[4.6, 5.4, 6.4, 7.6][l]}" /></g>`;
  }).join('');
  const heroMap = `<svg viewBox="1135 660 640 620" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(c.hero.mapAlt)}">
          <path class="land-other" d="${map.landOther}" /><path class="land" d="${map.landUae}" /><path class="border" d="${map.border}" />
          <g class="labels">${label('abudhabi', -16, -14, true)}${label('dubai', -16, -14, true)}${label('rak', -16, -12, true)}${label('fujairah', 16, 6, false)}</g>
          ${points}
          <g transform="translate(${WAVE.x} ${WAVE.y}) rotate(${WAVE.deg})"><g transform="translate(18 -140)"><path class="wave" d="${waveLine(3, 150, 20)}" /></g></g>
        </svg>`;

  // ---- The platform's own screens, redrawn ----
  const screen = (active, title, sub, body) => `
        <figure class="app" aria-label="${esc(title)}">
          <div class="app-side" aria-hidden="true">
            <p class="app-brand" lang="en" dir="ltr">${logo}<span><b>CCR</b>Collateral Climate Radar</span></p>
            <ul>${c.app.nav.map((x, i) => `<li${i === active ? ' class="on"' : ''}>${t(x)}</li>`).join('')}</ul>
            <p class="app-org">${t(c.app.org)}<b>${t(c.app.orgName)}</b></p>
          </div>
          <div class="app-main">
            <div class="app-top" aria-hidden="true"><span class="app-lang" lang="${c.other.lang}">${c.app.lang}</span><span class="app-user"><i></i>${t(c.app.role)}</span></div>
            <div class="app-page">
              <div class="app-head"><p class="app-h">${t(title)} <span class="badge warn">${t(c.app.demo)}</span></p><p>${sub}</p></div>
              ${body}
            </div>
          </div>
        </figure>`;

  const S = c.app.screen;
  const counts = S.hazards.map((_, h) => LEVELS.map((_, l) => props.filter((p) => p.hazards[h] === l).length));
  const screening = screen(3, S.h, t(S.p), `<div class="app-two">
                <div class="box"><p class="box-h">${t(S.map)}</p><p class="box-p">${t(S.mapP)}</p>
                  <svg class="app-map" viewBox="1290 720 400 370" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path class="land-other" d="${map.landOther}" /><path class="land" d="${map.landUae}" /><path class="border" d="${map.border}" />
                  <g class="labels">${label('abudhabi', 32, 16, false)}${label('dubai', -10, -14, true)}${label('rak', -14, -8, true)}${label('alain', 26, -18, false)}</g>
                  ${props.map((p) => `<g transform="translate(${p.at})"><circle class="pin l${Math.max(...p.hazards)}" r="9" /></g>`).join('')}</svg></div>
                <div class="box"><p class="box-h">${t(S.dist)}</p>
                  <div class="dist">${counts.map((row, h) => `<div><p>${t(S.hazards[h])}</p><div class="dist-bar">${row.map((k, l) => (k ? `<span class="l${l}" style="flex-grow:${k}"><b>${k}</b><span class="sr">${t(c.levels[LEVELS[l]])}</span></span>` : '')).join('')}</div></div>`).join('')}</div>
                  ${legend}</div>
              </div>`);

  const M = c.app.mizan;
  const stat = (h, v, note) => `<div><dt>${t(h)}</dt><dd>${v}</dd><dd class="stat-n">${note}</dd></div>`;
  const mizan = screen(5, M.h, t(M.p), `<dl class="stats">
                ${stat(M.loss, aed(T.value - T.after), fill(M.lossN, { p: pct(((T.value - T.after) / T.value) * 100), v: aed(T.value) }))}
                ${stat(M.unc, aed(T.gap), fill(M.uncN, { v: aed(T.gapBefore) }))}
                ${stat(M.ltv, pct((T.loan / T.after) * 100), fill(M.ltvN, { p: pct((T.loan / T.value) * 100) }))}
              </dl>
              <div class="box flush"><table class="tb tb-mizan"><thead><tr><th>${t(M.prop)}</th><th class="c-bar">${t(M.bar)}</th><th class="end">${t(M.left)}</th></tr></thead><tbody>
                ${props.map((p) => `<tr><td>${what(p)}<small>${where(p)}</small></td><td class="c-bar"><span class="bar" style="--after:${p.after / p.value};--loan:${p.loan / p.value};--gap:${p.gap / p.value}"><i class="v"></i>${p.gap ? '<i class="g"></i>' : ''}<i class="ln"></i></span></td><td class="end">${p.gap ? `<b class="bad">${aed(p.gap)}</b>` : `<span class="muted">${t(M.none)}</span>`}</td></tr>`).join('')}
              </tbody></table><p class="key"><i></i>${t(M.key)}</p></div>`);

  const P = c.app.plan;
  let run = 0;
  const cover = screen(5, P.h, t(P.p), `<p class="warnbox">${t(P.warn)}</p>
              <div class="box flush"><table class="tb tb-plan"><thead><tr><th>${t(P.order)}</th><th>${t(P.loan)}</th><th>${t(P.type)}</th><th class="end">${t(P.gap)}</th><th class="end c-share">${t(P.share)}</th><th class="c-rev">${t(P.review)}</th></tr></thead><tbody>
                ${plan.map((p, i) => { run += p.gap; return `<tr><td><b class="rank">${i + 1}</b></td><td><bdi class="code">${p.ref}</bdi></td><td>${what(p)}<small>${where(p)}</small></td><td class="end"><b>${aed(p.gap)}</b></td><td class="end c-share">${pct((run / T.gap) * 100)}</td><td class="c-rev"><span class="badge warn">${t(P.todo)}</span></td></tr>`; }).join('')}
              </tbody></table></div>`);

  const B = c.app.brief, A = c.app.audit;
  const brief = `<div class="card brief"><p class="box-h">${t(B.h)} <span class="badge warn">${t(c.app.demo)}</span></p><p class="brief-lead">${t(B.lead)}</p><p class="box-p">${t(B.by)}</p>
            <ol>${B.tasks.map(([h, p, a], i) => `<li><div><p class="task-h">${t(h)} ${i ? '' : `<span class="badge bad-b">${t(B.urgent)}</span>`}</p><p class="box-p">${t(p)}</p></div><span class="fake-btn${i ? '' : ' pri'}" aria-hidden="true">${t(a)}</span></li>`).join('')}</ol></div>`;
  const audit = `<div class="card audit"><p class="box-h">${t(A.h)} <span class="badge warn">${t(c.app.demo)}</span></p><ul>${A.items.map(([h, who, at]) => `<li><p class="task-h">${t(h)}</p><p class="box-p">${t(who)} <bdi class="num">${at}</bdi></p></li>`).join('')}</ul></div>`;

  const first = plan[0], K = c.trust;
  const mk = (s) => `<mark>${s}</mark>`;
  const facts = [`${what(first)}<small>${where(first)}</small>`, mk(pct(first.rate)), mk(aed(first.gap)), t(K.first)];
  const navLinks = Object.entries(c.nav).map(([id, text]) => `<li><a href="#${id}"><span>${t(text)}</span></a></li>`).join('');
  const dep = c.security;

  return `<!DOCTYPE html>
<html lang="${c.lang}" dir="${c.dir}" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(c.title)}</title>
  <meta name="description" content="${esc(c.description)}">
  <meta property="og:title" content="${esc(c.title)}">
  <meta property="og:description" content="${esc(c.tagline)}">
  <meta property="og:type" content="website">
  <meta name="theme-color" content="#101D2B">
  <link rel="alternate" hreflang="${c.other.lang}" href="${c.other.file}">
  <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="assets/css/site.css">
  <script>
    (function (d) {
      try { if (localStorage.getItem('ccr-site.theme') === 'dark') d.dataset.theme = 'dark'; } catch (e) {}
      // Hide the map colours until the wave brings them; always show them if the scripts never run.
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        d.classList.add('pre');
        setTimeout(function () { d.classList.remove('pre'); }, 4000);
      }
    })(document.documentElement);
  </script>
  <script src="assets/js/gsap.min.js" defer></script>
  <script src="assets/js/ScrollTrigger.min.js" defer></script>
  <script src="assets/js/SplitText.min.js" defer></script>
  <script src="assets/js/site.js" defer></script>
</head>
<body>
  <a class="skip" href="#main">${t(c.skip)}</a>

  <header class="top">
    <div class="wrap top-in">
      <a class="brand" href="#main" aria-label="CCR, Collateral Climate Radar" lang="en" dir="ltr">${logo}<b>CCR</b></a>
      <nav id="nav" aria-label="${esc(c.navLabel)}"><ul>${navLinks}</ul></nav>
      <div class="tools">
        <button class="tool theme" type="button" data-dark="${esc(c.theme.dark)}" data-light="${esc(c.theme.light)}" hidden>${t(c.theme.dark)}</button>
        <a class="tool lang" href="${c.other.file}" lang="${c.other.lang}" dir="${c.other.dir}" hreflang="${c.other.lang}">${c.other.label}</a>
        <a class="btn btn-sky btn-s" href="#contact">${t(c.cta)}</a>
        <button class="tool menu-btn" type="button" aria-expanded="false" aria-controls="nav" hidden>${t(c.menu)}</button>
      </div>
    </div>
  </header>

  <main id="main" tabindex="-1">
    <section class="hero" aria-labelledby="hero-h">
      <div class="wrap hero-in">
        <div class="hero-copy">
          <h1 id="hero-h">${t(c.tagline)}</h1>
          <p class="pitch">${t(c.hero.pitch)}</p>
          <p class="actions"><a class="btn btn-sky" href="#contact">${t(c.cta)}</a><a class="btn btn-line" href="#how">${t(c.hero.second)}</a></p>
        </div>
      </div>
      <div class="hero-map">
        ${heroMap}
      </div>
      <div class="wrap hero-foot">
        <p class="legend-h">${t(c.hero.legend)}</p>${legend}
        <p class="hero-note">${t(c.hero.note)} <button class="replay" type="button" hidden>${t(c.hero.replay)}</button></p>
      </div>
    </section>

    <section class="sec" id="what" aria-labelledby="what-h">
      <div class="wrap">
        <div class="what-top"><h2 id="what-h">${t(c.what.h)}</h2><p class="lead">${t(c.what.lead)}</p></div>
        <dl class="words">${c.what.words.map(([w, d]) => `<div><dt lang="en" dir="ltr">${w}</dt><dd>${t(d)}</dd></div>`).join('')}</dl>
        <div class="flow">
          <svg class="flow-line" height="16" aria-hidden="true"><defs><pattern id="w" width="56" height="16" patternUnits="userSpaceOnUse"><path d="M0 8c8.8-7.2 17.2-7.2 28 0s19.2 7.2 28 0" /></pattern></defs><rect width="100%" height="16" fill="url(#w)" /></svg>
          <ol>${c.what.flow.map(([h, p]) => `<li><h3>${t(h)}</h3><p>${t(p)}</p></li>`).join('')}</ol>
        </div>
      </div>
    </section>

    <section class="sec alt" aria-labelledby="problem-h">
      <div class="wrap problem">
        <div><h2 id="problem-h">${t(c.problem.h)}</h2><p>${t(c.problem.p)}</p></div>
        <figure class="bal" role="img" aria-label="${esc(c.problem.alt)}">
          <div class="bal-row"><span>${t(c.problem.value)}</span><div class="bal-track"><i class="b-was"></i><i class="b-val"></i><i class="b-gap"></i><em>${t(c.problem.gap)}</em></div></div>
          <div class="bal-row"><span>${t(c.problem.loan)}</span><div class="bal-track"><i class="b-loan"></i></div></div>
          <figcaption>${t(c.problem.note)}</figcaption>
        </figure>
      </div>
    </section>

    <section class="sec" id="how" aria-labelledby="how-h">
      <div class="wrap">
        <div class="sec-top"><h2 id="how-h">${t(c.how.h)}</h2><p>${t(c.how.p)}</p></div>
        <ol class="steps">${c.how.steps.map((s, i) => `
          <li class="step"><div class="step-text"><h3><span class="step-n">${i + 1}</span>${t(s.h)}</h3><p>${t(s.p)}</p><p class="side">${t(s.side)}</p></div>${[screening, mizan, cover][i]}
          </li>`).join('')}
        </ol>
        <p class="fine">${t(c.how.note)}</p>
      </div>
    </section>

    <section class="sec trust" aria-labelledby="trust-h">
      <div class="wrap trust-in">
        <div class="trust-text"><h2 id="trust-h">${t(c.trust.h)}</h2><p>${t(c.trust.p)}</p>
          <button class="switch" type="button" role="switch" aria-checked="true" hidden><span class="knob" aria-hidden="true"></span><span>${t(K.sw)}</span><b data-on="${esc(K.on)}" data-off="${esc(K.off)}">${t(K.on)}</b></button></div>
        <div class="demo">
          <div class="demo-a"><p class="box-h">${t(K.left)}</p><dl>${K.rows.map((r, i) => `<div><dt>${t(r)}</dt><dd>${facts[i]}</dd></div>`).join('')}</dl></div>
          <div class="demo-b" aria-live="polite"><p class="box-h">${t(K.right)}</p><div class="words-on"><p class="say">${fill(K.words, { pct: mk(pct(first.rate)), gap: mk(aed(first.gap)) })}</p><p class="box-p">${t(K.hint)}</p></div><p class="words-off">${t(K.offText)}</p></div>
          <p class="fine">${t(K.note)}</p>
        </div>
      </div>
    </section>

    <section class="sec" id="capabilities" aria-labelledby="cap-h">
      <div class="wrap">
        <h2 id="cap-h">${t(c.cap.h)}</h2>
        <div class="cap-shots">${brief}${audit}</div>
        <dl class="caps">${c.cap.items.map(([h, p]) => `<div><dt>${t(h)}</dt><dd>${t(p)}</dd></div>`).join('')}</dl>
      </div>
    </section>

    <section class="sec dark" id="security" aria-labelledby="sec-h">
      <div class="wrap">
        <div class="sec-top"><h2 id="sec-h">${t(dep.h)}</h2><p>${t(dep.p)}</p></div>
        <div class="deploy">
          <div><div class="dg dg-cloud" role="img" aria-label="${esc(dep.cloud.label)}"><span class="me">${logo}${t(dep.cloud.bank)}</span><span>${t(dep.cloud.others)}</span><span>${t(dep.cloud.others)}</span></div><h3>${t(dep.cloud.h)}</h3><p>${t(dep.cloud.p)}</p></div>
          <div><div class="dg dg-prem" role="img" aria-label="${esc(dep.prem.label)}"><span class="net"><small>${t(dep.prem.net)}</small><span class="me">${logo}CCR</span></span></div><h3>${t(dep.prem.h)}</h3><p>${t(dep.prem.p)}</p></div>
        </div>
        <h3 class="both">${t(dep.listH)}</h3>
        <dl class="caps three">${dep.list.map((x) => `<div><dt>${t(x.h)}</dt><dd>${t(x.p)}</dd></div>`).join('')}</dl>
      </div>
    </section>

    <section class="sec alt" id="who" aria-labelledby="who-h">
      <div class="wrap split">
        <h2 id="who-h">${t(c.who.h)}</h2>
        <dl class="who">${c.who.rows.map((r) => `<div><dt>${t(r.h)}</dt><dd>${t(r.p)}</dd></div>`).join('')}</dl>
      </div>
    </section>

    <section class="sec" id="faq" aria-labelledby="faq-h">
      <div class="wrap split">
        <h2 id="faq-h">${t(c.faq.h)}</h2>
        <div class="faq">${c.faq.items.map(([q, a]) => `<details name="faq"><summary>${t(q)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></summary><p>${t(a)}</p></details>`).join('')}</div>
      </div>
    </section>

    <section class="contact" id="contact" aria-labelledby="contact-h">
      <div class="wrap contact-in">
        <div><h2 id="contact-h">${t(c.contact.h)}</h2>
        <p>${t(c.contact.p)}</p>
        <p class="actions"><a class="btn btn-white" href="${mail}">${t(c.cta)}</a><a class="mail" href="${mail}" dir="ltr">${CONTACT_EMAIL}</a></p>
        <p class="fine">${t(c.contact.note)} ${t(legal[c.lang].contactNote)} <a href="${legal[c.lang].file}#privacy">${t(legal[c.lang].contactLink)}</a></p></div>
        <div class="founders"><h3>${t(c.contact.founders)}</h3><dl>${c.contact.people.map(([name, role]) => `<div><dt>${t(name)}</dt><dd>${t(role)}</dd></div>`).join('')}</dl></div>
      </div>
    </section>
  </main>

  <footer class="foot">
    <div class="wrap foot-in">
      <div lang="en" dir="ltr" class="foot-name">${logo}<div><b>CCR — Collateral Climate Radar</b><p>Making Climate Risk Visible Across Real Estate Collateral.</p></div></div>
      <div class="foot-end"><p>${t(c.footer.powered)}</p><p>${t(c.footer.map)}</p>${legalLinks(c, t, esc, legal[c.lang].file)}</div>
    </div>
  </footer>
</body>
</html>
`;
}

// A plain reading page: no scripts beyond the saved light or dark choice.
function legalPage(c) {
  const g = legal[c.lang];
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '’');
  const t = (s) => (c.dir === 'rtl' ? esc(s).replace(/Collateral Climate Radar|CCR|“ccr-site\.theme”|GitHub Pages|GitHub|Google|IBM Plex Sans Arabic|© IBM Corp\.|© The Inter Project Authors|SIL Open Font License 1\.1|© GreenSock|GSAP|Natural Earth|Inter(?= )|Inter(?=،)|light|dark/g, (m) => `<bdi lang="en">${m}</bdi>`) : esc(s));
  const rich = (s) => t(s).replace('{mail}', `<a href="mailto:${CONTACT_EMAIL}" dir="ltr">${CONTACT_EMAIL}</a>`)
    .replace('{github}', `<a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement">${c.lang === 'ar' ? 'بيان خصوصية <bdi lang="en">GitHub</bdi>' : 'GitHub privacy statement'}</a>`);
  const logo = '<svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="5" fill="#101D2B" /><path d="M5 13c2.2-1.8 4.3-1.8 7 0s4.8 1.8 7 0" fill="none" stroke="#D4B77A" stroke-width="2" stroke-linecap="round" /></svg>';
  return `<!DOCTYPE html>
<html lang="${c.lang}" dir="${c.dir}" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(g.title)} | CCR</title>
  <meta name="description" content="${esc(g.description)}">
  <meta name="theme-color" content="#101D2B">
  <link rel="alternate" hreflang="${c.other.lang}" href="${g.other}">
  <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="assets/css/site.css">
  <script>try { if (localStorage.getItem('ccr-site.theme') === 'dark') document.documentElement.dataset.theme = 'dark'; } catch (e) {}</script>
</head>
<body>
  <a class="skip" href="#main">${t(c.skip)}</a>
  <header class="top"><div class="wrap top-in">
    <a class="brand" href="${g.home}" aria-label="CCR, Collateral Climate Radar" lang="en" dir="ltr">${logo}<b>CCR</b></a>
    <div class="tools legal-tools"><a class="tool" href="${g.home}">${t(g.back)}</a><a class="tool" href="${g.other}" lang="${c.other.lang}" dir="${c.other.dir}" hreflang="${c.other.lang}">${c.other.label}</a></div>
  </div></header>
  <main id="main" tabindex="-1" class="wrap legal">
    <h1>${t(g.title)}</h1>
    <p class="fine">${t(g.updated)}</p>
    <p class="lead">${t(g.intro)}</p>
    ${g.sections.map((s) => `<section id="${s.id}" aria-labelledby="${s.id}-h"><h2 id="${s.id}-h">${t(s.h)}</h2><div>${s.parts.map(([h, ps]) => `${h ? `<h3>${t(h)}</h3>` : ''}${ps.map((p) => `<p>${rich(p)}</p>`).join('')}`).join('')}</div></section>`).join('\n    ')}
  </main>
  <footer class="foot"><div class="wrap foot-in">
    <div lang="en" dir="ltr" class="foot-name">${logo}<div><b>CCR — Collateral Climate Radar</b><p>Making Climate Risk Visible Across Real Estate Collateral.</p></div></div>
    <div class="foot-end">${legalLinks(c, t, esc, '')}</div>
  </div></footer>
</body>
</html>
`;
}

for (const c of [en, ar]) {
  writeFileSync(new URL(`../${legal[c.lang].file}`, import.meta.url), secure(legalPage(c)));
  writeFileSync(new URL(`../${c.file}`, import.meta.url), secure(page(c)));
  console.log('built', c.file);
}
