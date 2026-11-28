import { useEffect, useState } from 'react';
import { Link, useReady, useTitle } from '../router.jsx';
import { Rv } from '../components/Rv.jsx';
import { Art, Card, InfoBlocks } from '../components/bits.jsx';
import { ReviewCard } from './Reviews.jsx';
import { K, api, plural } from '../lib/util.js';
import { useShop } from '../shop.jsx';

const USE_ICON = {
  newborn: '<path d="M16 27c6 0 10-4 10-10S22 6 16 6 6 11 6 17s4 10 10 10z" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 16h.01M20 16h.01" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/><path d="M13 21q3 2 6 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M16 6q-2-3 1-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  m6: '<circle cx="12" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M17 16l10 11" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/><path d="M9 11h6M12 8v6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  y1: '<circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M5 16h22M16 5q6 11 0 22M16 5q-6 11 0 22" fill="none" stroke="currentColor" stroke-width="2"/>',
  y3: '<path d="M16 4l3.5 7.4 8 1-5.9 5.5 1.5 8L16 22l-7.1 3.9 1.5-8L4.5 12.4l8-1z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>',
};

export default function Home() {
  const { meta: m } = useShop();
  const [top, setTop] = useState(null);
  useTitle('');
  useReady(top !== null);

  useEffect(() => {
    let off = false;
    api('/api/products?sort=popular&per=8')
      .then((r) => { if (!off) setTop(r.ok ? r.data.items : []); })
      .catch(() => { if (!off) setTop([]); });
    return () => { off = true; };
  }, []);

  if (top === null) return <div className="wrap loading">Завантажуємо…</div>;

  const h = m.hero;
  const hc = h.colors[0];
  const abroad = m.shop.abroad || [];

  return (
    <>
      <section className="hero">
        <span className="cloud c1" aria-hidden="true" /><span className="cloud c2" aria-hidden="true" />
        <div className="wrap hero-in">
          <div>
            <p className="kicker a1"><span className="bolt-i" aria-hidden="true" />Доставка по Україні <b>та за кордон</b></p>
            <h1 className="a2">Усе для малюка <em>з першого дня</em></h1>
            <p className="lead a3">Коляски, ліжечка, комоди, автокрісла, стільчики для годування й ванночки. Допоможемо обрати й відправимо сьогодні.</p>
            <div className="cta a4">
              <Link className="btn btn-lime" to="catalog">Дивитись каталог</Link>
              <Link className="btn btn-ghost-l" to="vidguky">Відгуки</Link>
            </div>
            <ul className="perks a5">
              <li><b>Сьогодні</b> відправимо, якщо до 15:00</li>
              <li><b>При отриманні</b> або на картку</li>
              <li><b>{abroad.length}+ країн</b> доставляємо</li>
            </ul>
          </div>
          <Link className="charger" to="product" o={{ id: h.id }} aria-label={h.name + ', ' + hc.name}>
            <span className="glow" aria-hidden="true" />
            <span className="spark s1" aria-hidden="true" /><span className="spark s2" aria-hidden="true" /><span className="spark s3" aria-hidden="true" />
            <div className="dev"><Art p={h} c={hc} view="side" /></div>
            <div className="pill" aria-hidden="true"><span className="plane" />Їде до вас: Україна й Європа</div>
            <div className="label" aria-hidden="true"><span>{h.sku + ' · хіт'}</span><b>{h.name}</b></div>
          </Link>
        </div>
      </section>

      <section className="sec" style={{ paddingTop: 28 }}>
        <div className="wrap">
          <Rv className="sec-head"><h2>Що шукаєте?</h2><Link className="btn btn-sm btn-ghost" to="catalog">Увесь каталог</Link></Rv>
          <div className="tiles">
            {m.categories.filter((c) => c.count && c.sample).map((c, i) => (
              <Rv as={Link} key={c.id} className="tile" delay={i * 60} to="catalog" o={{ q: { cat: c.id } }}>
                <div className="tm"><Art p={c.sample} c={c.sample.colors[0]} view="side" /></div>
                <b>{c.name}</b><span>{plural(c.count, 'товар', 'товари', 'товарів')}</span>
              </Rv>
            ))}
          </div>
        </div>
      </section>

      <section className="sec" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <Rv className="sec-head"><h2>Для якого віку?</h2></Rv>
          <div className="uses">
            {m.uses.filter((u) => u.count).map((u, i) => (
              <Rv as={Link} key={u.id} className="use" delay={i * 70} to="catalog" o={{ q: { use: u.id } }}>
                <svg viewBox="0 0 32 32" aria-hidden="true" dangerouslySetInnerHTML={{ __html: USE_ICON[u.id] || '' }} />
                <b>{u.name}</b><span>{plural(u.count, 'товар', 'товари', 'товарів')} →</span>
              </Rv>
            ))}
          </div>
        </div>
      </section>

      <section className="sec" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <Rv className="sec-head"><h2>Хіти продажу</h2></Rv>
          <div className="grid">{top.map((p, i) => <Card key={p.id} p={p} i={i} />)}</div>
          <p style={{ textAlign: 'center', margin: '26px 0 0' }}>
            <Link className="btn" to="catalog">Увесь каталог: {plural(m.total, 'товар', 'товари', 'товарів')}</Link>
          </p>
        </div>
      </section>

      {abroad.length > 0 && (
        <section className="sec" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <Rv className="calc-teaser">
              <div>
                <p className="kicker">Доставка за кордон</p>
                <h2>Живете за кордоном? Привеземо й туди</h2>
                <ul className="flags">{abroad.map((c, i) => <li key={c} style={{ '--d': 150 + i * 70 + 'ms' }}>{c}</li>)}</ul>
                <p className="small">Нова пошта Global, 5–10 днів. Вартість залежить від країни й розміру посилки, менеджер назве її під час дзвінка.</p>
              </div>
              <Link className="btn btn-lime" to="delivery">Умови доставки</Link>
            </Rv>
          </div>
        </section>
      )}

      {m.reviews.length > 0 && (
        <section className="sec" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <Rv className="sec-head"><h2>Відгуки</h2><Link className="btn btn-sm btn-ghost" to="vidguky">Усі відгуки</Link></Rv>
            <div className="reviews">{m.reviews.slice(0, 3).map((r, i) => <ReviewCard key={i} rv={r} i={i} />)}</div>
          </div>
        </section>
      )}

      {m.saleCount > 0 && (
        <section className="sec" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <Rv className="sale">
              <div>
                <h2>Знижки до {K.price(m.maxDiscount)} грн</h2>
                <p>{plural(m.saleCount, 'товар', 'товари', 'товарів')} зі зниженою ціною. Встигніть, поки є потрібний колір.</p>
              </div>
              <Link className="btn btn-white" to="catalog" o={{ q: { sale: true } }}>Дивитись знижки</Link>
            </Rv>
          </div>
        </section>
      )}

      <section className="sec" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <Rv className="sec-head"><h2>Як замовити</h2></Rv>
          <ol className="steps3">
            <Rv as="li"><b>Оберіть товар і колір</b>Якщо вагаєтесь, менеджер підкаже під ваш вік, машину чи кімнату.</Rv>
            <Rv as="li" delay={90}><b>Залиште ПІБ і телефон</b>Без реєстрації й передоплати по Україні.</Rv>
            <Rv as="li" delay={180}><b>Отримайте посилку</b>У відділенні чи поштоматі в Україні або за адресою за кордоном.</Rv>
          </ol>
        </div>
      </section>

      <section className="sec navy">
        <div className="wrap">
          <div className="sec-head"><h2>Доставка, оплата, гарантія</h2></div>
          <InfoBlocks />
        </div>
      </section>
    </>
  );
}
