/* Themes, collaboration network and authors over time. Built on D3 v7.
   data.js is generated; do not edit it by hand. */
(() => {
const { papers, authors, self, citesDate, citesSource } = DATA;
const ES = document.documentElement.lang === 'es';
const tr = (es, en) => ES ? es : en;
if (!ES) {
  for (const p of papers) p.theme = p.themeEn;
  for (const a of authors) a.student = a.studentEn;
}
const byAuthor = new Map(authors.map(a => [a.id, a]));
const byPaper = new Map(papers.map(p => [p.key, p]));
const others = authors.filter(a => a.id !== self);
const YEARS = d3.extent(papers, p => p.year);
const params = new URLSearchParams(location.hash.slice(1));
const state = {
  from: +params.get('from') || YEARS[0], to: +params.get('to') || YEARS[1],
  theme: '', students: params.has('students'), query: '',
  selected: params.get('sel'), all: false
};
const $ = s => document.querySelector(s);
// Citation border: width grows with the square root of the count; none for 0 or unknown.
const border = p => p.cites ? 1 + .55 * Math.sqrt(p.cites) : 0;
const cited = n => n == null ? tr('citas sin dato', 'citations unknown') : `${n} ${n === 1 ? tr('cita', 'citation') : tr('citas', 'citations')}`;
const kind = a => a.student ? 'student' : a.papers > 1 ? 'repeat' : 'once';

/* ---- controls ---- */
for (const t of [...new Set(papers.map(p => p.theme))].sort()) $('#theme').add(new Option(t, t));
for (const [id, key] of [['#from', 'from'], ['#to', 'to']]) {
  const el = $(id);
  el.min = YEARS[0]; el.max = YEARS[1]; el.value = state[key];
  el.oninput = () => {
    stop();
    state[key] = +el.value;
    if (state.from > state.to) state[key === 'from' ? 'to' : 'from'] = +el.value;
    update();
  };
}
$('#theme').onchange = e => { state.theme = e.target.value; update(); };
$('#students').checked = state.students;
$('#students').onchange = e => { state.students = e.target.checked; update(); };
$('#search').oninput = e => { state.query = e.target.value.trim().toLowerCase(); update(); };
$('#reset').onclick = () => {
  stop();
  Object.assign(state, { from: YEARS[0], to: YEARS[1], theme: '', students: false, query: '', selected: null });
  $('#theme').value = ''; $('#students').checked = false; $('#search').value = '';
  update();
};
$('#more').onclick = () => { state.all = !state.all; update(); };

let timer = null;
function stop() { if (timer) timer.stop(); timer = null; $('#play').textContent = tr('▶ Ver evolución', '▶ Play evolution'); }
$('#play').onclick = () => {
  if (timer) return stop();
  state.from = YEARS[0]; state.to = YEARS[0]; update();
  $('#play').textContent = tr('❚❚ Pausar', '❚❚ Pause');
  timer = d3.interval(() => {
    if (state.to >= YEARS[1]) return stop();
    state.to++; update();
  }, 900);
};

/* ---- collaboration network: papers (squares) and coauthors (circles) ---- */
const W = 1000, H = 640;
const nodes = [
  ...papers.map(p => ({ id: 'p:' + p.key, paper: p })),
  ...others.map(a => ({ id: 'a:' + a.id, author: a }))
];
const links = papers.flatMap(p => p.authors.filter(a => a !== self).map(a => ({ source: 'p:' + p.key, target: 'a:' + a })));
const radius = a => 4 + 4.2 * Math.sqrt(a.papers - 1);
const sim = d3.forceSimulation(nodes)
  .force('link', d3.forceLink(links).id(d => d.id).distance(34).strength(.6))
  .force('charge', d3.forceManyBody().strength(-70).distanceMax(230))
  .force('collide', d3.forceCollide(d => d.author ? radius(d.author) + (d.author.papers > 1 || d.author.student ? 15 : 4) : 8 + border(d.paper)))
  .force('x', d3.forceX(W / 2).strength(.07))
  .force('y', d3.forceY(H / 2).strength(.11))
  .stop();
sim.tick(400);

const svg = d3.select('#network').attr('viewBox', `0 0 ${W} ${H}`);
const stage = svg.append('g');
const zoom = d3.zoom().scaleExtent([.6, 6]).on('zoom', e => stage.attr('transform', e.transform));
svg.call(zoom).on('dblclick.zoom', null).on('click', () => select(null));

const line = stage.append('g').selectAll('line').data(links).join('line').attr('class', 'edge');
const node = stage.append('g').selectAll('g').data(nodes).join('g')
  .attr('class', d => d.paper ? 'paper' : 'author ' + kind(d.author))
  .on('click', (e, d) => { e.stopPropagation(); select(d.id); })
  .on('pointerenter', (e, d) => tip(e, d.paper ? paperTip(d.paper) : authorTip(d.author)))
  .on('pointerleave', () => tip())
  .call(d3.drag()
    .on('start', (e, d) => { if (!e.active) sim.alphaTarget(.2).restart(); d.fx = d.x; d.fy = d.y; })
    .on('drag', (e, d) => { d.fx = e.x; d.fy = e.y; })
    .on('end', (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = d.fy = null; }));
const age = d3.scaleLinear(YEARS, [.22, 1]);
const square = (cls, pad) => node.filter(d => d.paper).append('rect').attr('class', cls)
  .attr('x', d => -5 - pad(d.paper)).attr('y', d => -4 - pad(d.paper))
  .attr('width', d => 10 + 2 * pad(d.paper)).attr('height', d => 8 + 2 * pad(d.paper));
square('cites', border);
square('gap', () => 0); // white backing, so the age opacity does not mix with the border colour
square('body', () => 0).attr('fill-opacity', d => age(d.paper.year));
node.filter(d => d.author).append('circle').attr('r', d => radius(d.author));
node.filter(d => d.author && (d.author.papers > 1 || d.author.student)).append('text')
  .attr('dy', d => radius(d.author) + 10).text(d => d.author.name);
function place() {
  line.attr('x1', d => d.source.x).attr('y1', d => d.source.y).attr('x2', d => d.target.x).attr('y2', d => d.target.y);
  node.attr('transform', d => `translate(${d.x},${d.y})`);
}
sim.on('tick', place);
place();
// Fit the settled layout into the frame.
const [x0, x1] = d3.extent(nodes, d => d.x), [y0, y1] = d3.extent(nodes, d => d.y);
const k = Math.min(W / (x1 - x0 + 90), H / (y1 - y0 + 60));
svg.call(zoom.transform, d3.zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2));

/* ---- tooltip ---- */
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function tip(e, content) {
  const t = $('#tip');
  if (!content) return t.hidden = true;
  t.innerHTML = content; t.hidden = false;
  t.style.left = Math.min(e.clientX + 12, innerWidth - 300) + 'px';
  t.style.top = e.clientY + 12 + 'px';
}
const paperTip = p => `<b>${esc(p.title)}</b><br>${p.year} · ${esc(p.theme)}<br>${cited(p.cites)}`;
const authorTip = a => `<b>${esc(a.name)}</b><br>${a.papers} ${a.papers === 1 ? tr('artículo', 'paper') : tr('artículos', 'papers')} · ${a.first === a.last ? a.first : a.first + '–' + a.last}`
  + `<br>${cited(d3.sum(papers.filter(p => p.authors.includes(a.id)), p => p.cites))} ${tr('en estos artículos', 'on these papers')}`
  + (a.student ? `<br>${esc(a.student)}` : '') + (a.institutions.length ? `<br>${a.institutions.map(esc).join('<br>')}` : '');

/* ---- filtering and linked selection ---- */
function select(id) { state.selected = state.selected === id ? null : id; update(); }
function visiblePapers() {
  return papers.filter(p => p.year >= state.from && p.year <= state.to && (!state.theme || p.theme === state.theme)
    && (!state.students || p.authors.some(a => byAuthor.get(a).student)));
}
function matches(p) {
  return p.title.toLowerCase().includes(state.query) || p.authors.some(a => byAuthor.get(a).name.toLowerCase().includes(state.query));
}
function focusPapers(shown) {
  const [type, id] = state.selected ? state.selected.split(/:(.*)/) : [];
  if (type === 'p') return shown.filter(p => p.key === id);
  if (type === 'a') return shown.filter(p => p.authors.includes(id));
  if (type === 't') return shown.filter(p => p.theme === id);
  return state.query ? shown.filter(matches) : null;
}

function update() {
  const shown = visiblePapers();
  const focus = focusPapers(shown);
  const active = new Set(), lit = new Set();
  for (const p of shown) { active.add('p:' + p.key); for (const a of p.authors) active.add('a:' + a); }
  for (const p of focus ?? []) { lit.add('p:' + p.key); for (const a of p.authors) lit.add('a:' + a); }

  node.style('display', d => active.has(d.id) ? null : 'none')
    .classed('dim', d => focus && !lit.has(d.id))
    .classed('selected', d => d.id === state.selected);
  line.style('display', d => active.has(d.source.id) ? null : 'none')
    .classed('dim', d => focus && !lit.has(d.source.id));

  $('#from-out').textContent = state.from; $('#to-out').textContent = state.to;
  $('#from').value = state.from; $('#to').value = state.to;
  const people = new Set(shown.flatMap(p => p.authors).filter(a => a !== self));
  $('#count').textContent = `${shown.length} ${tr('publicaciones', 'publications')} · ${people.size} ${tr('coautores', 'coauthors')} · ${[...people].filter(a => byAuthor.get(a).student).length} ${tr('estudiantes', 'students')} · ${cited(d3.sum(shown, p => p.cites))} (${citesSource}, ${citesDate})`;
  themesView(shown, focus);
  timeline(shown, lit, focus);
  details(shown, focus);
}

/* ---- themes over time: one square per paper ---- */
const themeNames = [...new Set(papers.map(p => p.theme))]
  .sort((a, b) => d3.min(papers.filter(p => p.theme === a), p => p.year) - d3.min(papers.filter(p => p.theme === b), p => p.year)
    || papers.filter(p => p.theme === b).length - papers.filter(p => p.theme === a).length);
const withStudent = p => p.authors.some(a => byAuthor.get(a).student);
function themesView(shown, focus) {
  const width = Math.min(1000, $('#themes').clientWidth || 1000), narrow = width < 700;
  const left = narrow ? 6 : 320, right = 16, size = narrow ? 13 : 16, step = size + 3, head = narrow ? 18 : 0;
  const x = d3.scalePoint(d3.range(YEARS[0], YEARS[1] + 1), [left + size, width - right - size]);
  // Row heights come from all papers, so rows stay put while filtering.
  const tallest = t => d3.max(d3.rollups(papers.filter(p => p.theme === t), v => v.length, p => p.year), d => d[1]);
  let y = 24;
  const rows = themeNames.map(name => { const r = { name, y, h: tallest(name) * step + 12 + head }; y += r.h; return r; });
  const svg = d3.select('#themes').attr('viewBox', `0 0 ${width} ${y + 4}`);
  svg.selectAll('*').remove();
  svg.append('g').selectAll('text').data(x.domain()).join('text').attr('class', 'year').attr('x', d => x(d)).attr('y', 12)
    .text(d => narrow ? '’' + String(d).slice(2) : d);
  const lit = focus && new Set(focus.map(p => p.key));
  for (const r of rows) {
    const g = svg.append('g').attr('transform', `translate(0,${r.y})`);
    g.append('line').attr('class', 'rule').attr('x2', width);
    const all = shown.filter(p => p.theme === r.name);
    g.append('text').attr('class', 'theme-name' + (state.selected === 't:' + r.name ? ' selected' : ''))
      .attr('x', narrow ? 2 : left - 12).attr('y', narrow ? 14 : r.h / 2 + 4).attr('text-anchor', narrow ? 'start' : 'end')
      .text(`${r.name} (${all.length})`).on('click', () => select('t:' + r.name));
    for (const [year, list] of d3.groups(all, p => p.year)) {
      list.sort((a, b) => withStudent(b) - withStudent(a));
      g.selectAll(null).data(list).join('rect')
        .attr('class', p => 'paper-mark' + (withStudent(p) ? ' with-student' : '') + (lit && !lit.has(p.key) ? ' dim' : '')
          + (state.selected === 'p:' + p.key ? ' selected' : ''))
        .attr('x', x(year) - size / 2).attr('y', (p, i) => r.h - 6 - (i + 1) * step).attr('width', size).attr('height', size).attr('rx', 2)
        .on('click', (e, p) => select('p:' + p.key))
        .on('pointerenter', (e, p) => tip(e, paperTip(p))).on('pointerleave', () => tip());
    }
  }
}

/* ---- one row per coauthor, one dot per paper ---- */
function timeline(shown, lit, focus) {
  const rows = others.map(a => ({ a, list: shown.filter(p => p.authors.includes(a.id)) }))
    .filter(r => r.list.length)
    .sort((l, r) => r.list.length - l.list.length || d3.min(l.list, p => p.year) - d3.min(r.list, p => p.year) || l.a.name.localeCompare(r.a.name));
  const keep = state.all || focus || state.students ? rows : rows.filter(r => r.a.papers > 1 || r.a.student);
  const list = state.students ? keep.filter(r => r.a.student) : focus ? keep.filter(r => lit.has('a:' + r.a.id)) : keep;
  const width = Math.min(1000, $('#timeline').clientWidth || 1000), narrow = width < 700;
  const left = narrow ? 178 : 250, right = narrow ? 10 : 40, row = narrow ? 24 : 20, top = 24;
  const x = d3.scalePoint(d3.range(YEARS[0], YEARS[1] + 1), [left, width - right]);
  const t = d3.select('#timeline').attr('viewBox', `0 0 ${width} ${top + list.length * row + 6}`);
  t.selectAll('*').remove();
  t.append('g').selectAll('text').data(x.domain()).join('text').attr('class', 'year').attr('x', d => x(d)).attr('y', 12).text(d => narrow ? '’' + String(d).slice(2) : d);
  const g = t.append('g').selectAll('g').data(list).join('g')
    .attr('class', r => 'row ' + kind(r.a) + (state.selected === 'a:' + r.a.id ? ' selected' : ''))
    .attr('transform', (r, i) => `translate(0,${top + i * row})`)
    .on('click', (e, r) => select('a:' + r.a.id));
  g.append('rect').attr('class', 'hit').attr('width', width).attr('height', row);
  g.append('text').attr('class', 'name').attr('x', left - 16).attr('y', row / 2 + 4).text(r => r.a.name)
    .on('pointerenter', (e, r) => tip(e, authorTip(r.a))).on('pointerleave', () => tip());
  g.append('line').attr('class', 'span').attr('y1', row / 2).attr('y2', row / 2)
    .attr('x1', r => x(d3.min(r.list, p => p.year))).attr('x2', r => x(d3.max(r.list, p => p.year)));
  g.selectAll('circle').data(r => d3.groups(r.list, p => p.year)).join('circle')
    .attr('cx', d => x(d[0])).attr('cy', row / 2).attr('r', d => 3 + 1.8 * Math.sqrt(d[1].length))
    .on('pointerenter', (e, d) => tip(e, d[1].map(paperTip).join('<hr>'))).on('pointerleave', () => tip());
  const hidden = rows.length - list.length;
  $('#more').hidden = !!focus || state.students || (!state.all && !hidden);
  $('#more').textContent = state.all ? tr('Mostrar solo recurrentes y estudiantes', 'Show only recurring coauthors and students')
    : tr(`Mostrar ${hidden} colaboradores de una sola vez`, `Show ${hidden} one-time coauthors`);
}

function details(shown, focus) {
  const box = $('#details');
  if (!focus) return box.hidden = true;
  box.hidden = false;
  const [type, id] = state.selected ? state.selected.split(/:(.*)/) : [];
  const title = type === 'a' ? authorTip(byAuthor.get(id)) : type === 't' ? `<b>${esc(id)}</b>` : type === 'p' ? '' : `<b>${focus.length} ${tr('resultados', 'results')}</b>`;
  box.innerHTML = `<button id="close">${tr('Cerrar', 'Close')}</button><div>${title}</div><ul>` + [...focus].sort((a, b) => b.year - a.year).map(p =>
    `<li>${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title)}
     <small>${p.year} · ${cited(p.cites)} · ${p.authors.map(a => esc(byAuthor.get(a).name)).join(', ')}</small></li>`).join('') + '</ul>';
  $('#close').onclick = () => { state.selected = null; state.query = ''; $('#search').value = ''; update(); };
}

update();
addEventListener('resize', update);
})();
