// Дані магазину (категорії, доставка, відгуки…): завантажуються один раз при старті.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './lib/util.js';

const Ctx = createContext(null);
export const useShop = () => useContext(Ctx);

export function ShopProvider({ children }) {
  const [state, setState] = useState({ meta: null, error: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let off = false;
    api('/api/meta')
      .then((r) => {
        if (off) return;
        if (!r.ok || !r.data || !r.data.shop) throw new Error('load');
        setState({ meta: r.data, error: false });
      })
      .catch(() => { if (!off) setState({ meta: null, error: true }); });
    return () => { off = true; };
  }, [attempt]);

  const retry = useCallback(() => { setState({ meta: null, error: false }); setAttempt((n) => n + 1); }, []);
  const setOrdersEnabled = useCallback((v) => setState((s) => (s.meta ? { ...s, meta: { ...s.meta, ordersEnabled: v } } : s)), []);

  return <Ctx.Provider value={{ ...state, retry, setOrdersEnabled }}>{children}</Ctx.Provider>;
}
