import { Link, useReady, useTitle } from '../router.jsx';

export default function NotFound({ msg }) {
  useTitle('Сторінку не знайдено');
  useReady(true);
  return (
    <div className="wrap page">
      <h1>Сторінку не знайдено</h1>
      <div className="empty">
        <p>{msg || 'Такої сторінки немає. Можливо, посилання застаріло.'}</p>
        <Link className="btn btn-red" to="catalog">До каталогу</Link>
      </div>
    </div>
  );
}
