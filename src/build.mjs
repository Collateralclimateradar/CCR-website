// Builds index.html (English) and ar.html (Arabic) from one template.
// Run: node src/build.mjs   (no dependencies)
import { readFileSync, writeFileSync } from 'node:fs';
import en from './content.en.mjs';
import ar from './content.ar.mjs';

// ---- Set your real contact address here, then rebuild. ----
const CONTACT_EMAIL = 'demo@example.com';

const map = JSON.parse(readFileSync(new URL('./map.json', import.meta.url)));

// Both languages must have exactly the same keys.
const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
const missing = [...new Set([...keys(en), ...keys(ar)])].filter((k) => !keys(en).includes(k) || !keys(ar).includes(k));
if (missing.length) throw new Error('Content mismatch: ' + missing.join(', '));

const W = 2400, H = 1600;
const pc = (v, of) => `${+((v / of) * 100).toFixed(3)}%`;

function page(c) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '’');
  // Latin product names keep their own direction inside Arabic text.
  const t = (s) => c.lang === 'ar' ? esc(s).replace(/Climate Guard AI( 1\.0)?|CCR|Natural Earth/g, (m) => `<bdi lang="en">${m}</bdi>`) : esc(s);
  const mail = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(c.contact.subject)}`;
  const mark = `<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M3 20a13 13 0 0 1 26 0M9 20a7 7 0 0 1 14 0" /><path class="mark-water" d="M1 25q3.75-3 7.5 0t7.5 0 7.5 0 7.5 0" /><circle cx="16" cy="19" r="2.2" /></svg>`;

  const pts = map.points.map((p) => {
    const a = (Math.atan2(p.x - map.radar[0], map.radar[1] - p.y) / (2 * Math.PI) + 1) % 1;
    return `<g transform="translate(${p.x} ${p.y})"><g class="pt" data-a="${a.toFixed(3)}"><circle class="dot" /></g>${p.exposed ? '<g class="alert"><circle class="alert-ring" /><circle class="alert-dot" /></g>' : ''}</g>`;
  }).join('');
  const place = (k, dx, dy, cls = '', anchor = '') => `<text class="place ${cls}" x="${map.places[k][0]}" y="${map.places[k][1]}" dx="${dx}" dy="${dy}"${anchor ? ` text-anchor="${anchor}"` : ''}>${c.places[k]}</text>`;
  // Physical anchoring: in RTL text, "start" is the right-hand end.
  const L = c.dir === 'rtl' ? 'end' : 'start', R = c.dir === 'rtl' ? 'start' : 'end';

  const chart = `
      <div class="chart" role="img" aria-label="${esc(c.hero.mapAlt)}">
        <svg viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">
          <defs>
            <path id="uae" d="${map.landUae}" /><path id="others" d="${map.landOther}" />
            <path id="coast" d="${map.coastUae}" /><path id="border" d="${map.border}" />
            <clipPath id="clip-uae"><use href="#uae" /></clipPath>
          </defs>
          <g class="depths"><g class="d3"><use href="#others" /><use href="#uae" /></g><g class="d2"><use href="#others" /><use href="#uae" /></g><g class="d1"><use href="#others" /><use href="#uae" /></g></g>
          <use class="land-other" href="#others" /><use class="land-uae" href="#uae" />
          <g clip-path="url(#clip-uae)"><use class="surge" href="#coast" /></g>
          <use class="border" href="#border" />${map.coastUae.split('M').filter(Boolean).map((d) => `<path class="coast" d="M${d}" />`).join('')}
          <g class="graticule">${map.lons.map(([, x]) => `<path d="M${x} -400V2000" />`).join('')}${map.lats.map(([, y]) => `<path d="M-1200 ${y}H3600" />`).join('')}</g>
          <g class="rings">${[160, 320, 480].map((r) => `<circle cx="${map.radar[0]}" cy="${map.radar[1]}" r="${r}" />`).join('')}</g>
          <g class="points">${pts}</g>
          <g class="places">
            ${place('gulf', 0, 0, 'water', 'middle')}
            ${place('abudhabi', -14, -14, '', R)}${place('dubai', -14, -12, '', R)}${place('rak', -14, -10, '', R)}${place('fujairah', 16, 6, 'east', L)}${place('uae', 0, 0, 'country', 'middle')}
          </g>
        </svg>
        <div class="sweep" style="left:${pc(map.radar[0] - 480, W)};top:${pc(map.radar[1] - 480, H)};width:${pc(960, W)}"></div>
      </div>`;

  const scale = `<div class="scale" aria-hidden="true"><div class="scale-in">${map.lons.map(([d, x]) => `<span style="left:${pc(x, W)}">${d}°E</span>`).join('')}</div></div>`;

  // Example loans for the board. cover = property value / loan; exposure = 0..1. Invented numbers.
  const loans = [[1.15, 0.9, 'high'], [1.35, 0.6, 'medium'], [1.3, 1, 'high'], [1.2, 0.15, 'low'], [1.08, 0.35, 'medium'], [1.4, 0.1, 'low']];
  const rows = loans.map(([cover, exp, level], i) => `
            <li class="loan" data-cover="${cover}" data-exp="${exp}" style="--v:${cover}">
              <div class="loan-name"><strong>${t(c.board.loans[i])}</strong><span class="exposure ${level}"><i aria-hidden="true"></i>${t(c.board.exposure[level])}</span></div>
              <div class="track" aria-hidden="true"><i class="value"></i><i class="gap"></i></div>
              <div class="status"><b class="rank"></b><span class="state">${t(c.board.ok)}</span></div>
            </li>`).join('');

  const mini = `<svg class="fig fig-map" viewBox="1290 700 420 215" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g class="depths"><g class="d2"><use href="#others" /><use href="#uae" /></g><g class="d1"><use href="#others" /><use href="#uae" /></g></g><use class="land-other" href="#others" /><use class="land-uae" href="#uae" /><use class="border" href="#border" /><use class="coast" href="#coast" />${map.points.map((p) => `<circle class="${p.exposed ? 'hot' : 'cool'}" cx="${p.x}" cy="${p.y}" r="${p.exposed ? 5 : 3.6}" />`).join('')}</svg>`;

  // Problem scene. Drawn in its end state; site.js scrubs it from calm sea to surge.
  const rtl = c.dir === 'rtl', gx = rtl ? 92 : 468;
  const scene = `<svg class="scene" viewBox="0 0 560 400" role="img" aria-label="${esc(c.problem.alt)}">
            <defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#f6dbe7" /><rect width="2.6" height="7" fill="#a3195b" /></pattern><clipPath id="clip-scene"><rect width="376" height="360" /></clipPath></defs>
            <g transform="${rtl ? 'translate(560 0) scale(-1 1)' : ''}"><g clip-path="url(#clip-scene)">
              <path class="s-house" d="M196 176h92v104h-92zM248 140h76v140h-76zM188 170h64v8h-64zM242 133h90v8h-90z" />
              <path class="s-glass" d="M208 196h28v22h-28zM262 156h20v26h-20zM292 156h20v26h-20zM262 202h50v22h-50z" />
              <path class="s-palm" d="M352 282q-6-50 2-92M354 190q-22-14-34 4M354 190q-8-24-28-20M354 190q4-24 24-20M354 190q22-12 30 8M354 190q-12 6-14 24M354 190q14 6 14 24" />
              <g class="s-water"><path d="M-10 244q12-7 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0V480H-10Z" /><path class="s-line" d="M-10 244q12-7 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0" /></g>
              <path class="s-ground" d="M0 344C70 338 110 300 176 280H376V360H0Z" />
            </g></g>
            <path class="s-base" d="M${rtl ? 0 : 400} 360H${rtl ? 160 : 560}" />
            <rect class="s-value" x="${gx - 32}" y="210" width="64" height="150" /><rect class="s-gap" x="${gx - 32}" y="150" width="64" height="60" fill="url(#hatch)" />
            <path class="s-loan" d="M${gx - 62} 150H${gx + 62}" />
            <text x="${gx}" y="50">${t(c.board.loan)}</text><path class="s-lead" d="M${gx + 50} 60V146" />
            <text x="${gx}" y="386">${t(c.board.value)}</text>
          </svg>`;

  const section = `<svg class="fig fig-section" viewBox="0 0 320 215" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
              <path class="surge-water" d="M0 128H176L150 150 0 190Z" /><path class="sea" d="M0 156H138L100 215H0Z" /><path class="surge-line" d="M0 128H214" />
              <path class="ground" d="M0 206C60 196 96 178 138 156 180 134 236 118 320 100V215H0Z" />
              <path class="bld hot" d="M150 104h22v35l-22 12z" /><path class="bld" d="M206 82h20v41l-20 6zM232 58h26v55l-26 7zM272 78h20v28l-20 5z" />
            </svg>`;

  const balance = `<svg class="fig fig-mizan" viewBox="0 0 320 200" aria-hidden="true">
              <path class="post" d="M160 46V164M122 164H198" />
              <g class="beam"><path d="M66 46H254" /><g class="pan" style="transform-origin:66px 46px"><path d="M66 46 40 104H92Z" /><rect class="w-value" x="46" y="82" width="40" height="22" /><text x="66" y="126">${t(c.cap.mizan.a)}</text></g><g class="pan" style="transform-origin:254px 46px"><path d="M254 46 228 104H280Z" /><rect class="w-loan" x="234" y="74" width="40" height="30" /><text x="254" y="126">${t(c.cap.mizan.b)}</text></g></g>
              <circle cx="160" cy="46" r="5" />
            </svg>`;

  const plan = `<div class="fig fig-plan" aria-hidden="true">${[78, 54, 31].map((w, i) => `<p><b>${i + 1}</b><i style="inline-size:${w}%"></i></p>`).join('')}</div>`;
  const brief = `<div class="fig fig-brief" aria-hidden="true"><div><b>${t(c.cap.brief.a)}</b><p class="hot">${t(c.cap.brief.b)}</p><i></i><i style="inline-size:62%"></i><p>${t(c.cap.brief.c)}</p><i></i><i style="inline-size:78%"></i></div></div>`;

  const feature = (k, fig) => `<li class="feature f-${k}">${fig}<h3>${t(c.cap[k].h)}</h3><p>${t(c.cap[k].p)}</p></li>`;
  const navLinks = Object.entries(c.nav).map(([id, label]) => `<li><a href="#${id}">${t(label)}</a></li>`).join('');

  const cloudFig = `<svg viewBox="0 0 480 200" role="img" aria-label="${esc(c.security.cloud.label)}">${[0, 1, 2].map((i) => `<g transform="translate(${18 + (c.dir === 'rtl' ? 2 - i : i) * 152} 30)" class="${i ? 'cell' : 'cell mine'}"><rect width="140" height="140" /><path d="M44 86V58h52v28M38 86h64M38 58l32-18 32 18zM57 58v28M70 58v28M83 58v28" /><text x="70" y="118">${t(i ? c.security.cloud.others : c.security.cloud.bank)}</text></g>`).join('')}</svg>`;
  const flip = c.dir === 'rtl';
  const X = (x, w = 0) => (flip ? 480 - x - w : x);
  const premFig = `<svg viewBox="0 0 480 200" role="img" aria-label="${esc(c.security.prem.label)}"><rect class="net" x="${X(18, 292)}" y="30" width="292" height="140" /><text x="${X(164)}" y="54">${t(c.security.prem.net)}</text><g class="cell mine"><rect x="${X(104, 120)}" y="76" width="120" height="70" /><text x="${X(164)}" y="118" class="big">CCR</text></g><path class="cut" d="M${X(326)} 100H${X(356)}" /><path class="cut-x" d="M${X(341) - 8} 92l16 16m0-16l-16 16" /><g class="cell"><rect x="${X(372, 90)}" y="65" width="90" height="70" /><text x="${X(417)}" y="105">${t(c.security.prem.out)}</text></g></svg>`;

  return `<!DOCTYPE html>
<html lang="${c.lang}" dir="${c.dir}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(c.title)}</title>
  <meta name="description" content="${esc(c.description)}">
  <meta property="og:title" content="${esc(c.title)}">
  <meta property="og:description" content="${esc(c.tagline)}">
  <meta property="og:type" content="website">
  <meta name="theme-color" content="#ffffff">
  <link rel="alternate" hreflang="${c.other.lang}" href="${c.other.file}">
  <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="assets/css/site.css">
  <script>
    // Hide the map marks until the opening sweep finds them; always reveal if the scripts never run.
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.documentElement.classList.add('pre');
      setTimeout(function () { document.documentElement.classList.remove('pre'); }, 4000);
    }
  </script>
  <script src="assets/js/gsap.min.js" defer></script>
  <script src="assets/js/Flip.min.js" defer></script>
  <script src="assets/js/ScrollTrigger.min.js" defer></script>
  <script src="assets/js/SplitText.min.js" defer></script>
  <script src="assets/js/DrawSVGPlugin.min.js" defer></script>
  <script src="assets/js/site.js" defer></script>
</head>
<body>
  <a class="skip" href="#main">${t(c.skip)}</a>

  <header class="top">
    <div class="wrap top-in">
      <a class="brand" href="#main" aria-label="CCR, Collateral Climate Radar" lang="en" dir="ltr">${mark}<b>CCR</b></a>
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav" hidden>${t(c.menu)}</button>
      <nav id="nav" aria-label="${esc(c.navLabel)}"><ul>${navLinks}</ul></nav>
      <a class="lang" href="${c.other.file}" lang="${c.other.lang}" dir="${c.other.dir}" hreflang="${c.other.lang}">${c.other.label}</a>
      <a class="btn btn-small" href="#contact">${t(c.cta)}</a>
    </div>
  </header>

  <main id="main" tabindex="-1">
    <section class="hero" aria-labelledby="hero-h">
      <div class="hero-stage">
      <div class="hero-text wrap">
        <div class="hero-copy">
          <p class="hero-name" lang="en" dir="ltr">CCR<span>Collateral Climate Radar</span></p>
          <h1 id="hero-h">${t(c.tagline)}</h1>
          <p class="pitch">${t(c.hero.pitch)}</p>
          <p class="actions"><a class="btn" href="#contact">${t(c.cta)}</a><a class="link" href="#how">${t(c.hero.second)}</a></p>
          <p class="audience">${t(c.hero.audience)}</p>
        </div>
      </div>
      <div class="hero-map">${chart}
        ${scale}
      </div>
      </div>
      <div class="hero-key">
        <div class="wrap key-in">
          <span class="key"><i class="k-dot" aria-hidden="true"></i>${t(c.hero.keyScreened)}</span>
          <span class="key"><i class="k-alert" aria-hidden="true"></i>${t(c.hero.keyExposed)}</span>
          <span class="key-note">${t(c.hero.note)}</span>
          <button type="button" class="replay" hidden>${t(c.hero.replay)}</button>
        </div>
      </div>
    </section>

    <section class="problem" aria-labelledby="problem-h">
      <div class="wrap problem-in">
        <h2 id="problem-h">${t(c.problem.h)}</h2>
        <div class="problem-text">${c.problem.p.map((p) => `<p>${t(p)}</p>`).join('')}</div>
        <figure>${scene}<figcaption>${t(c.problem.note)}</figcaption></figure>
      </div>
    </section>

    <section class="how" id="how" aria-labelledby="how-h">
      <div class="wrap">
        <h2 id="how-h">${t(c.how.h)}</h2>
        <div class="how-in">
          <ol class="steps"><li class="rail" aria-hidden="true"><i></i></li>${c.how.steps.map((s, i) => `<li data-step="${i}"><h3><span aria-hidden="true">${i + 1}</span>${t(s.h)}</h3><p>${t(s.p)}</p></li>`).join('')}</ol>
          <div class="board-col">
            <div class="board" data-step="0" data-ok="${esc(c.board.ok)}" data-under="${esc(c.board.under)}" data-review="${esc(c.board.review)}" data-s0="${esc(c.board.summary[0])}" data-snone="${esc(c.board.summary.none)}" data-ssome="${esc(c.board.summary.some)}">
              <h3>${t(c.board.h)}</h3>
              <div class="tabs" role="group" aria-label="${esc(c.board.tabs)}" hidden>${c.how.steps.map((s, i) => `<button type="button" data-go="${i}" aria-pressed="${i === 0}">${t(s.h)}</button>`).join('')}</div>
              <div class="shock" hidden>
                <label for="shock">${t(c.board.slider)}</label>
                <div><span aria-hidden="true">${t(c.board.none)}</span><input id="shock" type="range" min="0" max="100" step="5" value="0"><span aria-hidden="true">${t(c.board.severe)}</span></div>
              </div>
              <div class="board-key" aria-hidden="true"><span><i class="k-value"></i>${t(c.board.value)}</span><span><i class="k-gap"></i>${t(c.board.gap)}</span><span><i class="k-loan"></i>${t(c.board.loan)}</span></div>
              <ol class="loans">${rows}
              </ol>
              <p class="summary" role="status">${t(c.board.summary[0])}</p>
              <p class="board-note">${t(c.board.note)}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="trust" aria-labelledby="trust-h">
      <div class="wrap">
        <h2 id="trust-h">${t(c.trust.h)}</h2>
        <p class="trust-lead">${t(c.trust.p)}</p>
        <div class="split-demo">
          <div class="demo-top"><h3>${t(c.trust.demo.h)}</h3><button type="button" class="switch" role="switch" aria-checked="true" hidden><span>${t(c.trust.demo.sw)}</span><i aria-hidden="true"></i><b aria-hidden="true" data-on="${esc(c.trust.demo.on)}" data-off="${esc(c.trust.demo.off)}">${t(c.trust.demo.on)}</b></button></div>
          <div class="demo-calc"><h4>${t(c.trust.demo.left)}</h4><dl>${c.trust.demo.rows.map(([a, b], i) => `<div${i === 2 ? ' class="hot"' : ''}><dt>${t(a)}</dt><dd>${t(b)}</dd></div>`).join('')}</dl></div>
          <div class="demo-words"><h4>${t(c.trust.demo.right)}</h4><div aria-live="polite"><p class="words">${t(c.trust.demo.words)}</p><p class="words-off">${t(c.trust.demo.offText)}</p></div></div>
        </div>
        <p class="demo-note">${t(c.trust.demo.note)}</p>
      </div>
    </section>

    <section class="cap" id="capabilities" aria-labelledby="cap-h">
      <div class="wrap">
        <h2 id="cap-h">${t(c.cap.h)}</h2>
        <ul class="features">
          ${feature('screening', section)}
          ${feature('map', mini)}
          ${feature('mizan', balance)}
          ${feature('plan', plan)}
          ${feature('brief', brief)}
          ${feature('audit', '')}
          ${feature('roles', '')}
          ${feature('bilingual', '')}
        </ul>
      </div>
    </section>

    <section class="security" id="security" aria-labelledby="sec-h">
      <div class="wrap">
        <div class="sec-head"><h2 id="sec-h">${t(c.security.h)}</h2><p>${t(c.security.p)}</p></div>
        <div class="deploy">
          <div>${cloudFig}<h3>${t(c.security.cloud.h)}</h3><p>${t(c.security.cloud.p)}</p></div>
          <div>${premFig}<h3>${t(c.security.prem.h)}</h3><p>${t(c.security.prem.p)}</p></div>
        </div>
        <div class="both"><h3>${t(c.security.listH)}</h3><ul>${c.security.list.map((x) => `<li><strong>${t(x.h)}</strong><span>${t(x.p)}</span></li>`).join('')}</ul></div>
      </div>
    </section>

    <section class="who" id="who" aria-labelledby="who-h">
      <div class="wrap split">
        <h2 id="who-h">${t(c.who.h)}</h2>
        <dl>${c.who.rows.map((x) => `<div><dt>${t(x.h)}</dt><dd>${t(x.p)}</dd></div>`).join('')}</dl>
      </div>
    </section>

    <section class="faq" id="faq" aria-labelledby="faq-h">
      <div class="wrap split">
        <h2 id="faq-h">${t(c.faq.h)}</h2>
        <div>${c.faq.items.map(([q, a]) => `<details name="faq"><summary>${t(q)}</summary><p>${t(a)}</p></details>`).join('')}</div>
      </div>
    </section>

    <section class="contact" id="contact" aria-labelledby="contact-h">
      <div class="wrap">
        <h2 id="contact-h">${t(c.contact.h)}</h2>
        <p>${t(c.contact.p)}</p>
        <p class="actions"><a class="btn btn-light" href="${mail}">${t(c.cta)}</a><a class="link" href="${mail}" dir="ltr">${CONTACT_EMAIL}</a></p>
        <p class="contact-note">${t(c.contact.note)}</p>
      </div>
    </section>
  </main>

  <footer class="foot">
    <div class="wrap foot-in">
      <div><p class="foot-name" lang="en" dir="ltr">${mark}CCR — Collateral Climate Radar</p><p>${t(c.tagline)}</p></div>
      <div class="foot-end"><p>${t(c.footer.powered)}</p><p>${t(c.footer.map)}</p></div>
    </div>
  </footer>
</body>
</html>
`;
}

for (const c of [en, ar]) {
  writeFileSync(new URL(`../${c.file}`, import.meta.url), page(c));
  console.log('built', c.file);
}
