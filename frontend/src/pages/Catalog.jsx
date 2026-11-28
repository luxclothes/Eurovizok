import { useEffect, useRef, useState } from 'react';
import { Link, useReady, useRouter, useTitle } from '../router.jsx';
import { Card, Crumbs } from '../components/bits.jsx';
import { Rv } from '../components/Rv.jsx';
import { api, catName, href, plural, qs, useName } from '../lib/util.js';
import { useShop } from '../shop.jsx';

// Прибирає з адреси все зайве й невідоме
function cleanQuery(meta, q) {
  q = q || {};
  const o = {};
  if (q.cat && meta.categories.some((c) => c.id === q.cat)) o.cat = q.cat;
  if (q.use && meta.uses.some((u) => u.id === q.use)) o.use = q.use;
  if (q.q) o.q = String(q.q).slice(0, 60);
  if (['price-asc', 'price-desc', 'new'].indexOf(q.sort) !== -1) o.sort = q.sort;
  if (q.sale === true || q.sale === '1' || q.sale === 1) o.sale = true;
  if (Number(q.page) > 1) o.page = Math.floor(Number(q.page));
  return o;
}

const SORTS = [['popular', 'Спочатку популярні'], ['price-asc', 'Спочатку дешевші'], ['price-desc', 'Спочатку дорожчі'], ['new', 'Спочатку новинки']];

function Pager({ d, cq }) {
  if (d.pages <= 1) return null;
  const nums = [];
  for (let i = 1; i <= d.pages; i++) {
    if (i === 1 || i === d.pages || Math.abs(i - d.page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  const link = (n, label, aria) => <Link key={label + n} to="catalog" o={{ q: { ...cq, page: n } }} aria-label={aria}>{label}</Link>;
  return (
    <nav className="pager" aria-label="Сторінки каталогу">
      {d.page > 1 ? link(d.page - 1, '‹', 'Попередня сторінка') : <span className="off" aria-hidden="true">‹</span>}
      {nums.map((n, i) => (n === '…'
        ? <span key={'e' + i} className="off" aria-hidden="true">…</span>
        : n === d.page ? <span key={n} aria-current="page">{n}</span> : link(n, n, 'Сторінка ' + n)))}
      {d.page < d.pages ? link(d.page + 1, '›', 'Наступна сторінка') : <span className="off" aria-hidden="true">›</span>}
    </nav>
  );
}

export default function Catalog() {
  const { meta } = useShop();
  const { route, pushUrl, setUrl } = useRouter();
  const cq = cleanQuery(meta, route.q);
  const cqKey = qs(cq);
  const [text, setText] = useState(cq.q || '');
  const [res, setRes] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const timer = useRef(null);
  const title = cq.cat ? catName(meta, cq.cat) : cq.use ? useName(meta, cq.use) : cq.sale ? 'Знижки' : 'Каталог';
  useTitle(title);
  useReady(res.status !== 'loading');

  // Завантаження товарів за поточними фільтрами
  useEffect(() => {
    let off = false;
    setRes((r) => (r.status === 'ok' ? { ...r, busy: true } : { status: 'loading' }));
    api('/api/products' + cqKey)
      .then((r) => {
        if (off) return;
        if (!r.ok) { setRes({ status: 'error' }); return; }
        const d = r.data;
        if (d.page !== (cq.page || 1)) setUrl(href('catalog', { q: { ...cq, page: d.page > 1 ? d.page : undefined } }));
        setRes({ status: 'ok', d });
      })
      .catch(() => { if (!off) setRes({ status: 'error' }); });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cqKey, attempt]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const update = (patch, push) => {
    const next = cleanQuery(meta, { ...cq, ...patch, page: patch.page || 1 });
    const url = href('catalog', { q: next });
    if (push) pushUrl(url); else setUrl(url);
  };
  const onText = (v) => {
    setText(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => update({ q: v.trim() }), 300);
  };
  const reset = () => { setText(''); pushUrl(href('catalog')); };

  const all = [{ id: '', name: 'Усі', count: meta.total }, ...meta.categories].filter((c) => c.count);
  const d = res.d;

  return (
    <div className="wrap page">
      <Crumbs list={[{ t: 'Головна', to: 'home' }, { t: 'Каталог', to: 'catalog' }, ...(cq.cat ? [{ t: catName(meta, cq.cat) }] : [])]} />
      <h1 id="cat-h">{title}</h1>
      <div className="controls">
        <div className="search">
          <label className="sr" htmlFor="cq">Пошук</label>
          <input className="ctrl" id="cq" type="search" placeholder="Пошук: назва, колір, артикул" autoComplete="off" enterKeyHint="search" maxLength={60}
            value={text} onChange={(e) => onText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { clearTimeout(timer.current); update({ q: text.trim() }); e.target.blur(); } }} />
        </div>
        <div>
          <label className="sr" htmlFor="cuse">Вік</label>
          <select className="ctrl" id="cuse" value={cq.use || ''} onChange={(e) => update({ use: e.target.value })}>
            <option value="">Будь-який вік</option>
            {meta.uses.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </div>
        <div>
          <label className="sr" htmlFor="csort">Сортування</label>
          <select className="ctrl" id="csort" value={cq.sort || 'popular'} onChange={(e) => update({ sort: e.target.value })}>
            {SORTS.map((o) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}
          </select>
        </div>
      </div>
      <div className="chips" id="chips" role="group" aria-label="Категорія">
        {all.map((c) => (
          <button key={c.id || 'all'} type="button" className="chip" aria-pressed={(cq.cat || '') === c.id} onClick={() => update({ cat: c.id }, true)}>
            {c.name}<span className="n">{c.count}</span>
          </button>
        ))}
        {meta.saleCount > 0 && (
          <button type="button" className="chip sale-chip" aria-pressed={Boolean(cq.sale)} onClick={() => update({ sale: !cq.sale }, true)}>
            Зі знижкою<span className="n">{meta.saleCount}</span>
          </button>
        )}
      </div>
      <div className="found">
        <p id="found" aria-live="polite">
          {d && d.total ? 'Знайдено ' + plural(d.total, 'товар', 'товари', 'товарів') + (d.pages > 1 ? ' · сторінка ' + d.page + ' з ' + d.pages : '') : ''}
        </p>
        <button className="linkbtn" id="reset" type="button" hidden={!(cq.cat || cq.use || cq.q || cq.sale)} onClick={reset}>Скинути фільтри</button>
      </div>
      <div id="results" className={res.busy ? 'busy' : undefined} aria-busy={res.status !== 'ok' || undefined}>
        {res.status === 'loading' && (
          <div className="grid">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="skel" aria-hidden="true"><div className="media" /><div className="ln" /><div className="ln s" /></div>
            ))}
          </div>
        )}
        {res.status === 'error' && (
          <div className="empty">
            <p>Не вдалося завантажити каталог.</p>
            <button className="btn" type="button" onClick={() => setAttempt((n) => n + 1)}>Спробувати ще раз</button>
          </div>
        )}
        {res.status === 'ok' && d.total > 0 && (
          <>
            <div className="grid">{d.items.map((p, i) => <Card key={p.id} p={p} i={i} />)}</div>
            <Pager d={d} cq={cq} />
          </>
        )}
        {res.status === 'ok' && d.total === 0 && (
          <Rv className="empty">
            <p><b>Нічого не знайшли.</b><br />Спробуйте інший запит або скиньте фільтри.</p>
            <button className="btn" type="button" onClick={reset}>Скинути фільтри</button>
          </Rv>
        )}
      </div>
    </div>
  );
}
