// Маршрутизація без бібліотек: адреси сайту, кнопка «Назад», відновлення прокрутки, напрямок анімації.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { href, reduced, store } from './lib/util.js';

const Ctx = createContext(null);
export const useRouter = () => useContext(Ctx);

const newKey = () => Math.random().toString(36).slice(2, 10);
const readLoc = () => ({ path: location.pathname.replace(/\/+$/, '') || '/', search: location.search });

export function parseRoute(path, search) {
  const sp = new URLSearchParams(search);
  if (path === '/' || path === '/index.html') return { name: 'home' };
  if (path === '/catalog') {
    const q = {};
    ['cat', 'use', 'q', 'sort', 'page'].forEach((k) => { if (sp.get(k)) q[k] = sp.get(k); });
    if (sp.get('sale') === '1') q.sale = true;
    return { name: 'catalog', q };
  }
  const m = path.match(/^\/p\/([a-z0-9-]+)$/);
  if (m) return { name: 'product', id: m[1], color: sp.get('color') };
  if (path === '/order' || path === '/vidguky' || path === '/delivery') return { name: path.slice(1) };
  return { name: 'notfound' };
}

// Перехід між сторінками: нова сторінка заїжджає справа, а при поверненні зліва
export function animateIn(dir) {
  const v = document.getElementById('view');
  if (!v) return;
  v.classList.remove('rel', 'enter-fwd', 'enter-back');
  v.style.transform = '';
  v.style.opacity = '';
  if (reduced()) return;
  void v.offsetWidth;
  v.classList.add(dir === 'back' ? 'enter-back' : 'enter-fwd');
}

// Куди вести «Назад», якщо сторінку відкрили за прямим посиланням і повертатись нікуди
function parentUrl(r) {
  if (r.name === 'order') {
    const it = store.get('ev_item');
    return it ? href('product', { id: it.modelId, color: it.colorId }) : '/catalog';
  }
  if (r.name === 'product') return '/catalog';
  return '/';
}

export function RouterProvider({ children }) {
  const depth = useRef(0);      // скільки переходів зроблено всередині сайту: за ним знаємо, чи є куди повертатись
  const seq = useRef(0);
  const scrolls = useRef({});   // прокрутка кожної сторінки історії
  const entry = useRef('');
  const backTarget = useRef(null);
  const booted = useRef(false);
  const readyKey = useRef(-1);

  const [loc, setLoc] = useState(() => {
    const st = history.state || {};
    depth.current = st.d || 0;
    entry.current = st.k || newKey();
    if (!history.state) history.replaceState({ d: 0, k: entry.current }, '');
    return { ...readLoc(), key: 0, dir: 'fwd', restore: false, entry: entry.current };
  });
  const locRef = useRef(loc);
  locRef.current = loc;

  const saveScroll = () => { scrolls.current[entry.current] = window.scrollY; };

  // Показати нову сторінку (нова сторінка = новий key, React створить її заново)
  const show = useCallback((extra) => {
    entry.current = extra.entry;
    backTarget.current = null;
    seq.current += 1;
    setLoc({ ...readLoc(), key: seq.current, ...extra });
  }, []);

  const navigate = useCallback((url, opts = {}) => {
    saveScroll();
    let k = entry.current;
    if (opts.replace) history.replaceState({ d: depth.current, k }, '', url);
    else if (url !== location.pathname + location.search) {
      depth.current += 1;
      k = newKey();
      history.pushState({ d: depth.current, k }, '', url);
    }
    show({ dir: opts.dir || 'fwd', restore: false, entry: k });
  }, [show]);

  // Змінити адресу без перезавантаження сторінки (фільтри каталогу, колір товару)
  const pushUrl = useCallback((url) => {
    if (url === location.pathname + location.search) return;
    saveScroll();
    depth.current += 1;
    entry.current = newKey();
    history.pushState({ d: depth.current, k: entry.current }, '', url);
    setLoc((l) => ({ ...l, ...readLoc(), entry: entry.current }));
  }, []);

  const setUrl = useCallback((url) => {
    if (url === location.pathname + location.search) return;
    history.replaceState({ d: depth.current, k: entry.current }, '', url);
    setLoc((l) => ({ ...l, ...readLoc() }));
  }, []);

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const onPop = (e) => {
      saveScroll();
      const st = e.state || {};
      const d = st.d || 0;
      const dir = d < depth.current ? 'back' : 'fwd';
      depth.current = d;
      show({ dir, restore: true, entry: st.k || newKey() });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [show]);

  const route = useMemo(() => parseRoute(loc.path, loc.search), [loc.path, loc.search]);
  const routeRef = useRef(route);
  routeRef.current = route;

  const goBack = useCallback(() => {
    if (routeRef.current.name === 'home') return;
    saveScroll();
    if (depth.current > 0) { history.back(); return; }
    navigate(backTarget.current || parentUrl(routeRef.current), { replace: true, dir: 'back' });
  }, [navigate]);

  // Сторінка завантажила дані: запускаємо анімацію, повертаємо прокрутку, віддаємо фокус
  const onReady = useCallback(() => {
    const l = locRef.current;
    if (readyKey.current === l.key) return; // одна сторінка може позначитись готовою кілька разів
    readyKey.current = l.key;
    animateIn(l.dir);
    window.scrollTo(0, l.restore ? scrolls.current[l.entry] || 0 : 0);
    if (booted.current) {
      const v = document.getElementById('view');
      if (v) v.focus({ preventScroll: true });
    }
    booted.current = true;
  }, []);

  const setBackTarget = useCallback((url) => { backTarget.current = url; }, []);
  const canGoBack = () => depth.current > 0;

  const value = useMemo(
    () => ({ loc, route, navigate, pushUrl, setUrl, goBack, onReady, setBackTarget, canGoBack }),
    [loc, route, navigate, pushUrl, setUrl, goBack, onReady, setBackTarget],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// Кожна сторінка викликає це, коли дані готові: рівно один раз за життя сторінки
export function useReady(ready) {
  const { onReady } = useRouter();
  const done = useRef(false);
  useEffect(() => {
    if (ready && !done.current) {
      done.current = true;
      onReady();
    }
  }, [ready, onReady]);
}

// Внутрішнє посилання: звичайне <a href>, але без перезавантаження сторінки
export function Link({ to, o, onClick, ref, ...rest }) {
  const { navigate } = useRouter();
  const url = href(to, o);
  const handle = (e) => {
    if (onClick) onClick(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(url);
  };
  return <a ref={ref} href={url} onClick={handle} {...rest} />;
}

export function useTitle(t, site = 'Eurovizok') {
  useEffect(() => {
    document.title = t ? t + ' — ' + site : site + ' — коляски, ліжечка й автокрісла з доставкою по Україні та за кордон';
  }, [t, site]);
}
