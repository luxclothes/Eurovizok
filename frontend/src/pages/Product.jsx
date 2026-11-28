import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useReady, useRouter, useTitle, Link } from '../router.jsx';
import { Art, Badges, Crumbs, LoadError, Loading, PriceHtml } from '../components/bits.jsx';
import { Card } from '../components/bits.jsx';
import { Rv } from '../components/Rv.jsx';
import NotFound from './NotFound.jsx';
import { K, api, catName, draw, hasStock, href, isSale, keySpec, plural, reduced, store, swatchBg } from '../lib/util.js';
import { useShop } from '../shop.jsx';

function slidesOf(p, c) {
  if (c.images && c.images.length) {
    return c.images.map((src, i) => ({
      html: null, img: src, alt: p.name + ', ' + c.name + ', фото ' + (i + 1), name: 'фото ' + (i + 1),
    }));
  }
  return draw.viewsFor(p.kind).map((v) => ({
    html: draw(c.palette, p.kind, p.name + ', ' + c.name + ', ' + v[1], v[0]),
    thumb: draw(c.palette, p.kind, '', v[0]),
    name: v[1],
  }));
}

function Gallery({ p, c, swap }) {
  const slides = slidesOf(p, c);
  const ref = useRef(null);
  const [slide, setSlide] = useState(0);
  const n = slides.length;

  const goSlide = (i) => {
    i = Math.max(0, Math.min(i, n - 1));
    ref.current.scrollTo({ left: i * ref.current.clientWidth, behavior: reduced() ? 'auto' : 'smooth' });
    setSlide(i);
  };
  const onScroll = () => {
    const el = ref.current;
    const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
    if (i !== slide) setSlide(Math.max(0, Math.min(i, n - 1)));
  };

  return (
    <>
      <div className={'slides' + (swap ? ' swap' : '')} id="slides" ref={ref} tabIndex={0} role="region" aria-roledescription="галерея"
        aria-label={'Фото: ' + p.name + ', ' + c.name + '. Гортайте вбік'} onScroll={onScroll}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); goSlide(slide + 1); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); goSlide(slide - 1); }
        }}>
        {slides.map((s, i) => (
          <figure key={i} className="slide" aria-label={(i + 1) + ' з ' + n + ': ' + s.name}
            {...(s.img ? {} : { dangerouslySetInnerHTML: { __html: s.html } })}>
            {s.img ? <img src={s.img} alt={s.alt} loading={i ? 'lazy' : undefined} /> : undefined}
          </figure>
        ))}
      </div>
      <button className="gal-btn prev" type="button" aria-label="Попереднє фото" disabled={slide === 0} onClick={() => goSlide(slide - 1)}>‹</button>
      <button className="gal-btn next" type="button" aria-label="Наступне фото" disabled={slide === n - 1} onClick={() => goSlide(slide + 1)}>›</button>
      <span className="gal-count" id="gal-count" aria-hidden="true">{slide + 1} / {n}</span>
      <div className="thumbs" id="thumbs">
        {slides.map((s, i) => (
          <button key={i} type="button" className="thumb" aria-label={'Фото ' + (i + 1) + ': ' + s.name} aria-current={i === slide} onClick={() => goSlide(i)}
            {...(s.img ? {} : { dangerouslySetInnerHTML: { __html: s.thumb } })}>
            {s.img ? <img src={s.img} alt="" loading="lazy" /> : undefined}
          </button>
        ))}
      </div>
    </>
  );
}

function ProductView({ p, related, colorParam }) {
  const { meta } = useShop();
  const { navigate, setUrl, setBackTarget } = useRouter();
  const saved = store.get('ev_item');
  const fromItem = saved && saved.modelId === p.id ? saved : null;
  const firstIn = (p.colors.find(hasStock) || p.colors[0]).id;
  const valid = (id) => p.colors.some((c) => c.id === id);
  const [colorId, setColorId] = useState(valid(colorParam) ? colorParam : fromItem && valid(fromItem.colorId) ? fromItem.colorId : firstIn);
  const [qty, setQty] = useState(fromItem ? fromItem.qty || 1 : 1);
  const [swap, setSwap] = useState(false);
  const [err, setErr] = useState('');
  const [buyVisible, setBuyVisible] = useState(true);
  const buyRef = useRef(null);
  const c = p.colors.find((x) => x.id === colorId) || p.colors[0];

  useTitle(p.name + ', ' + c.name);
  useEffect(() => { setBackTarget(href('catalog', { q: { cat: p.category } })); }, [p.category, setBackTarget]);

  // Плаваюча панель «Оформити» з'являється, коли основна кнопка пішла за екран
  useEffect(() => {
    if (!('IntersectionObserver' in window) || !buyRef.current) return undefined;
    const io = new IntersectionObserver((es) => setBuyVisible(es[0].isIntersecting));
    io.observe(buyRef.current);
    return () => io.disconnect();
  }, []);

  const setColor = (id, scrollUp) => {
    if (!valid(id) || id === colorId) return;
    setColorId(id);
    setSwap(!reduced());
    setErr('');
    setUrl(href('product', { id: p.id, color: id === p.colors[0].id ? null : id }));
    if (scrollUp) document.querySelector('.pp').scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' });
  };

  const buy = useCallback(() => {
    if (!hasStock(c)) {
      setErr('Цього кольору зараз немає. Оберіть інший колір');
      document.getElementById('sws').scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
      return;
    }
    store.set('ev_item', {
      modelId: p.id, name: p.name, sku: p.sku, kind: p.kind, price: p.price, oldPrice: p.oldPrice || null, spec: keySpec(p),
      colorId: c.id, colorName: c.name, palette: c.palette, image: (c.images && c.images[0]) || null, qty,
    });
    navigate(href('order'));
  }, [c, p, qty, navigate]);

  const chips = [];
  if (p.age) chips.push(['Вік', p.age]);
  if (p.weight) chips.push(['Вага', p.weight]);
  const inStock = hasStock(c);

  return (
    <div className="wrap page">
      <Crumbs list={[{ t: 'Головна', to: 'home' }, { t: 'Каталог', to: 'catalog' },
        { t: catName(meta, p.category), to: 'catalog', o: { q: { cat: p.category } } }, { t: p.name }]} />
      <div className="pp">
        <div className="gal" id="gal"><Gallery key={c.id} p={p} c={c} swap={swap} /></div>
        <div className="pinfo">
          <p className="meta">{catName(meta, p.category)} · {p.sku}</p>
          <h1>{p.name}</h1>
          <ul className="kchips">{chips.map((k, i) => <li key={k[0]} style={{ '--d': i * 70 + 'ms' }}><small>{k[0]}</small>{k[1]}</li>)}</ul>
          <div className="pprice">
            <PriceHtml p={p} />
            {isSale(p) && <span className="badge">−{K.price(p.oldPrice - p.price)} грн</span>}
            {p.isNew && <span className="badge new">Новинка</span>}
          </div>
          <div className="opt">
            <p className="lbl"><span>Колір: <span id="cname">{c.name}</span></span><span className="mute small">{plural(p.colors.length, 'варіант', 'варіанти', 'варіантів')}</span></p>
            <div className="sws" id="sws" role="group" aria-label="Колір">
              {p.colors.map((x) => (
                <button key={x.id} type="button" className={'sw' + (hasStock(x) ? '' : ' no')} aria-pressed={x.id === colorId}
                  aria-label={x.name + (hasStock(x) ? '' : ', немає в наявності')} title={x.name} onClick={() => setColor(x.id)}>
                  <i style={{ background: swatchBg(x.swatch) }} />
                </button>
              ))}
            </div>
            <p className={'stock ' + (inStock ? 'yes' : 'no')} id="stock">{inStock ? 'Є в наявності, відправимо сьогодні' : 'Цього кольору зараз немає. Оберіть інший колір'}</p>
          </div>
          <div className="opt">
            <p className="lbl"><span>Кількість</span><span className="mute small" id="qty-sum">{qty > 1 ? 'Разом: ' + K.price(p.price * qty) + ' грн' : ''}</span></p>
            <div className="qty" role="group" aria-label="Кількість">
              <button type="button" aria-label="Менше" disabled={qty <= 1} onClick={() => { setQty(Math.max(1, qty - 1)); setErr(''); }}>−</button>
              <output id="qty-n" aria-live="polite">{qty}</output>
              <button type="button" aria-label="Більше" disabled={qty >= 10} onClick={() => { setQty(Math.min(10, qty + 1)); setErr(''); }}>+</button>
            </div>
          </div>
          <button className="btn btn-lime btn-wide" id="buy" ref={buyRef} type="button" disabled={!inStock} onClick={buy}>Оформити замовлення</button>
          <p className="err" id="buy-err" role="alert">{err}</p>
          <ul className="pperks">
            <li>Відправимо сьогодні, якщо замовите до 15:00</li>
            <li>Оплата при отриманні або на картку</li>
            <li>Гарантія 12 місяців, 14 днів на повернення</li>
            <li>Відправляємо й за кордон</li>
          </ul>
        </div>
      </div>

      <section className="sec" style={{ paddingBottom: 0 }}>
        <div className="pdesc">
          <Rv><h2>Про товар</h2><p>{p.about || ''}</p></Rv>
          <Rv delay={90}>
            <h2>Характеристики</h2>
            <dl className="specs">
              {(p.details || []).map((d) => <div key={d.name}><dt>{d.name}</dt><dd>{d.value}</dd></div>)}
              <div><dt>Артикул</dt><dd>{p.sku}</dd></div>
            </dl>
          </Rv>
        </div>
      </section>

      <section className="sec" style={{ paddingBottom: 0 }}>
        <h2 className="colors-h">Кольори {p.name}</h2>
        <div className="clist" id="clist">
          {p.colors.map((x, i) => (
            <Rv as="article" key={x.id} className={'citem' + (x.id === colorId ? ' on' : '')} delay={i * 80}>
              <div className="cm"><Art p={p} c={x} view="side" /></div>
              <h3><span className="dot" style={{ background: swatchBg(x.swatch) }} />{x.name}</h3>
              <p>{x.note || ''}</p>
              <p className={'avail ' + (hasStock(x) ? 'yes' : 'no')}>{hasStock(x) ? 'Є в наявності' : 'Немає в наявності'}</p>
              {x.id === colorId
                ? <button type="button" className="btn btn-sm btn-ghost" disabled>Обрано</button>
                : <button type="button" className="btn btn-sm btn-ghost" onClick={() => setColor(x.id, true)}>Обрати цей колір</button>}
            </Rv>
          ))}
        </div>
      </section>

      {related.length > 0 && (
        <section className="sec" style={{ paddingBottom: 0 }}>
          <div className="sec-head">
            <h2>Схожі товари</h2>
            <Link className="btn btn-sm btn-ghost" to="catalog" o={{ q: { cat: p.category } }}>Усі: {catName(meta, p.category).toLowerCase()}</Link>
          </div>
          <div className="grid">{related.map((r, i) => <Card key={r.id} p={r} i={i} />)}</div>
        </section>
      )}

      {createPortal(
        <div className="mbar" id="mbar" hidden={buyVisible}>
          <div className="mbar-in">
            <span className="mbar-txt" id="mbar-txt"><b>{K.price(p.price * qty)} грн</b> · {p.name}{qty > 1 ? ' × ' + qty : ''}</span>
            <button className="btn btn-sm btn-lime" type="button" disabled={!inStock} onClick={buy}>Оформити</button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

export default function Product({ id, colorParam }) {
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let off = false;
    api('/api/products/' + encodeURIComponent(id))
      .then((r) => {
        if (off) return;
        if (r.status === 404) setState({ status: '404' });
        else if (!r.ok) setState({ status: 'error' });
        else setState({ status: 'ok', product: r.data.product, related: r.data.related });
      })
      .catch(() => { if (!off) setState({ status: 'error' }); });
    return () => { off = true; };
  }, [id, attempt]);

  useReady(state.status !== 'loading');
  if (state.status === 'loading') return <Loading />;
  if (state.status === '404') return <NotFound msg="Такого товару немає або його прибрали з каталогу." />;
  if (state.status === 'error') return <LoadError onRetry={() => { setState({ status: 'loading' }); setAttempt((n) => n + 1); }} />;
  return <ProductView p={state.product} related={state.related} colorParam={colorParam} />;
}
