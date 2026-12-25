// Regenerates src/map.json from Natural Earth 1:10m data (public domain).
// Only needed if the map itself changes:
//   npm i --no-save world-atlas topojson-client && node src/geo.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(process.env.GEO_DEPS || import.meta.url);
const topo = require('topojson-client');
const world = structuredClone(require('world-atlas/countries-10m.json'));

const K = 160, LON0 = 46, LAT0 = 30;                       // units per degree, map origin
const merc = (d) => (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (d * Math.PI) / 360));
const project = ([lon, lat]) => [(lon - LON0) * K, (merc(LAT0) - merc(lat)) * K];

// Decode, project and thin every arc once, so shared borders stay shared.
const { scale: s, translate: t } = world.transform;
world.arcs = world.arcs.map((arc) => {
  let x = 0, y = 0;
  const pts = arc.map(([dx, dy]) => project([(x += dx) * s[0] + t[0], Math.max(-80, Math.min(80, (y += dy) * s[1] + t[1]))]));
  let last = pts[0];
  return pts.filter((p, i) => {
    if (i === 0 || i === pts.length - 1) return true;
    const near = p[0] > 0 && p[0] < 2600 && p[1] > 0 && p[1] < 1800;
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < (near ? 2.2 : 40)) return false;
    last = p; return true;
  });
});
delete world.transform;

const all = world.objects.countries.geometries;
const pick = (n) => all.find((g) => g.properties.name === n);
const uae = pick('United Arab Emirates');
const near = ['Oman', 'Saudi Arabia', 'Qatar', 'Bahrain', 'Iran', 'Kuwait'].map(pick);

const ring = (r) => 'M' + r.map((p) => p.map((v) => +v.toFixed(1)).join(' ')).join('L');
const inView = (poly) => poly[0].some(([x, y]) => x > -100 && x < 2700 && y > -100 && y < 1900);
const [ax, ay] = project([55.03, 25.88]);                  // small mid-Gulf islet left off the drawing
const isIslet = (poly) => poly[0].length < 20 && Math.hypot(poly[0][0][0] - ax, poly[0][0][1] - ay) < 14;
const polys = (g) => { const c = topo.feature(world, g).geometry; return c.type === 'Polygon' ? [c.coordinates] : c.coordinates; };
const path = (ps) => ps.map((p) => p.map((r) => ring(r) + 'Z').join('')).join('');

const landUae = polys(uae);
const others = near.flatMap(polys).filter(inView).filter((p) => !isIslet(p));
const only = { type: 'GeometryCollection', geometries: [uae, ...near] };
const line = (filter) => topo.mesh(world, only, filter).coordinates;
const lines = (cs) => cs.filter((c) => c.length > 1).map(ring).join('');
const coastUaeC = line((a, b) => a === b && a === uae);
const border = lines(line((a, b) => a !== b && (a === uae || b === uae)));

// Illustrative points: jittered around towns with a fixed seed, kept only if on UAE land.
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const inside = ([x, y]) => landUae.some((poly) => {
  let c = false; const r = poly[0];
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
});
const seg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1];
  const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy); };
const toCoast = (p) => Math.min(...coastUaeC.flatMap((c) => c.slice(1).map((q, i) => seg(p, c[i], q))));
// The emirate of each point below, in order, looked up once in the platform's own emirate boundaries.
const EMIRATES = 'AD AD AD AD AD AD AD AD DU DU DU DU DU DU DU DU SH DU UQ SH SH UQ RK RK RK RK FU FU SH FU AD AD AD AD AD AD AD AD AD AD AD AD SH RK SH'.split(' ');
const towns = [[54.42, 24.42, 6], [54.75, 24.35, 3], [55.2, 25.08, 7], [55.35, 25.2, 5], [55.5, 25.38, 5], [55.95, 25.75, 4], [56.33, 25.15, 4],
  [55.72, 24.2, 5], [53.7, 23.7, 3], [52.7, 24.12, 2], [53.75, 23.12, 2], [55.85, 25.28, 3]];
const points = [];
for (const [lon, lat, n] of towns) for (let k = 0, tries = 0; k < n && tries < 400; tries++) {
  const p = project([lon + (rnd() - 0.5) * 0.44, lat + (rnd() - 0.5) * 0.4]);
  if (!inside(p) || points.some((q) => Math.hypot(q.x - p[0], q.y - p[1]) < 19)) continue;
  const d = toCoast(p); if (d < 4) continue;
  points.push({ x: +p[0].toFixed(1), y: +p[1].toFixed(1), emirate: EMIRATES[points.length] }); k++;
}
const at = (lon, lat) => project([lon, lat]).map((v) => +v.toFixed(1));
const out = {
  K, landUae: path(landUae), landOther: path(others), border, coastUae: lines(coastUaeC),
  points, radar: at(54.75, 24.95),
  lons: Array.from({ length: 13 }, (_, i) => [48 + i, at(48 + i, 25)[0]]),
  lats: Array.from({ length: 8 }, (_, i) => [21 + i, at(50, 21 + i)[1]]),
  places: { abudhabi: at(54.37, 24.45), dubai: at(55.27, 25.2), rak: at(55.95, 25.79), fujairah: at(56.34, 25.12), alain: at(55.75, 24.2),
    gulf: at(53.1, 25.3), oman: at(57.35, 24.75), uae: at(54.68, 23.5) },
};
writeFileSync(new URL('./map.json', import.meta.url), JSON.stringify(out));
console.log(JSON.stringify(out).length, 'bytes', points.length, 'points', out.radar, out.places);
