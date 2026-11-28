// Маленькі спільні шматки розмітки: малюнок товару, ціна, бейджі, картка, «хлібні крихти».
import { Link } from '../router.jsx';
import { Rv } from './Rv.jsx';
import { K, catName, draw, isSale, keySpec, swatchBg } from '../lib/util.js';
import { useShop } from '../shop.jsx';

// Справжнє фото, якщо воно є в каталозі, інакше малюнок SVG
export function Art({ p, c, view }) {
  const img = (c.images && c.images[0]) || c.image;
  if (img && (!view || view === 'side')) return <img src={img} alt={p.name + ', ' + c.name} loading="lazy" />;
  const html = draw(c.palette, p.kind, p.name + ', ' + c.name, view === 'side' ? null : view);
  return <span className="art" style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function PriceHtml({ p }) {
  return (
    <>
      <span className={'price' + (isSale(p) ? ' sale-p' : '')}>{K.price(p.price)} грн</span>
      {isSale(p) && <s className="old"><span className="sr">Стара ціна </span>{K.price(p.oldPrice)} грн</s>}
    </>
  );
}

export function Badges({ p }) {
  const list = [];
  if (isSale(p)) list.push(<span key="s" className="badge">−{K.price(p.oldPrice - p.price)} грн</span>);
  if (p.isNew) list.push(<span key="n" className="badge new">Новинка</span>);
  if (p.inStock === false) list.push(<span key="o" className="badge out">Немає в наявності</span>);
  return list.length ? <div className="badges">{list}</div> : null;
}

export function Card({ p, i = 0 }) {
  const { meta } = useShop();
  const c = p.colors[0];
  return (
    <Rv as={Link} className="card" to="product" o={{ id: p.id }} delay={(i % 4) * 70}>
      <div className="media"><Badges p={p} /><Art p={p} c={c} view="side" /></div>
      <div className="body">
        <p className="meta">{catName(meta, p.category)}</p>
        <h3>{p.name}</h3>
        <p className="spec">{keySpec(p)}</p>
        <ul className="dots" aria-label={'Кольори: ' + p.colors.map((x) => x.name).join(', ')}>
          {p.colors.slice(0, 4).map((x) => <li key={x.id} className="dot" style={{ background: swatchBg(x.swatch) }} />)}
          {p.colors.length > 4 && <li className="more">+{p.colors.length - 4}</li>}
        </ul>
        <div className="price-row"><PriceHtml p={p} /></div>
      </div>
    </Rv>
  );
}

export function Crumbs({ list }) {
  return (
    <nav aria-label="Ви тут">
      <ol className="crumbs">
        {list.map((c, i) => (
          <li key={i}>
            {i < list.length - 1
              ? <Link to={c.to} o={c.o}>{c.t}</Link>
              : <span aria-current="page">{c.t}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function InfoBlocks() {
  const sh = useShop().meta.shop;
  return (
    <div className="info3">
      <Rv as="article"><h3>Доставка</h3><p>{sh.shipping}</p></Rv>
      <Rv as="article" delay={90}><h3>Оплата</h3><p>{sh.payment}</p></Rv>
      <Rv as="article" delay={180}><h3>Гарантія й повернення</h3><p>{sh.exchange}</p></Rv>
    </div>
  );
}

export function Logo({ home }) {
  return (
    <Link className="logo" to="home" {...(home ? { 'aria-label': 'Eurovizok, на головну' } : {})}>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="19" fill="#f45b9a" />
        <path d="M9 15h21q0 9-9 9h-4q-8 0-8-9z" fill="#fff" />
        <path className="lb" d="M22 15a8 8 0 0 1 8-7v7z" fill="#ffc94d" />
        <path d="M9 15 6 10" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="13" cy="29" r="3.2" fill="#fff" />
        <circle cx="26" cy="29" r="3.2" fill="#fff" />
        <circle className="eye" cx="15" cy="19" r="1.4" fill="#f45b9a" />
        <circle className="eye" cx="21" cy="19" r="1.4" fill="#f45b9a" />
      </svg>
      <span>euro<span className="c">vizok</span></span>
    </Link>
  );
}

export function LoadError({ text, onRetry }) {
  return (
    <div className="wrap page">
      <div className="empty">
        <p>{text || 'Не вдалося завантажити сторінку. Перевірте інтернет.'}</p>
        <button className="btn" type="button" onClick={onRetry}>Спробувати ще раз</button>
      </div>
    </div>
  );
}

export function Loading() {
  return <div className="wrap loading">Завантажуємо…</div>;
}
