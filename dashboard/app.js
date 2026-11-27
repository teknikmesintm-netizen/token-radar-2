// Token Radar v2 dashboard. Reads window.RADAR (written beside dashboard/ by main.ts) and renders
// the ranked board, filters, a per-protocol detail drawer with the model's own breakdown, the exact
// farm plan board.json carries, and the live-token comparables. No network: every byte shown is in data.js.
(function () {
  'use strict';
  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', minTvl: 0, tab: 'pre-token', sort: 'implied', dir: -1, selected: null };
  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) { if (n === null || n === undefined || !isFinite(n)) return 'n/a'; return (n > 0 ? '+' : '') + n.toFixed(2) + '%'; }
  function fmtAge(d) { if (d === null || d === undefined) return 'unknown'; if (d >= 365) return (d / 365).toFixed(1) + 'y'; return Math.max(0, Math.round(d)) + 'd'; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else if (k === 'html') node.innerHTML = attrs[k];
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x) node.appendChild(x); });
      else if (typeof c === 'string') node.appendChild(document.createTextNode(c));
      else node.appendChild(c);
    }
    return node;
  }
  function categories() {
    var seen = {};
    DATA.rows.forEach(function (r) { if (r.category) seen[r.category] = true; });
    return Object.keys(seen).sort();
  }
  function chains() {
    var seen = {};
    DATA.rows.forEach(function (r) { (r.chains || []).forEach(function (c) { seen[c] = true; }); });
    return Object.keys(seen).sort();
  }
  function readHash() {
    // A URL without a parameter means that parameter's default: a fresh link to a filtered board
    // must not inherit the previous view's selection, and a back-button move must restore it exactly.
    state.q = ''; state.category = 'all'; state.chain = 'all'; state.minTvl = 0;
    state.sort = 'implied'; state.tab = 'pre-token'; state.selected = null;
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var p = new URLSearchParams(hash);
    if (p.get('q')) state.q = p.get('q');
    if (p.get('category')) state.category = p.get('category');
    if (p.get('chain')) state.chain = p.get('chain');
    if (p.get('minTvl')) state.minTvl = parseFloat(p.get('minTvl')) || 0;
    if (p.get('sort')) state.sort = p.get('sort');
    if (p.get('tab')) state.tab = p.get('tab');
    if (p.get('p')) state.selected = p.get('p');
  }
  function writeHash() {
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.category !== 'all') p.set('category', state.category);
    if (state.chain !== 'all') p.set('chain', state.chain);
    if (state.minTvl) p.set('minTvl', String(state.minTvl));
    if (state.sort !== 'implied') p.set('sort', state.sort);
    if (state.tab !== 'pre-token') p.set('tab', state.tab);
    if (state.selected) p.set('p', state.selected);
    var next = p.toString();
    var url = next ? '#' + next : window.location.pathname + window.location.search;
    window.history.replaceState(null, '', url);
  }
  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (r.tvl_usd < state.minTvl) return false;
      if (!q) return true;
      return [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }
  function sortRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }
  function topImplied() { return DATA.rows.length ? DATA.rows[0].implied_value_usd : 0; }
  function medianImplied() { return DATA.median_implied_usd; }
  function confPill(c) { return el('span', { 'class': 'pill ' + (c || 'low').toLowerCase(), text: c || 'Low' }); }
  function sortBtn(key, label) {
    var arrow = state.sort === key ? (state.dir === -1 ? ' ▼' : ' ▲') : '';
    return el('button', { onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } }, label + arrow);
  }
  function render() {
    writeHash();
    app.innerHTML = '';
    var shell = el('div', { 'class': 'shell' });
    var top = el('div', { 'class': 'top' },
      el('div', null,
        el('div', { 'class': 'brand' }, el('span', { 'class': 'mark' }), el('span', { 'class': 'brand-name', text: 'Token Radar · radar-2' })),
        el('h1', null, 'Pre-token protocols, ranked by implied value'),
        el('p', { 'class': 'note' }, 'Snapshot ' + DATA.as_of + ' · ' + esc(DATA.source) + ' · Watchlist floor ' + fmtUsd(DATA.floor_usd))),
      el('div', { 'class': 'top-meta' },
        el('span', null, DATA.board_size + ' rows'), el('span', null, 'Watchlist ' + DATA.watchlist_size + '/' + DATA.watchlist_size),
        el('span', null, 'Median implied ' + fmtUsd(medianImplied()))));
    shell.appendChild(top);
    var lede = el('div', { 'class': 'lede' },
      el('div', null,
        el('p', null, 'Which pre-token protocol is worth farming next, and what do you do about it? Every row states its valuation, shows its working, and carries a farm plan built from its own category, chains, TVL and age.'),
        el('p', null, '“No token recorded” means DefiLlama records no token for the protocol in this snapshot. It is not proof a token will launch, and the implied value is this radar\u2019s claim, never a promise.')),
      el('div', { 'class': 'facts' },
        el('div', { 'class': 'fact' }, el('span', null, 'Top implied value'), el('b', null, fmtUsd(topImplied()))),
        el('div', { 'class': 'fact' }, el('span', null, 'Watchlist covered'), el('b', null, DATA.watchlist_size + ' / ' + DATA.watchlist_size)),
        el('div', { 'class': 'fact' }, el('span', null, 'Early finds below floor'), el('b', null, String(DATA.early_size))),
        el('div', { 'class': 'fact' }, el('span', null, 'Live-token comparables'), el('b', null, String(DATA.live_size)))));
    shell.appendChild(lede);
    var stats = el('div', { 'class': 'stats' },
      el('div', { 'class': 'stat' }, el('b', null, String(DATA.rows.length)), el('span', null, 'protocols scored')),
      el('div', { 'class': 'stat' }, el('b', null, fmtUsd(topImplied())), el('span', null, 'top implied value')),
      el('div', { 'class': 'stat' }, el('b', null, fmtUsd(medianImplied())), el('span', null, 'median implied value')),
      el('div', { 'class': 'stat' }, el('b', null, String(DATA.rows.filter(function (r) { return r.confidence === 'High'; }).length) + ' High'), el('span', null, 'high-confidence rows')));
    shell.appendChild(stats);
    var controls = el('div', { 'class': 'controls' });
    var qInput = el('input', { type: 'search', placeholder: 'Search name, slug, category, chain…', value: state.q, 'aria-label': 'Search' });
    qInput.addEventListener('input', function () { state.q = qInput.value; render(); });
    controls.appendChild(el('div', { 'class': 'field' }, el('label', null, 'Search'), qInput));
    var catSel = el('select', { 'aria-label': 'Category' });
    catSel.appendChild(el('option', { value: 'all' }, 'All categories'));
    categories().forEach(function (c) { catSel.appendChild(el('option', { value: c }, c)); });
    catSel.value = state.category;
    catSel.addEventListener('change', function () { state.category = catSel.value; render(); });
    controls.appendChild(el('div', { 'class': 'field' }, el('label', null, 'Category'), catSel));
    var chainSel = el('select', { 'aria-label': 'Chain' });
    chainSel.appendChild(el('option', { value: 'all' }, 'All chains'));
    chains().forEach(function (c) { chainSel.appendChild(el('option', { value: c }, c)); });
    chainSel.value = state.chain;
    chainSel.addEventListener('change', function () { state.chain = chainSel.value; render(); });
    controls.appendChild(el('div', { 'class': 'field' }, el('label', null, 'Chain'), chainSel));
    var tvlSel = el('select', { 'aria-label': 'Minimum TVL' });
    [[0, 'Any TVL'], [50000000, '≥ $50M'], [100000000, '≥ $100M'], [500000000, '≥ $500M'], [1000000000, '≥ $1B']].forEach(function (o) { tvlSel.appendChild(el('option', { value: String(o[0]) }, o[1])); });
    tvlSel.value = String(state.minTvl);
    tvlSel.addEventListener('change', function () { state.minTvl = parseFloat(tvlSel.value) || 0; render(); });
    controls.appendChild(el('div', { 'class': 'field' }, el('label', null, 'Min TVL'), tvlSel));
    var tabs = el('div', { 'class': 'tabs', role: 'group', 'aria-label': 'Board view' });
    [['pre-token', 'Pre-token'], ['live', 'Live tokens']].forEach(function (t) {
      tabs.appendChild(el('button', { 'aria-pressed': String(state.tab === t[0]), onclick: function () { state.tab = t[0]; render(); } }, t[1]));
    });
    controls.appendChild(tabs);
    shell.appendChild(controls);
    var panel = el('div', { 'class': 'panel' });
    var wrap = el('div', { 'class': 'table-wrap' });
    if (state.tab === 'live') {
      var liveTable = el('table', null,
        el('thead', null, el('tr', null, el('th', null, 'Protocol'), el('th', null, 'Category'), el('th', null, 'TVL'), el('th', null, 'Market cap'), el('th', null, 'Mcap / TVL'), el('th', null, '7d'))),
        el('tbody', null, DATA.live.map(function (p) {
          return el('tr', null,
            el('td', null, el('div', { 'class': 'name' }, el('b', null, p.name), el('span', { 'class': 'sub', text: p.slug }))),
            el('td', null, p.category || '—'),
            el('td', { 'class': 'num', text: fmtUsd(p.tvl_usd) }),
            el('td', { 'class': 'num', text: fmtUsd(p.mcap_usd) }),
            el('td', { 'class': 'num', text: p.mcap_tvl === null ? 'n/a' : p.mcap_tvl.toFixed(3) + '×' }),
            el('td', { 'class': 'num ' + (p.change_7d > 0 ? 'pos' : p.change_7d < 0 ? 'neg' : ''), text: fmtPct(p.change_7d) }));
        })));
      wrap.appendChild(liveTable);
      panel.appendChild(wrap);
      panel.appendChild(el('div', { 'class': 'model' }, el('p', { 'class': 'note', text: 'Live tokens are the comparables, not the ranking. Their median mcap/TVL by category is what sets the category multiples in the model below. Market caps are DefiLlama\u2019s own figures from the same snapshot.' })));
    } else {
      var list = sortRows(filteredRows());
      var maxImplied = topImplied() || 1;
      var head = el('thead', null, el('tr', null,
        el('th', null, '#'), el('th', null, sortBtn('name', 'Protocol')), el('th', null, 'Category'),
        el('th', null, sortBtn('implied', 'Implied value')), el('th', null, sortBtn('tvl', 'TVL')),
        el('th', null, sortBtn('growth', '7d')), el('th', null, sortBtn('age', 'Age')), el('th', null, 'Confidence')));
      var body = el('tbody', null);
      if (list.length === 0) {
        panel.appendChild(el('div', { 'class': 'empty' }, el('h2', null, 'No protocols match'), el('p', null, 'Loosen a filter or clear the search.'), el('button', { 'class': 'button primary', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.minTvl = 0; render(); } }, 'Clear all filters')));
      } else {
        list.slice(0, 200).forEach(function (r) {
          var tr = el('tr', { 'data-selected': String(state.selected === r.slug), onclick: function () { state.selected = r.slug; render(); } });
          tr.appendChild(el('td', { 'class': 'num' + (r.rank <= 3 ? ' rank1' : ''), text: String(r.rank) }));
          var nameCell = el('td', null, el('div', { 'class': 'name' }, el('b', null, r.name), el('span', { 'class': 'sub', text: r.slug + ' · ' + (r.chains || []).join(', ') })));
          tr.appendChild(nameCell);
          tr.appendChild(el('td', null, r.category || '—'));
          var imp = el('td', null, el('div', { 'class': 'implied' }, el('span', { 'class': 'num', text: fmtUsd(r.implied_value_usd) }), el('span', { 'class': 'bar' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / maxImplied) * 100)) + '%' }))));
          tr.appendChild(imp);
          tr.appendChild(el('td', { 'class': 'num', text: fmtUsd(r.tvl_usd) }));
          tr.appendChild(el('td', { 'class': 'num ' + (r.change_7d > 0 ? 'pos' : r.change_7d < 0 ? 'neg' : ''), text: fmtPct(r.change_7d) }));
          tr.appendChild(el('td', { 'class': 'num', text: fmtAge(r.age_days) }));
          var conf = el('td', null); conf.appendChild(confPill(r.confidence)); tr.appendChild(conf);
          body.appendChild(tr);
        });
      }
      var table = el('table', null, head, body);
      wrap.appendChild(table);
      panel.appendChild(wrap);
      var count = el('div', { 'class': 'model' }, el('p', { 'class': 'note', text: 'Showing ' + Math.min(list.length, 200) + ' of ' + list.length + ' matching rows · ' + DATA.rows.length + ' ranked in total. Click any row for its valuation breakdown, comparables and farm plan.' }));
      panel.appendChild(count);
    }
    shell.appendChild(panel);
    var multRows = Object.keys(DATA.category_multiples || {}).sort().map(function (c) {
      var m = DATA.category_multiples[c];
      return el('tr', null, el('td', null, c), el('td', { 'class': 'num', text: m.multiple.toFixed(2) + '×' }), el('td', null, m.basis));
    });
    var modelPanel = el('div', { 'class': 'panel model' },
      el('h2', null, 'How the value is worked out — radar-2'),
      el('div', { 'class': 'formula' },
        el('div', null, el('b', null, 'implied = TVL × category multiple × growth × spike × maturity × chains')),
        el('div', null, 'growth = 1 + clamp(7d %, −40, +60) / 100 × 0.45 · spike = 0.90 above +500%, 0.95 above +100%, else 1.00'),
        el('div', null, 'maturity = 0.60 + min(age, 1095) / 1095 × 0.40 (unknown age = 365d) · chains = 1.00 / 1.05 / 1.08 for 1 / 2–3 / 4+ chains'),
        el('div', null, 'Confidence: High needs TVL ≥ $500M, age ≥ 1y and calm growth; Medium needs size or age; the rest is Low.')),
      el('table', { 'class': 'mult-table' },
        el('thead', null, el('tr', null, el('th', null, 'Category'), el('th', null, 'Multiple'), el('th', null, 'Evidence'))),
        el('tbody', null, multRows.concat([el('tr', null, el('td', null, 'All other categories'), el('td', { 'class': 'num', text: DATA.default_multiple.toFixed(2) + '×' }), el('td', null, DATA.default_multiple_basis))]))),
      el('p', { 'class': 'note', text: 'Multiples come from the live-token comparables in this same snapshot (median mcap/TVL per category, shrunk 50% toward the overall median 0.205, winsorised to 0.12–0.30). Where a category has too few live comparables, the table says “prior” instead of pretending a median of one or two protocols is evidence. The same function scores every row; no protocol name is special-cased.' }));
    shell.appendChild(modelPanel);
    app.appendChild(shell);
    renderDetail();
  }
  function renderDetail() {
    var old = document.querySelector('.detail');
    if (old) old.remove();
    if (!state.selected) return;
    var r = null;
    DATA.rows.forEach(function (x) { if (x.slug === state.selected) r = x; });
    if (!r) return;
    var base = r.tvl_usd * r.base_multiple;
    var detail = el('div', { 'class': 'detail', role: 'dialog', 'aria-label': r.name });
    detail.appendChild(el('div', { 'class': 'detail-head' },
      el('div', null, el('span', { 'class': 'sub', text: 'Rank #' + r.rank + ' · ' + (r.category || 'Uncategorised') + ' · no token recorded' }), el('h2', null, r.name), el('div', { 'class': 'sub', text: r.slug + ' · ' + (r.chains || []).join(', ') + ' · listed ' + (r.listed_at || 'unknown') })),
      el('button', { 'class': 'close', 'aria-label': 'Close detail', onclick: function () { state.selected = null; render(); } }, '✕')));
    var confRow = el('div', { 'class': 'detail-section' });
    confRow.appendChild(el('h3', null, 'Implied value'));
    var eq = el('div', { 'class': 'equation' });
    eq.appendChild(el('div', null, el('span', null, 'TVL × category multiple (' + r.base_multiple.toFixed(2) + '×)'), el('b', null, fmtUsd(base))));
    eq.appendChild(el('div', null, el('span', null, '× growth ' + r.growth_multiplier.toFixed(2) + ' (7d ' + fmtPct(r.change_7d) + ')'), el('b', null, '×' + r.growth_multiplier.toFixed(2))));
    eq.appendChild(el('div', null, el('span', null, '× spike factor'), el('b', null, '×' + r.spike_factor.toFixed(2))));
    eq.appendChild(el('div', null, el('span', null, '× maturity ' + r.maturity_multiplier.toFixed(2) + ' (age ' + fmtAge(r.age_days) + ')'), el('b', null, '×' + r.maturity_multiplier.toFixed(2))));
    eq.appendChild(el('div', null, el('span', null, '× chains ' + r.chain_multiplier.toFixed(2) + ' (' + (r.chains || []).length + ' chains)'), el('b', null, '×' + r.chain_multiplier.toFixed(2))));
    eq.appendChild(el('div', null, el('span', null, 'Implied value'), el('b', null, fmtUsd(r.implied_value_usd))));
    confRow.appendChild(eq);
    var confLine = el('p', { 'class': 'note' });
    confLine.appendChild(document.createTextNode('Confidence: '));
    confLine.appendChild(confPill(r.confidence));
    confLine.appendChild(document.createTextNode(' — how much evidence the snapshot gives this valuation, not a promise a token launches.'));
    confRow.appendChild(confLine);
    detail.appendChild(confRow);
    var compSec = el('div', { 'class': 'detail-section' });
    compSec.appendChild(el('h3', null, 'Live-token comparables in ' + (r.category || 'this category')));
    var comps = DATA.live.filter(function (p) { return p.category === r.category; }).slice(0, 3);
    if (comps.length === 0) compSec.appendChild(el('p', { 'class': 'note', text: 'No live-token protocol in this category in the snapshot, so the multiple above is the overall-median default or a stated prior.' }));
    else {
      var compList = el('div', { 'class': 'comp' });
      comps.forEach(function (p) {
        compList.appendChild(el('div', null, el('span', null, p.name), el('b', { 'class': 'num', text: 'mcap/TVL ' + (p.mcap_tvl === null ? 'n/a' : p.mcap_tvl.toFixed(3) + '×') + ' · ' + fmtUsd(p.mcap_usd) })));
      });
      compSec.appendChild(compList);
    }
    detail.appendChild(compSec);
    var farmSec = el('div', { 'class': 'detail-section' });
    farmSec.appendChild(el('h3', null, 'Farm plan — 7 steps'));
    var steps = el('ol', { 'class': 'steps' });
    (r.farm_steps || []).forEach(function (s, i) {
      var parts = s.split(' Cost: ');
      var main = parts[0] || s;
      var cost = parts[1] ? parts[1].split(' Time: ')[0] : '';
      var time = parts[1] && parts[1].split(' Time: ')[1] ? parts[1].split(' Time: ')[1].replace(/\.$/, '') : '';
      steps.appendChild(el('li', null, el('b', null, 'Step ' + (i + 1)), document.createTextNode(main), el('div', { 'class': 'cost', text: 'Cost: ' + cost + (time ? ' · Time: ' + time : '') })));
    });
    farmSec.appendChild(steps);
    farmSec.appendChild(el('p', { 'class': 'note', text: 'Never pay to claim, never share a seed phrase, and claim only from the protocol\u2019s own published link. If the protocol pauses deposits, changes fees or reports an incident, unwind first and re-evaluate.' }));
    detail.appendChild(farmSec);
    var factsSec = el('div', { 'class': 'detail-section' });
    factsSec.appendChild(el('h3', null, 'Snapshot facts'));
    var facts = el('div', { 'class': 'comp' });
    facts.appendChild(el('div', null, el('span', null, 'TVL'), el('b', { 'class': 'num', text: fmtUsd(r.tvl_usd) })));
    facts.appendChild(el('div', null, el('span', null, '7-day TVL change'), el('b', { 'class': 'num', text: fmtPct(r.change_7d) })));
    facts.appendChild(el('div', null, el('span', null, 'Chains'), el('b', null, (r.chains || []).join(', ') || '—')));
    facts.appendChild(el('div', null, el('span', null, 'Listed'), el('b', null, r.listed_at || 'unknown')));
    facts.appendChild(el('div', null, el('span', null, 'Token recorded'), el('b', null, 'none — no market cap, no CoinGecko id, no symbol')));
    factsSec.appendChild(facts);
    detail.appendChild(factsSec);
    document.body.appendChild(detail);
  }
  readHash();
  render();
  window.addEventListener('hashchange', function () { readHash(); render(); });
})();
