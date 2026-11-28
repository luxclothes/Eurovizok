// Шапка, підвал, кнопка «Назад» і свайп вправо на телефоні.
import { useEffect, useState } from 'react';
import { Link, useRouter } from '../router.jsx';
import { Logo } from './bits.jsx';
import { useShop } from '../shop.jsx';
import { ui } from '../lib/util.js';

const SWIPE_MIN = 90;
const SWIPE_SKIP = '.slides, .chips, .thumbs, .tbl-wrap, input, textarea, select, .mbar, .nav';

// Свайп вправо по сторінці = «Назад». Працює напряму з елементами, бо рухає сторінку пальцем.
function useSwipeBack() {
  const { goBack } = useRouter();
  useEffect(() => {
    const ind = document.getElementById('swipe-ind');
    const view = document.getElementById('view');
    const sw = { on: false };
    const reset = (animated) => {
      ind.classList.toggle('rel', animated);
      view.classList.toggle('rel', animated);
      ind.style.transform = '';
      ind.classList.remove('ready');
      view.style.transform = '';
      view.style.opacity = '';
    };
    const isHome = () => location.pathname === '/';

    const onStart = (e) => {
      sw.on = false;
      if (e.touches.length !== 1 || isHome() || ui.sending) return;
      if (e.target.closest && e.target.closest(SWIPE_SKIP)) return;
      const t = e.touches[0];
      if (t.clientX < 20) return; // самий край екрана лишаємо системному жесту «назад»
      Object.assign(sw, { on: true, x: t.clientX, y: t.clientY, t: Date.now(), lock: null, dx: 0 });
    };
    const onMove = (e) => {
      if (!sw.on) return;
      const t = e.touches[0];
      const dx = t.clientX - sw.x, dy = t.clientY - sw.y;
      if (!sw.lock) {
        if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
        sw.lock = dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.5 ? 'x' : 'y';
        if (sw.lock === 'y') { sw.on = false; return; }
        ind.classList.remove('rel');
        view.classList.remove('rel', 'enter-fwd', 'enter-back');
      }
      if (e.cancelable) e.preventDefault();
      sw.dx = Math.max(0, dx);
      const p = Math.min(sw.dx / SWIPE_MIN, 1);
      ind.style.transform = 'translateX(' + Math.round(-96 + p * 112) + 'px) rotate(' + Math.round((1 - p) * -90) + 'deg)';
      ind.classList.toggle('ready', p >= 1);
      view.style.transform = 'translateX(' + Math.round(Math.min(sw.dx * 0.35, 60)) + 'px)';
      view.style.opacity = String(1 - p * 0.25);
    };
    const onEnd = () => {
      if (!sw.on) return;
      sw.on = false;
      if (sw.lock !== 'x') return;
      const fast = sw.dx > 50 && sw.dx / Math.max(1, Date.now() - sw.t) > 0.6;
      if (sw.dx < SWIPE_MIN && !fast) { reset(true); return; }
      view.classList.add('rel');
      view.style.transform = 'translateX(30%)';
      view.style.opacity = '0';
      ind.classList.add('rel');
      ind.style.transform = 'translateX(20px)';
      setTimeout(() => {
        ind.style.transform = '';
        ind.classList.remove('ready');
        goBack();
        setTimeout(() => { if (view.style.opacity === '0') reset(true); }, 2500); // якщо сторінка так і не змінилась
      }, 170);
    };
    const onCancel = () => { if (sw.on) { sw.on = false; reset(true); } };

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd);
    document.addEventListener('touchcancel', onCancel);
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onCancel);
    };
  }, [goBack]);
}

export function Layout({ children }) {
  const { route, loc, goBack } = useRouter();
  const { meta } = useShop();
  const [open, setOpen] = useState(false);
  useSwipeBack();

  useEffect(() => { setOpen(false); }, [loc.key]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    const view = document.getElementById('view');
    const onEnd = (e) => { if (e.target === e.currentTarget) e.currentTarget.classList.remove('enter-fwd', 'enter-back'); };
    view.addEventListener('animationend', onEnd);
    return () => { document.removeEventListener('keydown', onKey); view.removeEventListener('animationend', onEnd); };
  }, []);

  const section = route.name === 'product' || route.name === 'order' ? 'catalog' : route.name;
  const cur = (n) => (section === n ? 'page' : undefined);
  const sh = meta && meta.shop;

  return (
    <>
      <a className="skip" href="#view" onClick={(e) => { e.preventDefault(); document.getElementById('view').focus(); }}>До вмісту</a>
      <div className="chargeline" aria-hidden="true" />
      <header className={'top' + (open ? ' open' : '')} id="top">
        <div className="wrap top-in">
          <button className="back" id="back" type="button" hidden={route.name === 'home'} aria-label="Назад" onClick={() => { setOpen(false); goBack(); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg><span>Назад</span>
          </button>
          <Logo home />
          <nav className="nav" id="nav" aria-label="Розділи">
            <Link to="catalog" data-nav="catalog" aria-current={cur('catalog')}>Каталог</Link>
            <Link to="vidguky" data-nav="vidguky" aria-current={cur('vidguky')}>Відгуки</Link>
            <Link to="delivery" data-nav="delivery" aria-current={cur('delivery')}>Доставка й оплата</Link>
          </nav>
          <button className="menu-btn" id="menu-btn" type="button" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>Меню</button>
        </div>
      </header>

      <div className="swipe-ind" id="swipe-ind" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></div>

      <main id="view" tabIndex={-1}>{children}</main>

      <footer className="foot">
        <div className="wrap foot-in">
          <div>
            <Logo />
            <p id="f-phone">{sh && <a href={'tel:' + sh.phoneHref}>{sh.phone}</a>}</p>
            <p id="f-hours">{sh ? sh.hoursText : ''}</p>
            <p className="small" id="f-note">{sh ? sh.note : ''}</p>
          </div>
          <div>
            <h4>Магазин</h4>
            <ul>
              <li><Link to="catalog">Каталог</Link></li>
              <li><Link to="catalog" o={{ q: { cat: 'strollers' } }}>Коляски</Link></li>
              <li><Link to="catalog" o={{ q: { cat: 'carseats' } }}>Автокрісла</Link></li>
              <li><Link to="catalog" o={{ q: { sale: true } }}>Знижки</Link></li>
            </ul>
          </div>
          <div>
            <h4>Покупцям</h4>
            <ul>
              <li><Link to="vidguky">Відгуки</Link></li>
              <li><Link to="delivery">Доставка й оплата</Link></li>
              <li><Link to="delivery">Гарантія й повернення</Link></li>
            </ul>
          </div>
        </div>
      </footer>
    </>
  );
}
