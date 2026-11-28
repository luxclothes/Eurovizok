import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useReady, useRouter, useTitle } from '../router.jsx';
import { Art, Crumbs } from '../components/bits.jsx';
import { Rv } from '../components/Rv.jsx';
import { animateIn } from '../router.jsx';
import { K, api, newRid, store, ui } from '../lib/util.js';
import { useShop } from '../shop.jsx';

const FIELD_IDS = ['city', 'point', 'fio', 'phone', 'comment'];
const API_FIELD = { city: 'city', point: 'point', fullName: 'fio', phone: 'phone', comment: 'comment' };

// Сердечка в кольорах магазину розлітаються від галочки
function Burst() {
  const colors = ['#f45b9a', '#ffc94d', '#9b87f5', '#7fd3bd'];
  const items = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (i % 2) * 0.2;
    const dist = 62 + (i % 3) * 22;
    items.push(
      <i key={i} style={{
        '--x': Math.round(Math.cos(a) * dist) + 'px', '--y': Math.round(Math.sin(a) * dist) + 'px', '--r': (i % 2 ? 160 : -140) + 'deg',
        '--c': colors[i % 4], '--s': 14 + (i % 3) * 5 + 'px', '--d': 180 + (i % 4) * 40 + 'ms',
      }}>♥</i>,
    );
  }
  return <span className="burst" aria-hidden="true">{items}</span>;
}

function Success({ o }) {
  const ref = useRef(null);
  useTitle('Замовлення прийнято');
  useEffect(() => {
    animateIn('fwd');
    window.scrollTo(0, 0);
    if (ref.current) ref.current.focus({ preventScroll: true });
  }, []);
  const phone = '+380 ' + K.formatNational(o.phone.slice(4));
  return (
    <div className="wrap page">
      <div className="ok" id="ok" tabIndex={-1} ref={ref}>
        <div className="ck-wrap">
          <svg className="ck" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" /><path d="M19 33l9 9 17-19" /></svg>
          <Burst />
        </div>
        <h1>Замовлення прийнято</h1>
        <p className="mono">№ {o.id}</p>
        <dl>
          <div><dt>Товар</dt><dd>{o.model}, {o.color}, {o.qty || 1} шт.</dd></div>
          <div><dt>Доставка</dt><dd>{o.delivery}, {K.pointText(o.point, o.pointValue)}, {o.city}</dd></div>
          <div><dt>Отримувач</dt><dd>{o.fullName}</dd></div>
          <div><dt>До сплати</dt><dd>{K.price(o.total || o.price)} грн + доставка</dd></div>
        </dl>
        <p>Менеджер зателефонує на {phone}, підтвердить наявність і відправить замовлення.</p>
        <p className="cta" style={{ justifyContent: 'center', margin: 0 }}>
          <Link className="btn btn-lime" to="catalog">До каталогу</Link>
          <Link className="btn btn-ghost" to="home">На головну</Link>
        </p>
      </div>
    </div>
  );
}

function Field({ id, label, hint, error, children }) {
  return (
    <div className="field">
      {label}
      {children}
      {hint}
      <p className="ferr" id={id + '-err'}>{error || ''}</p>
    </div>
  );
}

export default function Order() {
  const { meta, setOrdersEnabled } = useShop();
  const item = useMemo(() => store.get('ev_item'), []);
  useTitle('Оформлення замовлення');
  useReady(true);

  if (!item) {
    return (
      <div className="wrap page">
        <Crumbs list={[{ t: 'Головна', to: 'home' }, { t: 'Оформлення' }]} />
        <h1>Оформлення замовлення</h1>
        <div className="empty">
          <p>Ви ще не обрали товар. Відкрийте його в каталозі й натисніть «Оформити замовлення».</p>
          <Link className="btn btn-red" to="catalog">До каталогу</Link>
        </div>
      </div>
    );
  }
  return <OrderForm item={item} meta={meta} setOrdersEnabled={setOrdersEnabled} />;
}

function OrderForm({ item: it, meta, setOrdersEnabled }) {
  const saved = useMemo(() => store.get('ev_form') || {}, []);
  const [deliv, setDeliv] = useState(meta.delivery.some((d) => d.id === saved.deliv) ? saved.deliv : meta.delivery[0].id);
  const [v, setV] = useState({ city: saved.city || '', point: saved.point || '', fio: saved.fio || '', phone: saved.phone || '', comment: '' });
  const [err, setErr] = useState({});
  const [formErr, setFormErr] = useState(null); // {text} або {html: «повернутися до товару»}
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(null);
  const touched = useRef({});
  const { navigate } = useRouter();

  const d = meta.delivery.find((x) => x.id === deliv) || meta.delivery[0];
  const pt = K.POINT[d.point];
  const far = d.point === 'abroad';
  const total = it.price * (it.qty || 1);

  // Заповнене лишається, якщо оновити сторінку
  useEffect(() => {
    store.set('ev_form', { city: v.city, point: v.point, fio: v.fio, phone: v.phone, deliv });
  }, [v, deliv]);

  const rules = (kind) => ({
    city: (x) => K.validateCity(x.city),
    point: (x) => K.validatePoint(kind, x.point),
    fio: (x) => K.validateFullName(x.fio),
    phone: (x) => K.validatePhone(x.phone),
    comment: (x) => K.validateComment(x.comment),
  });
  const check = (field, values, kind, show) => {
    const r = rules(kind || d.point)[field](values || v);
    if (show) setErr((e) => ({ ...e, [field]: r.ok ? '' : r.error }));
    return r;
  };

  const phoneR = K.validatePhone(v.phone);
  const set = (field, value) => setV((x) => ({ ...x, [field]: value }));

  const onInput = (field) => (e) => {
    const next = { ...v, [field]: e.target.value };
    set(field, e.target.value);
    if (touched.current[field]) check(field, next, null, true);
  };
  const onBlur = (field) => (e) => {
    const val = e.target.value;
    if (!val.trim() && field !== 'comment') return; // порожнє поле не сваримо, поки не натиснули «Оформити»
    touched.current[field] = true;
    const r = check(field, v, null, true);
    if (r.ok && field !== 'comment' && val !== r.value) set(field, r.value); // «шевченко» -> «Шевченко»
  };
  const onPoint = (e) => {
    let val = e.target.value;
    if (!far) val = val.replace(/\D/g, '').slice(0, 5);
    set('point', val);
    if (touched.current.point) check('point', { ...v, point: val }, null, true);
  };
  const onPointBlur = (e) => {
    if (e.target.value) { touched.current.point = true; check('point', v, null, true); }
  };
  const onPhone = (e) => {
    const n = K.nationalDigits(e.target.value).slice(0, 9); // 0671234567 -> 671234567, +380... -> без коду
    set('phone', n);
    if (touched.current.phone) check('phone', { ...v, phone: n }, null, true);
  };
  const onPhoneBlur = (e) => {
    if (e.target.value) { touched.current.phone = true; check('phone', v, null, true); }
  };
  const onDeliv = (id) => {
    const nd = meta.delivery.find((x) => x.id === id);
    let point = v.point;
    if (nd.point === 'index') point = point.replace(/\D/g, '').slice(0, 5);
    setDeliv(id);
    setV((x) => ({ ...x, point }));
    if (touched.current.point && point) check('point', { ...v, point }, nd.point, true);
    else setErr((e) => ({ ...e, point: '' }));
  };

  const focusField = (f) => { const el = document.getElementById(f); if (el) el.focus(); };

  const onFail = (r) => {
    const dd = r.data || {};
    if (r.status === 400 && dd.fields) {
      let focus = null;
      const next = {};
      Object.keys(API_FIELD).forEach((k) => { if (dd.fields[k]) { next[API_FIELD[k]] = dd.fields[k]; if (!focus) focus = API_FIELD[k]; } });
      setErr((e) => ({ ...e, ...next }));
      const other = dd.fields.model || dd.fields.color || dd.fields.qty || dd.fields.delivery;
      if (other) setFormErr({ text: other, back: true });
      else setFormErr({ text: dd.message || 'Перевірте виділені поля' });
      if (focus) setTimeout(() => focusField(focus), 0);
      return;
    }
    if (r.status === 503) setOrdersEnabled(false);
    setFormErr({ text: dd.message || 'Не вдалося надіслати замовлення. Спробуйте ще раз.' });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    setFormErr(null);
    const res = {};
    const errs = {};
    let firstBad = null;
    FIELD_IDS.forEach((f) => {
      touched.current[f] = true;
      res[f] = check(f, v, null, false);
      errs[f] = res[f].ok ? '' : res[f].error;
      if (!res[f].ok && !firstBad) firstBad = f;
    });
    setErr(errs);
    if (firstBad) { setFormErr({ text: 'Перевірте виділені поля' }); focusField(firstBad); return; }
    if (!meta.ordersEnabled) return;
    setSending(true);
    ui.sending = true;
    try {
      const r = await api('/api/orders', {
        method: 'POST',
        timeout: 25000,
        body: {
          model: it.modelId, color: it.colorId, qty: it.qty || 1, delivery: deliv,
          city: res.city.value, point: res.point.value, fullName: res.fio.value, phone: res.phone.value, comment: res.comment.value, rid: ui.rid,
        },
      });
      if ((r.status === 201 || r.status === 200) && r.data && r.data.ok) {
        store.set('ev_item', null);
        ui.rid = newRid();
        setDone(r.data.order);
        return;
      }
      onFail(r);
    } catch (error) {
      setFormErr({ text: 'Немає зв’язку з сервером. Перевірте інтернет і спробуйте ще раз.' });
    } finally {
      setSending(false);
      ui.sending = false;
    }
  };

  if (done) return <Success o={done} />;

  const disabled = !meta.ordersEnabled || sending;
  const sh = meta.shop;

  return (
    <div className="wrap page">
      <Crumbs list={[{ t: 'Головна', to: 'home' }, { t: 'Каталог', to: 'catalog' },
        { t: it.name, to: 'product', o: { id: it.modelId, color: it.colorId } }, { t: 'Оформлення' }]} />
      <h1>Оформлення замовлення</h1>
      <p className="notice" id="notice" role="status" hidden={meta.ordersEnabled}>
        Онлайн-замовлення тимчасово недоступне. Зателефонуйте нам: <a href={'tel:' + sh.phoneHref}>{sh.phone}</a>
      </p>
      <form className="order" id="of" noValidate onSubmit={submit}>
        <div>
          <Rv as="fieldset" className="step">
            <legend><span className="num">01</span>Ваш товар</legend>
            <div className="item">
              <div className="mini"><Art p={{ name: it.name, kind: it.kind }} c={{ name: it.colorName, palette: it.palette, image: it.image }} view="side" /></div>
              <div>
                <b>{it.name}</b>
                <p className="mute small">{it.colorName}{it.spec ? ' · ' + it.spec : ''}</p>
                <p>
                  <strong>{K.price(total)} грн</strong>
                  {it.qty > 1 && <> <span className="mute small">({it.qty} × {K.price(it.price)})</span></>}
                  {' · '}<Link to="product" o={{ id: it.modelId, color: it.colorId }}>Змінити</Link>
                </p>
              </div>
            </div>
          </Rv>

          <Rv as="fieldset" className="step" delay={80}>
            <legend><span className="num">02</span>Доставка</legend>
            <div className="deliv" id="deliv">
              {meta.delivery.map((x) => (
                <label key={x.id} className={'dopt' + (x.id === deliv ? ' on' : '')}>
                  <input type="radio" name="deliv" value={x.id} checked={x.id === deliv} onChange={() => onDeliv(x.id)} />
                  <span className="radio" aria-hidden="true" />
                  <span><b>{x.name}</b><span className="d">{x.detail}</span></span>
                </label>
              ))}
            </div>
            <div className={'row2' + (far ? ' wide' : '')}>
              <Field id="city" label={<label htmlFor="city">Населений пункт</label>} error={err.city}>
                <input id="city" type="text" autoComplete="address-level2" placeholder={far ? 'Наприклад: Варшава' : 'Наприклад: Київ'} maxLength={80}
                  aria-describedby="city-err" aria-invalid={err.city ? 'true' : 'false'} value={v.city} onChange={onInput('city')} onBlur={onBlur('city')} />
              </Field>
              <Field id="point" label={<label htmlFor="point" id="point-label">{pt.label}</label>} error={err.point}>
                <input id="point" type="text" inputMode={far ? 'text' : 'numeric'} autoComplete="off" placeholder={pt.placeholder} maxLength={far ? 120 : 5}
                  aria-describedby="point-err" aria-invalid={err.point ? 'true' : 'false'} value={v.point} onChange={onPoint} onBlur={onPointBlur} />
              </Field>
            </div>
          </Rv>

          <Rv as="fieldset" className="step" delay={160}>
            <legend><span className="num">03</span>Отримувач</legend>
            <Field id="fio" label={<label htmlFor="fio">ПІБ отримувача</label>} error={err.fio}
              hint={<p className="hint" id="fio-hint">Прізвище, ім’я та по батькові, як у паспорті: так посилку віддадуть на пошті. Можна англійськими літерами: Shevchenko Stanislav</p>}>
              <input id="fio" type="text" autoComplete="name" autoCapitalize="words" placeholder={K.FIO_EXAMPLE} maxLength={60}
                aria-describedby="fio-hint fio-err" aria-invalid={err.fio ? 'true' : 'false'} value={v.fio} onChange={onInput('fio')} onBlur={onBlur('fio')} />
            </Field>
            <Field id="phone" label={<label htmlFor="phone">Телефон</label>} error={err.phone}
              hint={<p className={'hint' + (phoneR.ok ? ' good' : '')} id="phone-hint">{phoneR.ok ? 'Номер: ' + phoneR.pretty : '9 цифр після +380. Наприклад: 67 123 45 67'}</p>}>
              <div className={'phone' + (err.phone ? ' bad' : '')} id="phone-box">
                <span className="cc" aria-hidden="true">+380</span>
                <input id="phone" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="67 123 45 67" maxLength={13}
                  aria-describedby="phone-hint phone-err" aria-invalid={err.phone ? 'true' : 'false'} value={v.phone} onChange={onPhone} onBlur={onPhoneBlur} />
              </div>
            </Field>
            <Field id="comment" label={<label htmlFor="comment">Коментар <span className="mute">(необов’язково)</span></label>} error={err.comment}>
              <textarea id="comment" rows={2} maxLength={300} placeholder="Наприклад: зателефонуйте після 18:00"
                aria-describedby="comment-err" aria-invalid={err.comment ? 'true' : 'false'} value={v.comment} onChange={onInput('comment')} onBlur={onBlur('comment')} />
            </Field>
          </Rv>
        </div>

        <Rv as="aside" className="sum" delay={120} aria-labelledby="sum-h">
          <h3 id="sum-h">Ваше замовлення</h3>
          <dl className="sum-list">
            <div><dt>Товар</dt><dd>{it.name}</dd></div>
            <div><dt>Колір</dt><dd>{it.colorName}</dd></div>
            <div><dt>Кількість</dt><dd>{it.qty || 1} шт.</dd></div>
            <div><dt>Доставка</dt><dd id="s-deliv">{d.name + ' ' + d.detail}</dd></div>
          </dl>
          <div className="total"><span>До сплати</span><strong>{K.price(total)} грн</strong></div>
          <p className="small mute">Плюс доставка за тарифами перевізника. Платите при отриманні або на картку після дзвінка.</p>
          <button className="btn btn-lime btn-wide" id="go" type="submit" disabled={disabled} aria-busy={sending || undefined}>
            {sending ? 'Надсилаємо…' : 'Оформити замовлення'}
          </button>
          <p className="err" id="err" role="alert">
            {formErr && formErr.text}
            {formErr && formErr.back && <>. <Link to="product" o={{ id: it.modelId, color: it.colorId }}>Повернутися до товару</Link></>}
          </p>
          <p className="small mute">Менеджер зателефонує, щоб підтвердити наявність, і відправить замовлення.</p>
        </Rv>
      </form>
    </div>
  );
}
