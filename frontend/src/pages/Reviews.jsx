import { Link, useReady, useTitle } from '../router.jsx';
import { Rv } from '../components/Rv.jsx';
import { Crumbs } from '../components/bits.jsx';
import { useShop } from '../shop.jsx';

export function ReviewCard({ rv, i }) {
  const { meta } = useShop();
  const m = meta.reviewModels[rv.model];
  return (
    <Rv as="article" className="review" delay={(i % 3) * 90}>
      <span className="ex">Приклад відгуку</span>
      <p>{rv.text}</p>
      <footer><b>{rv.who}</b>{m && <Link to="product" o={{ id: m.id }}>{m.name}</Link>}</footer>
    </Rv>
  );
}

export default function Reviews() {
  const { meta } = useShop();
  useTitle('Відгуки');
  useReady(true);
  return (
    <div className="wrap page">
      <Crumbs list={[{ t: 'Головна', to: 'home' }, { t: 'Відгуки' }]} />
      <h1>Відгуки</h1>
      <p className="lead-s">Тут будуть справжні відгуки покупців з Instagram і з сайту. Поки що це приклади, щоб було видно, як блок виглядатиме.</p>
      <div className="reviews">{meta.reviews.map((r, i) => <ReviewCard key={i} rv={r} i={i} />)}</div>
      <Rv className="calc-teaser" style={{ marginTop: 32 }}>
        <div><h2>Вже купували в нас?</h2><p className="small">Напишіть пару слів у Direct або Telegram, і ми додамо ваш відгук на сайт.</p></div>
        <Link className="btn btn-lime" to="catalog">До каталогу</Link>
      </Rv>
    </div>
  );
}
