// Дрібні спільні функції: ціни, множина, адреси, сховище сесії.
import KW from './shared.js';
import './baby.js'; // малює товари в SVG: кладе window.KWDevice

export const K = KW;
export const draw = window.KWDevice;

export const reduced = () => Boolean(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

const HEX = /^#[0-9a-f]{3,8}$/i;
export const hex = (c) => (HEX.test(c) ? c : '#cccccc');
export const swatchBg = (sw) => 'linear-gradient(135deg,' + hex(sw && sw[0]) + ' 50%,' + hex(sw && (sw[1] || sw[0])) + ' 50%)';
export const isSale = (p) => Boolean(p.oldPrice && p.oldPrice > p.price);
export const hasStock = (c) => c.stock !== false;

export function plural(n, one, few, many) {
  const a = n % 10, b = n % 100;
  return n + ' ' + (a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many);
}

export const keySpec = (p) => [p.age, p.weight].filter(Boolean).join(' · ');
export const catName = (meta, id) => (meta.categories.find((c) => c.id === id) || {}).name || '';
export const useName = (meta, id) => (meta.uses.find((u) => u.id === id) || {}).name || '';

// Сховище сесії: вибраний товар і заповнена форма переживають оновлення сторінки
export const store = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* сховище недоступне */ } },
};

export function newRid() {
  try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* небезпечний контекст */ }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
}

// Стан, спільний для кількох місць: ідентифікатор спроби оформлення й прапорець «надсилаємо»
export const ui = { rid: newRid(), sending: false };

export function qs(q) {
  const sp = new URLSearchParams();
  if (q.cat) sp.set('cat', q.cat);
  if (q.use) sp.set('use', q.use);
  if (q.q) sp.set('q', q.q);
  if (q.sort && q.sort !== 'popular') sp.set('sort', q.sort);
  if (q.sale) sp.set('sale', '1');
  if (q.page && Number(q.page) > 1) sp.set('page', q.page);
  const s = sp.toString();
  return s ? '?' + s : '';
}

export function href(name, o) {
  o = o || {};
  if (name === 'home') return '/';
  if (name === 'catalog') return '/catalog' + qs(o.q || {});
  if (name === 'product') return '/p/' + o.id + (o.color ? '?color=' + encodeURIComponent(o.color) : '');
  return '/' + name;
}

export async function api(url, opts) {
  opts = opts || {};
  const init = { method: opts.method || 'GET', headers: {} };
  if (window.AbortSignal && AbortSignal.timeout) init.signal = AbortSignal.timeout(opts.timeout || 15000);
  if (opts.body) {
    init.headers['content-type'] = 'application/json';
    init.body = JSON.stringify(opts.body);
  }
  const res = await fetch(url, init);
  let data = {};
  try { data = await res.json(); } catch (e) { /* не JSON */ }
  return { status: res.status, ok: res.ok, data };
}
