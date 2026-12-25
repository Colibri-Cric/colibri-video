/* Deterministic video engine: init(doc) builds every scene, render(t) draws the exact frame at t seconds.
   The same page is used for the preview in the app and for the final render in the worker.
   doc = {lang, brand:{name,color,logo}, end, caps:[[s,e,text]], scenes:[{kind,s,e,headline,accent,sub,note,value,unit,countries,items:[{label,detail,value,unit,icon,lat,lon,t}],images:[{url,credit,fx,fy}]}]} */
(() => {
const $ = id => document.getElementById(id), stage = $('stage'), R = $('r'), cap = $('cap'), cr = $('cr'), brandEl = $('brand');
let doc, scenes = [], WORLD, ICON, raf = 0;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = x => 1 - Math.pow(1 - cl(x), 3), io = x => { x = cl(x); return x * x * (3 - 2 * x) };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const nb = s => esc(s).replace(/ ([?!:;%»])/g, '&nbsp;$1').replace(/« /g, '«&nbsp;');
const hl = (h, a) => { const i = a ? h.toLowerCase().indexOf(a.toLowerCase()) : -1; return i < 0 ? nb(h) : nb(h.slice(0, i)) + '<span class="acc">' + nb(h.slice(i, i + a.length)) + '</span>' + nb(h.slice(i + a.length)) };
const E = (p, cls, css, html = '') => { const d = document.createElement('div'); d.className = cls; d.style.cssText = css; d.innerHTML = html; p.appendChild(d); return d };
const TOP = 'linear-gradient(180deg,rgb(from var(--ink) r g b/.72) 0%,rgb(from var(--ink) r g b/.3) 50%,rgb(from var(--ink) r g b/.8) 80%,rgb(from var(--ink) r g b/.86) 100%)';
const FLAT = 'rgb(from var(--ink) r g b/.6)', HEAVY = 'rgb(from var(--ink) r g b/.7)';
const LOCALE = () => doc.lang === 'fr' ? 'fr-FR' : 'en-GB';
const num = v => { const d = Number.isInteger(v) ? 0 : 1; return new Intl.NumberFormat(LOCALE(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(v) };
const withUnit = (v, u) => num(v) + (!u ? '' : u === '%' ? (doc.lang === 'fr' ? '\u00a0%' : '%') : '\u00a0' + u);

/* shrink text until it fits its box, so any wording stays inside the safe area */
function fit(el, max, w, h) { let s = max; el.style.fontSize = s + 'px'; while (s > 34 && (el.scrollWidth > w + 1 || el.scrollHeight > h)) { s -= 4; el.style.fontSize = s + 'px' } return el }
const up = (o, d, t0, dy = 50) => { o.an.push(t => { const k = ease((t - t0) / .5); d.style.opacity = k; d.style.transform = `translateY(${(1 - k) * dy}px)` }); return d };

/* photos: one after another inside the scene, each with a slow move */
function photos(el, o, shade) {
  const L = o.images; if (!L.length) { E(el, 'sh', 'background:linear-gradient(160deg,color-mix(in oklch,var(--ink),var(--brand) 38%),var(--ink) 62%)'); return }
  const n = Math.max(1, Math.min(L.length, Math.floor((o.e - o.s) / 2.2))), d = (o.e - o.s) / n;
  L.slice(0, n).forEach((p, i) => {
    const im = document.createElement('img'); im.className = 'ph'; im.src = p.url; im.style.objectPosition = `${(p.fx ?? .5) * 100}% ${(p.fy ?? .5) * 100}%`; el.appendChild(im);
    const s = o.s + i * d, flip = (o.i + i) % 3;
    o.an.push(t => { const on = t >= s - .001 && (i === n - 1 || t < s + d); im.style.display = on ? 'block' : 'none'; if (!on) return; if (p.credit) o.cr = p.credit; else o.cr = '';
      const k = (t - s) / d, z = flip === 0 ? 1 + .1 * k : flip === 1 ? 1.1 - .09 * k : 1.06; im.style.transform = `translateX(${flip === 2 ? 60 * (k - .5) : 0}px) scale(${z})` })
  });
  E(el, 'sh', 'background:' + shade)
}
const person = '<circle cx="20" cy="11" r="10"/><path d="M2 56V36a14 14 0 0 1 14-14h8a14 14 0 0 1 14 14v20z"/>';
function people(p, o, hit, n, t0, W) {
  const cols = n > 20 ? 20 : n > 6 ? Math.ceil(n / 2) : n, cw = W / cols, ch = cw * 1.5; let s = '';
  for (let i = 0; i < n; i++) s += `<g transform="translate(${i % cols * cw} ${Math.floor(i / cols) * ch}) scale(${cw / 48})">${person}</g>`;
  const v = E(p, '', 'flex:none', `<svg width="${W}" height="${Math.ceil(n / cols) * ch}">${s}</svg>`), g = [...v.querySelectorAll('g')];
  o.an.push(t => g.forEach((q, i) => { const k = (t - t0 - i * (hit > 20 ? .022 : .12)) / .3; q.style.fill = i < hit && k > 0 ? 'var(--acc)' : '#fff' })); return v
}
const icon = (n, size, color) => ICON[n] ? `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none">${ICON[n]}</svg>` : '';
const head = (b, o, max = 130, h = 380, t0 = .1) => o.headline ? up(o, fit(E(b, 'big', 'width:900px;flex:none', hl(o.headline, o.accent)), max, 900, h), o.s + t0) : null;
const sub = (b, o, t0 = .5) => o.sub ? up(o, fit(E(b, 'sub', 'width:900px;flex:none', nb(o.sub)), 54, 900, 330), o.s + t0) : null;
const note = (b, o, t0 = .8) => o.note ? up(o, fit(E(b, 'src', 'width:900px;flex:none', nb(o.note)), 30, 900, 120), o.s + t0) : null;

const K = {
  /* opening question, optionally with a share shown on 100 people */
  hook(el, o) {
    photos(el, o, FLAT); const b = E(el, 'box', ''); fit(E(b, 'big', 'width:900px;flex:none', hl(o.headline, o.accent)), 124, 900, o.value ? 250 : 520);
    if (o.value > 0 && o.unit === '%') { people(b, o, Math.round(o.value), 100, o.s + 1, 900); up(o, E(b, 'big acc', 'font-size:170px', withUnit(o.value, '%')), o.s + 1.3) }
    sub(b, o, o.value ? 1.7 : .7); note(b, o, 1.9)
  },
  title(el, o) { photos(el, o, TOP); const b = E(el, 'box', ''); head(b, o, 150, 520); sub(b, o); note(b, o) },
  /* a few words alone on screen, replaced one after the other */
  beats(el, o) {
    E(el, 'sh', 'background:var(--ink)'); const L = o.items.length ? o.items : [{ label: o.headline, t: o.s }];
    const D = L.map((x, i) => { const b = E(el, 'box mid', ''); fit(E(b, 'big' + (i === L.length - 1 ? ' acc' : ''), 'width:900px', nb(x.label)), 190, 900, 900); return b });
    o.an.push(t => { let k = 0; L.forEach((x, i) => { if (i && t >= x.t) k = i }); D.forEach((d, i) => { d.style.display = i === k ? 'flex' : 'none'; const q = d.firstChild; q.style.transformOrigin = '0 50%'; q.style.transform = `scale(${1 + .03 * (t - (k ? L[k].t : o.s))})` }) })
  },
  number(el, o) {
    photos(el, o, FLAT); const b = E(el, 'box mid', ''), t0 = o.items[0]?.t ?? o.s;
    if (o.headline) head(b, o, 76, 170);
    const n = E(b, 'big acc', 'white-space:nowrap;width:900px;flex:none', withUnit(o.value, o.unit)); fit(n, 400, 900, 460);
    o.an.push(t => { const k = ease((t - t0) / 1.1); n.textContent = withUnit(Number.isInteger(o.value) ? Math.round(o.value * k) : +(o.value * k).toFixed(1), o.unit); n.style.opacity = cl((t - t0) / .2) });
    sub(b, o, t0 - o.s + .6); note(b, o, t0 - o.s + .9)
  },
  /* "4 out of 10": value people coloured among items[0].value (10 by default) */
  people(el, o) {
    photos(el, o, FLAT); const b = E(el, 'box mid', ''), n = cl(Math.round(o.items[0]?.value || 10), 2, 20); people(b, o, cl(Math.round(o.value), 0, n), n, o.s + .35, 880);
    head(b, o, 120, 300, .7); sub(b, o, 1); note(b, o, 1.2)
  },
  point(el, o) {
    photos(el, o, TOP); const b = E(el, 'box', ''), r = E(b, '', 'display:flex;align-items:center;gap:36px;width:900px;flex:none');
    if (o.value > 0) up(o, E(r, 'big acc', 'font-size:250px;line-height:.8;flex:none', String(o.value)), o.s + .1);
    const w = o.value > 0 ? 900 - (o.value > 9 ? 330 : 190) : 900, h = E(r, 'big', `width:${w}px`, hl(o.headline, o.accent)); fit(h, 108, w, 230); up(o, h, o.s + .3); sub(b, o, .8);
    o.items.filter(x => x.label).slice(0, 3).forEach(x => up(o, E(b, 'card', 'width:900px;font-size:46px;font-weight:740;line-height:1.12;flex:none', icon(x.icon, 76, 'var(--acc)') + `<span>${nb(x.label)}</span>`), x.t, 30)); note(b, o, 1)
  },
  quotes(el, o) {
    photos(el, o, TOP); const b = E(el, 'box', ''); head(b, o, 100, 230);
    o.items.slice(0, 3).forEach((x, i) => { const d = E(b, '', `align-self:${i % 2 ? 'flex-end' : 'flex-start'};max-width:800px;flex:none;background:${i % 2 ? 'var(--brand)' : '#fff'};color:${i % 2 ? 'var(--on)' : 'var(--ink)'};font-weight:800;line-height:1.12;padding:32px 38px;border-radius:26px`, nb(x.label) + (x.detail ? `<div style="font-size:.6em;font-weight:600;margin-top:10px">${nb(x.detail)}</div>` : '')); fit(d, 56, 800, 230); up(o, d, x.t, 30) }); note(b, o, 1)
  },
  bars(el, o) {
    photos(el, o, HEAVY); const b = E(el, 'box', ''); head(b, o, 88, 230); const L = o.items.slice(0, 5), m = Math.max(...L.map(x => Math.abs(x.value)), 1e-9), big = L.length < 4;
    const top = L.reduce((a, x, i) => x.value > L[a].value ? i : a, 0);
    L.forEach((x, i) => { const c = i === top ? 'var(--acc)' : '#fff', q = E(b, '', 'width:900px;flex:none', `<div style="display:flex;align-items:baseline;gap:24px;color:${c}"><span class="big" style="font-size:${big ? 112 : 70}px;white-space:nowrap">${esc(withUnit(x.value, x.unit))}</span><span style="font-size:${big ? 46 : 38}px;font-weight:720;line-height:1.05">${nb(x.label)}</span></div><div style="height:${big ? 52 : 34}px;background:${c};margin-top:10px"></div>`), bar = q.lastChild;
      o.an.push(t => { const k = ease((t - x.t) / .9); q.style.opacity = cl((t - x.t) / .2); bar.style.width = Math.max(4, Math.abs(x.value) / m * 900 * k) + 'px' }) }); note(b, o, 1)
  },
  /* a line that draws itself: items = points in order (label = year or month) */
  trend(el, o) {
    photos(el, o, HEAVY); const b = E(el, 'box', ''); head(b, o, 88, 230); const L = o.items.slice(0, 12); if (L.length < 2) { note(b, o); return }
    const lo = Math.min(0, ...L.map(x => x.value)), hi = Math.max(...L.map(x => x.value)), X = i => 40 + i * 820 / (L.length - 1), Y = v => 470 - (v - lo) / (hi - lo || 1) * 370;
    const last = L.length - 1, v = E(b, '', 'flex:none', `<svg width="900" height="560" style="overflow:visible"><line x1="0" x2="900" y1="${Y(lo)}" y2="${Y(lo)}" stroke="#fff" stroke-opacity=".5" stroke-width="3"/><path d="${L.map((x, i) => (i ? 'L' : 'M') + X(i) + ' ' + Y(x.value)).join('')}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" fill="none" stroke="var(--acc)" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/>${L.map((x, i) => `<g class="p"><circle cx="${X(i)}" cy="${Y(x.value)}" r="13" fill="#fff"/>${i === 0 || i === last || x.value === hi ? `<text x="${X(i)}" y="${Y(x.value) - 30}" text-anchor="${i === 0 ? 'start' : i === last ? 'end' : 'middle'}" fill="#fff" font-size="54" font-weight="850">${esc(withUnit(x.value, x.unit))}</text>` : ''}${L.length < 7 || i % 2 === 0 || i === last ? `<text x="${X(i)}" y="535" text-anchor="middle" fill="#fff" font-size="32" font-weight="650">${esc(x.label)}</text>` : ''}</g>`).join('')}</svg>`);
    const path = v.querySelector('path'), g = [...v.querySelectorAll('.p')], t0 = o.s + .5, T = Math.max(1.4, Math.min(5, (o.e - o.s) * .55));
    o.an.push(t => { const k = io((t - t0) / T); path.style.strokeDashoffset = 1 - k; g.forEach((q, i) => q.style.opacity = cl((k * last - i + .15) * 6)) }); sub(b, o, .9); note(b, o, 1)
  },
  /* numbered or dated steps with a large illustration of the current one */
  steps(el, o) {
    E(el, 'sh', 'background:var(--brand)'); const b = E(el, 'box', 'gap:22px;color:#fff'), L = o.items.slice(0, 4), hasIcon = L.some(x => ICON[x.icon]);
    if (o.headline) { const h = fit(E(b, 'big', 'width:900px;flex:none;color:var(--on)', nb(o.headline)), hasIcon ? 80 : 110, 900, 180); up(o, h, o.s + .1) }
    if (hasIcon) { const w = E(b, '', 'position:relative;height:250px;flex:none'); const D = L.map(x => E(w, '', 'position:absolute;left:0;top:0;width:250px;height:250px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center', icon(x.icon, 150, 'var(--ink)')));
      o.an.push(t => { let k = 0; L.forEach((x, i) => { if (t >= x.t) k = i }); D.forEach((d, i) => { const on = t >= L[i].t, a = ease((t - L[i].t) / .5); d.style.opacity = on || i === 0 ? 1 : 0; d.style.transform = `translateX(${i * 212 * (on ? a : 0)}px) scale(${i === k ? 1 : .82})`; d.style.zIndex = i === k ? 5 : i }) }) }
    const hh = Math.min(175, (hasIcon ? 540 : 800) / L.length - 20);
    L.forEach((x, i) => { const tag = x.unit || String(i + 1), d = E(b, 'card', `width:900px;height:${hh}px;flex:none`, `<span class="big acc" style="font-size:${tag.length > 2 ? 64 : 110}px;min-width:76px;white-space:nowrap">${esc(tag)}</span><span class="tx" style="flex:1;min-width:0"><span class="big" style="font-size:1em;display:block">${nb(x.label)}</span>${x.detail ? `<span style="font-size:.62em;font-weight:600;display:block;margin-top:6px;line-height:1.1">${nb(x.detail)}</span>` : ''}</span>`);
      fit(d.querySelector('.tx'), 64, 760, hh - 24); up(o, d, x.t, 40) }); note(b, o, 1)
  },
  contacts(el, o) {
    photos(el, o, HEAVY); const b = E(el, 'box', 'gap:26px'); head(b, o, 116, 230); const L = o.items.slice(0, 3);
    L.forEach((x, i) => { const last = i === L.length - 1 && i > 0, long = x.label.length > 6, d = E(b, '', `width:900px;height:225px;flex:none;background:${last ? 'var(--brand)' : '#fff'};color:${last ? 'var(--on)' : 'var(--ink)'};display:flex;${long ? 'flex-direction:column;justify-content:center;gap:10px' : 'align-items:center;gap:40px'};padding:0 40px`, `<span class="big" style="font-size:${long ? 92 : 170}px;white-space:nowrap">${esc(x.label)}</span><span style="font-size:46px;font-weight:760;line-height:1.08">${nb(x.detail)}</span>`); fit(d.lastChild, 46, 780, long ? 60 : 180); up(o, d, x.t, 40) }); note(b, o, 1)
  },
  map(el, o) {
    E(el, 'sh', 'background:var(--ink)'); const want = new Set(o.countries.map(c => c.toLowerCase())), hot = WORLD.filter(f => want.has(f.properties.name.toLowerCase()) || want.has(String(f.id)));
    const pts = o.items.filter(x => (x.lat || x.lon) && Math.abs(x.lat) <= 85), p = GEO.geoMercator().scale(900).translate([0, 0]).center(hot.length ? GEO.geoCentroid({ type: 'FeatureCollection', features: hot }) : pts[0] ? [pts[0].lon, pts[0].lat] : [12, 6]), g = GEO.geoPath(p);
    let bb = [[1e9, 1e9], [-1e9, -1e9]]; const grow = ([x, y]) => { bb = [[Math.min(bb[0][0], x), Math.min(bb[0][1], y)], [Math.max(bb[1][0], x), Math.max(bb[1][1], y)]] };
    hot.forEach(f => { /* biggest part only: overseas islands must not shrink the map */ const parts = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates.map(c => ({ type: 'Polygon', coordinates: c })) : [f.geometry]; parts.sort((a, c) => g.area(c) - g.area(a)); g.bounds(parts[0]).forEach(grow) }); pts.forEach(x => grow(p([x.lon, x.lat])));
    if (bb[0][0] > bb[1][0]) bb = [[-600, -600], [600, 600]];
    const y0 = o.headline ? 480 : 300, k1 = Math.min(840 / Math.max(60, bb[1][0] - bb[0][0]), (1270 - y0) / Math.max(60, bb[1][1] - bb[0][1]), 9), k0 = Math.min(.75, k1 * .3), mx = (bb[0][0] + bb[1][0]) / 2, my = (bb[0][1] + bb[1][1]) / 2, cy = (y0 + 1270) / 2;
    const view = 1000 / k0, near = WORLD.filter(f => { const q = g.bounds(f); return q[1][0] > mx - view && q[0][0] < mx + view && q[1][1] > my - view && q[0][1] < my + view && q[1][0] - q[0][0] < 9000 });
    const v = E(el, '', 'position:absolute;left:0;top:0', `<svg width="1080" height="1920"><g>${near.map(f => `<path d="${g(f)}" fill="${hot.includes(f) ? 'var(--acc)' : 'color-mix(in oklch,var(--ink),#fff 17%)'}" stroke="var(--ink)" stroke-width="2" vector-effect="non-scaling-stroke"/>`).join('')}</g></svg>`), G = v.querySelector('g');
    const T = Math.min(3, (o.e - o.s) * .45), X = q => [(q[0] - mx) * k1 + 540, (q[1] - my) * k1 + cy];
    o.an.push(t => { const k = k0 * Math.pow(k1 / k0, io((t - o.s - .15) / T)); G.setAttribute('transform', `translate(${540 - mx * k} ${cy - my * k}) scale(${k})`) });
    E(el, 'sh', 'height:640px;bottom:auto;background:linear-gradient(180deg,var(--ink) 30%,transparent)');
    const b = E(el, 'box', 'height:220px;gap:14px'); head(b, o, 92, 170); note(b, o, .5);
    const cards = o.images.length >= pts.length && pts.length && pts.length <= 3, used = [];
    const hit = (a, c) => a[0] < c[0] + c[2] && c[0] < a[0] + a[2] && a[1] < c[1] + c[3] && c[1] < a[1] + a[3], dots = pts.map(x => X(p([x.lon, x.lat])));
    /* photo cards: the best arrangement of all, near their dot but off the country and off every dot */
    const land = hot.length ? [...G.children].filter((_, i) => hot.includes(near[i])) : [], over = r => { let n = 0; for (let a = 0; a < 4; a++) for (let c = 0; c < 4; c++) { const q = { x: (r[0] + r[2] * (a + .5) / 4 - 540) / k1 + mx, y: (r[1] + r[3] * (c + .5) / 4 - cy) / k1 + my }; if (land.some(l => l.isPointInFill(q))) n++ } return n };
    let plan = null; if (cards) { const sl = [90, 390, 700].flatMap(a => [480, 590, 700, 810, 930, 1050].map(c => { const r = [a, c, 290, 238]; return { r, w: over(r) * 45 + dots.filter(d => hit(r, [d[0] - 22, d[1] - 22, 44, 44])).length * 2e3 } })), cost = (q, i) => q.w + Math.hypot(q.r[0] + 145 - dots[i][0], q.r[1] + 119 - dots[i][1]); let bs = 1e9;
      const go = (i, acc, c) => { if (c >= bs) return; if (i === dots.length) { acc.forEach((r, a) => acc.forEach((u, b) => { if (a !== b) for (let n = 1; n < 12; n++) { const x = dots[a][0] + (r[0] + 145 - dots[a][0]) * n / 12, y = dots[a][1] + (r[1] + 119 - dots[a][1]) * n / 12; if (hit([x, y, 1, 1], u)) { c += 400; break } } })); if (c < bs) { bs = c; plan = acc } return } for (const q of sl) if (!acc.some(u => hit([u[0] - 14, u[1] - 14, 318, 266], q.r))) go(i + 1, [...acc, q.r], c + cost(q, i)) }; go(0, [], 0) }
    pts.slice(0, 6).forEach((x, i) => {
      const [px, py] = dots[i], ti = Math.max(x.t, o.s + T * .8), W = cards ? 290 : Math.min(420, 44 + x.label.length * 23), H = cards ? 238 : 66; let best, bs = 1e9;
      const C = plan ? [plan[i]] : [[px + 26, py - 33], [px - 26 - W, py - 33], [px - W / 2, py - 98], [px - W / 2, py + 32]];
      for (const [a, c] of C) { const r = [cl(a, 90, 990 - W), cl(c, 480, 1290 - H), W, H]; let s = Math.hypot(r[0] + W / 2 - px, r[1] + H / 2 - py); if (used.some(u => hit(r, u))) s += 5e3; dots.forEach(d => { if (hit(r, [d[0] - 18, d[1] - 18, 36, 36])) s += 2e3 }); if (s < bs) { bs = s; best = r } } used.push(best);
      const L = E(el, '', 'position:absolute;left:0;top:0', `<svg width="1080" height="1920">${cards ? `<line x1="${px}" y1="${py}" x2="${best[0] + W / 2}" y2="${best[1] + H / 2}" stroke="#fff" stroke-width="4"/>` : ''}<circle cx="${px}" cy="${py}" r="15" fill="#fff" stroke="var(--ink)" stroke-width="6"/></svg>`);
      const d = E(el, '', `position:absolute;left:${best[0]}px;top:${best[1]}px;width:${W}px;background:#fff;color:var(--ink);font-weight:800;${cards ? 'border:6px solid #fff' : 'border-radius:8px'}`, (cards ? `<img src="${esc(o.images[i].url)}" style="width:278px;height:170px;object-fit:cover;display:block">` : '') + `<div style="font-size:38px;line-height:1.1;padding:10px 12px;white-space:nowrap;overflow:hidden;text-align:${cards ? 'left' : 'center'}">${nb(x.label)}</div>`);
      o.an.push(t => { const k = ease((t - ti) / .4); L.style.opacity = k; d.style.opacity = k; d.style.transform = `scale(${.85 + .15 * k})` })
    });
    if (!pts.length) hot.slice(0, 8).forEach(f => { const q = X(g.centroid(f)), nm = o.items.find(x => x.label)?.label && hot.length === 1 ? o.items[0].label : (doc.names?.[f.properties.name] ?? f.properties.name), d = E(el, 'big', `position:absolute;left:${q[0] - 300}px;top:${q[1] - 32}px;width:600px;text-align:center;font-size:${hot.length > 3 ? 36 : 60}px;color:var(--ink)`, nb(nm)); o.an.push(t => d.style.opacity = cl((t - o.s - T * .85) / .4)) });
    if (cards) o.cr = [...new Set(o.images.slice(0, pts.length).map(x => x.credit).filter(Boolean))].join(' · ')
  },
  cta(el, o) {
    photos(el, o, HEAVY); const b = E(el, 'box mid', 'gap:56px'), I = { follow: '<path d="M12 5v14M5 12h14"/>', like: '<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/>', share: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>' }, N = doc.lang === 'fr' ? ['Suivre', 'Aimer', 'Partager'] : ['Follow', 'Like', 'Share'], t0 = o.items[0]?.t ?? o.s + .3;
    Object.values(I).forEach((p, i) => up(o, E(b, '', 'display:flex;align-items:center;gap:44px;flex:none', `<svg width="200" height="200" viewBox="-4 -4 32 32" style="background:var(--brand);border-radius:50%" fill="none" stroke="var(--on)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${p}</svg><span class="big" style="font-size:130px">${N[i]}</span>`), t0 - .1 + i * .5))
  },
  credits(el, o) {
    E(el, 'sh', 'background:var(--ink)'); const b = E(el, 'box', ''), h = x => `<div class="big acc" style="font-size:2.1em;margin:.55em 0 .3em">${x}</div>`;
    fit(E(b, '', 'width:900px;font-weight:560;line-height:1.36', h('Sources') + o.items.map(x => nb(x.label)).join('<br>') + (o.sub ? h('Photos') + nb(o.sub) : '') + (o.note ? `<div style="margin-top:1.4em;opacity:.85">${nb(o.note)}</div>` : '')), 36, 900, 1180)
  }
};

const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2] };
async function init(d, at = 0) {
  doc = d; const st = document.documentElement.style, c = /^#[0-9a-f]{6}$/i.test(d.brand?.color || '') ? d.brand.color : '#1f6feb';
  st.setProperty('--brand', c); st.setProperty('--ink', `oklch(from ${c} .2 min(c,.035) h)`); const L = lum(c); st.setProperty('--on', 1.05 / (L + .05) >= 4.5 || 1.05 / (L + .05) > (L + .05) / .06 ? '#fff' : `oklch(from ${c} .2 min(c,.035) h)`);
  if (!ICON) { const [w, i] = await Promise.all([fetch('countries.json').then(r => r.json()), fetch('icons.json').then(r => r.json())]); WORLD = GEO.feature(w, w.objects.countries).features; ICON = i }
  await Promise.all([560, 700, 850].map(w => document.fonts.load(w + ' 40px A')));
  R.innerHTML = ''; scenes = [];
  d.scenes.forEach((s, i) => { const el = E(R, 'sc', ''), o = { headline: '', accent: '', sub: '', note: '', value: 0, unit: '', cr: '', ...s, i, el, an: [], countries: s.countries || [], items: (s.items || []).map(x => ({ label: '', detail: '', value: 0, unit: '', icon: '', lat: 0, lon: 0, ...x, t: x.t ?? s.s })), images: s.images || [] }; (K[s.kind] || K.title)(el, o); scenes.push(o) });
  brandEl.className = d.brand?.logo ? 'plate' : ''; brandEl.innerHTML = d.brand?.logo ? `<img src="${esc(d.brand.logo)}">` : esc(d.brand?.name || '');
  render(at);
  const bad = []; await Promise.all([...document.images].map(i => i.decode().catch(async () => { await new Promise(r => setTimeout(r, 600)); i.src = i.src; return i.decode() }).catch(() => { i.style.visibility = 'hidden'; bad.push(i.src) })));
  render(0); return { end: d.end, scenes: scenes.length, bad }
}
function render(t) {
  let cur; for (const o of scenes) { const on = t >= o.s && t < o.e; o.el.style.display = on ? 'block' : 'none'; if (on) { cur = o; o.an.forEach(f => f(t)) } }
  const c = doc.caps.find(k => t >= k[0] && t < k[1]); cap.style.display = c ? 'block' : 'none'; if (c) cap.firstChild.textContent = c[2];
  cr.style.display = cur?.cr ? 'block' : 'none'; cr.firstChild.textContent = cur?.cr || ''; brandEl.style.visibility = cur?.kind === 'credits' && !doc.brand?.logo ? 'hidden' : 'visible'
}
Object.assign(window, { init, render });

/* preview inside the app */
if (parent !== window) {
  const size = () => { stage.style.transform = `scale(${innerWidth / 1080})` }; addEventListener('resize', size); size(); let ready;
  const play = (a, z, audio) => { cancelAnimationFrame(raf); const t0 = performance.now(); (function f(n) { const t = a + (n - t0) / 1000; if (t >= z) { render(Math.max(a, z - .15)); parent.postMessage({ engine: 'ended' }, location.origin); return } render(t); raf = requestAnimationFrame(f) })(t0) };
  addEventListener('message', async e => { if (e.origin !== location.origin || !e.data?.engine) return; const m = e.data;
    if (m.engine === 'doc') { cancelAnimationFrame(raf); ready = init(m.doc, m.t ?? 0); await ready; render(m.t ?? 0); parent.postMessage({ engine: 'ready' }, location.origin) }
    if (m.engine === 'seek') { await ready; cancelAnimationFrame(raf); render(m.t) }
    if (m.engine === 'play') { await ready; play(m.from, m.to) } });
  parent.postMessage({ engine: 'loaded' }, location.origin)
}
})();
