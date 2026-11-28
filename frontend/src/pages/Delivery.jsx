import { Link, useReady, useTitle } from '../router.jsx';
import { Crumbs, InfoBlocks } from '../components/bits.jsx';
import { useShop } from '../shop.jsx';

const NOTE = {
  abroad: 'Вкажіть країну, місто, адресу й індекс. 5–10 днів, вартість за тарифом перевізника, оплата на картку перед відправкою.',
  index: 'Вкажіть поштовий індекс відділення, 5 цифр.',
  locker: 'Вкажіть місто й номер поштомату.',
  branch: 'Вкажіть місто й номер відділення.',
};

export default function Delivery() {
  const { meta } = useShop();
  useTitle('Доставка й оплата');
  useReady(true);
  return (
    <>
      <div className="wrap page" style={{ paddingBottom: 22 }}>
        <Crumbs list={[{ t: 'Головна', to: 'home' }, { t: 'Доставка й оплата' }]} />
        <h1>Доставка, оплата, обмін</h1>
      </div>
      <section className="sec navy"><div className="wrap"><InfoBlocks /></div></section>
      <div className="wrap page">
        <div className="sec-head"><h2>Способи доставки</h2></div>
        <div className="grid">
          {meta.delivery.map((d) => (
            <div key={d.id} className="empty" style={{ textAlign: 'left' }}>
              <p><b>{d.name}</b><br />{d.detail}</p>
              <p className="small mute" style={{ margin: 0 }}>{NOTE[d.point] || ''}</p>
            </div>
          ))}
        </div>
        <p style={{ marginTop: 24 }}><Link className="btn btn-red" to="catalog">До каталогу</Link></p>
      </div>
    </>
  );
}
