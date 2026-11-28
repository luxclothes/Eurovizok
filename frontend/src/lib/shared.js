/*
 * Спільна перевірка полів замовлення й форматування.
 * Працює і в браузері (window.KW), і на сервері (require),
 * тому форма й сервер завжди рахують однаково.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KW = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Українські (А-Щ, Ь, Ю, Я, Є, І, Ї, Ґ) та англійські літери. Російські ы, э, ъ, ё не входять.
  var L = 'A-Za-zА-ЩЬЮЯЄІЇҐа-щьюяєіїґ';
  var APOS = '\\u0027\\u2019\\u02BC'; // ' ’ ʼ
  // Слово: літери, всередині можуть бути дефіс або апостроф (Іванова-Петренко, Об’єднана, O'Brien).
  var WORD_RE = new RegExp('^[' + L + ']+(?:[' + APOS + '\\-][' + L + ']+)*$');
  var NAME_CHARS_RE = new RegExp('^[' + L + APOS + '\\- ]+$');
  var LETTER_RE = new RegExp('[' + L + ']', 'g');

  var str = function (v) { return String(v == null ? '' : v); };
  var squash = function (v) { return str(v).replace(/\s+/g, ' ').trim(); };

  // «шевченко» або «ШЕВЧЕНКО» -> «Шевченко». Змішаний регістр (McDonald) не чіпаємо.
  function fixCase(w) {
    if (w !== w.toLowerCase() && w !== w.toUpperCase()) return w;
    return w.toLowerCase().replace(/(^|-)(.)/g, function (m, sep, ch) { return sep + ch.toUpperCase(); });
  }

  var FIO_EXAMPLE = 'Коваленко Олена Ігорівна';

  // ПІБ: прізвище та ім’я обов’язково, по батькові за бажанням (2–4 слова).
  function validateFullName(raw) {
    var v = squash(raw);
    if (!v) return { ok: false, error: 'Вкажіть прізвище, ім’я та по батькові' };
    if (/^[\d\s]+$/.test(v)) return { ok: false, error: 'ПІБ не може складатися з цифр' };
    if (v.length > 60) return { ok: false, error: 'Задовго: максимум 60 символів' };
    if (!NAME_CHARS_RE.test(v)) {
      if (/\d/.test(v)) return { ok: false, error: 'ПІБ не може містити цифри' };
      if (v.indexOf('.') !== -1) return { ok: false, error: 'Без ініціалів і крапок: напишіть ім’я та по батькові повністю' };
      return { ok: false, error: 'Лише українські або англійські літери. Наприклад: ' + FIO_EXAMPLE };
    }
    var words = v.split(' ');
    if (words.length < 2) return { ok: false, error: 'Вкажіть і прізвище, і ім’я. Наприклад: ' + FIO_EXAMPLE };
    if (words.length > 4) return { ok: false, error: 'Забагато слів: потрібні прізвище, ім’я та по батькові' };
    for (var i = 0; i < words.length; i++) {
      if (!WORD_RE.test(words[i])) return { ok: false, error: 'Дефіс чи апостроф має стояти всередині слова' };
      if ((words[i].match(LETTER_RE) || []).length < 2) {
        return { ok: false, error: 'Без ініціалів: напишіть ім’я та по батькові повністю' };
      }
    }
    return { ok: true, value: words.map(fixCase).join(' ') };
  }

  // Коди мобільних операторів України (дві цифри після 0).
  // Київстар: 39, 67, 68, 77, 96, 97, 98. Vodafone: 50, 66, 75, 95, 99.
  // lifecell: 63, 73, 93. Інтертелеком, 3Mob та ін.: 89, 91, 92, 94.
  var OPERATOR_CODES = ['39', '50', '63', '66', '67', '68', '73', '75', '77', '89', '91', '92', '93', '94', '95', '96', '97', '98', '99'];

  // Приводить запис номера до 9 цифр після +380 (може бути неповним).
  // 0671234567, 671234567, +380671234567, 380671234567, 80671234567, (067) 123-45-67.
  function nationalDigits(raw) {
    var d = str(raw).replace(/\D/g, '');
    if (d.indexOf('380') === 0) return d.slice(3);
    if (d.length >= 11 && d.indexOf('80') === 0) return d.slice(2);
    if (d.charAt(0) === '0') return d.slice(1);
    return d;
  }

  function formatNational(n) {
    var p = [n.slice(0, 2), n.slice(2, 5), n.slice(5, 7), n.slice(7, 9)];
    return p.filter(Boolean).join(' ');
  }

  function validatePhone(raw) {
    var s = str(raw).trim();
    if (!s) return { ok: false, error: 'Вкажіть номер телефону' };
    if (/[^\d\s()+\-.]/.test(s)) return { ok: false, error: 'Номер може містити лише цифри' };
    var n = nationalDigits(s);
    if (!n) return { ok: false, error: 'Вкажіть номер телефону' };
    if (n.length < 9) return { ok: false, error: 'Номер неповний: потрібно 9 цифр після +380' };
    if (n.length > 9) return { ok: false, error: 'Забагато цифр: потрібно 9 цифр після +380' };
    if (OPERATOR_CODES.indexOf(n.slice(0, 2)) === -1) {
      return { ok: false, error: 'Невідомий код оператора. Приклад: 50 211 02 21' };
    }
    return { ok: true, value: '+380' + n, national: n, pretty: '+380 ' + formatNational(n) };
  }

  // Населений пункт: Київ, Кам’янець-Подільський, смт. Гостомель, с. Петрівка (Київська обл.)
  var CITY_RE = new RegExp('^[' + L + APOS + '\\-.,() ]+$');
  function validateCity(raw) {
    var v = squash(raw);
    if (!v) return { ok: false, error: 'Вкажіть місто або село' };
    if (v.length > 80) return { ok: false, error: 'Задовго: максимум 80 символів' };
    if (!CITY_RE.test(v) || (v.match(LETTER_RE) || []).length < 2) {
      return { ok: false, error: 'Назва населеного пункту літерами. Наприклад: Київ' };
    }
    // «біла церква» -> «Біла Церква»; написане з великої чи зі скороченням (с., смт.) лишаємо як є
    if (v === v.toLowerCase() && v.indexOf('.') === -1) v = v.split(' ').map(fixCase).join(' ');
    return { ok: true, value: v };
  }

  // Куди саме: номер відділення / поштомату або поштовий індекс Укрпошти.
  var POINT = {
    branch: { label: 'Номер відділення', placeholder: 'Наприклад: 12', short: 'відділення №' },
    locker: { label: 'Номер поштомату', placeholder: 'Наприклад: 5321', short: 'поштомат №' },
    index: { label: 'Поштовий індекс', placeholder: 'Наприклад: 01001', short: 'індекс ' },
    abroad: { label: 'Країна, адреса й індекс', placeholder: 'Наприклад: Польща, ul. Prosta 12/4, 00-850', short: 'адреса: ' },
  };
  function validatePoint(kind, raw) {
    if (kind === 'abroad') {
      var a = squash(raw);
      if (!a) return { ok: false, error: 'Вкажіть країну, вулицю, будинок та індекс' };
      if (a.length < 8 || !/\d/.test(a) || (a.match(LETTER_RE) || []).length < 4) return { ok: false, error: 'Потрібні країна, вулиця, номер будинку та індекс. ' + POINT.abroad.placeholder };
      if (a.length > 120) return { ok: false, error: 'Задовго: максимум 120 символів' };
      return { ok: true, value: a };
    }
    var v = str(raw).replace(/[\s№#]/g, '');
    if (kind === 'index') {
      if (!v) return { ok: false, error: 'Вкажіть поштовий індекс' };
      if (!/^\d{5}$/.test(v)) return { ok: false, error: 'Індекс має 5 цифр. Наприклад: 01001' };
      return { ok: true, value: v };
    }
    if (kind !== 'branch' && kind !== 'locker') return { ok: false, error: 'Оберіть спосіб доставки' };
    var what = kind === 'locker' ? 'поштомату' : 'відділення';
    if (!v) return { ok: false, error: 'Вкажіть номер ' + what };
    if (!/^\d{1,5}$/.test(v) || Number(v) === 0) {
      return { ok: false, error: 'Номер ' + what + ' цифрами. ' + POINT[kind].placeholder };
    }
    return { ok: true, value: String(Number(v)) };
  }

  function validateComment(raw) {
    var v = str(raw).replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').replace(/\n{3,}/g, '\n\n').trim();
    if (v.length > 300) return { ok: false, error: 'Коментар задовгий: максимум 300 символів' };
    return { ok: true, value: v };
  }

  // 2899 -> «2 899» (нерозривний пробіл, щоб ціна не переносилась)
  function price(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function pointText(kind, value) {
    return (POINT[kind] ? POINT[kind].short : '') + value;
  }

  // ---------- Каталог: однаково працює на сервері й у демо ----------
  function findById(list, id) {
    for (var i = 0; i < (list || []).length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  var inStock = function (m) { return m.colors.some(function (c) { return c.stock !== false; }); };

  // Скільки годин станція (Вт·год) протягне навантаження (Вт). 85 % — втрати інвертора.
  function runtime(wh, watts) {
    if (!wh || !watts) return 0;
    return (wh * 0.85) / watts;
  }
  function hoursText(h) {
    if (!h) return '';
    if (h >= 48) return Math.round(h / 24) + ' дн';
    var hh = Math.floor(h), mm = Math.round((h - hh) * 60 / 10) * 10;
    if (mm === 60) { hh += 1; mm = 0; }
    if (!hh) return mm + ' хв';
    return hh + ' год' + (mm ? ' ' + mm + ' хв' : '');
  }

  // Коротка картка для каталогу (без опису й характеристик)
  function summary(m) {
    return {
      id: m.id, name: m.name, sku: m.sku, category: m.category, price: m.price,
      oldPrice: m.oldPrice || null, isNew: Boolean(m.isNew), kind: m.kind, age: m.age || '', weight: m.weight || '', uses: m.uses || [], inStock: inStock(m),
      colors: m.colors.map(function (c) {
        return { id: c.id, name: c.name, swatch: c.swatch, palette: c.palette, stock: c.stock !== false, image: (c.images && c.images[0]) || null };
      }),
    };
  }

  var norm = function (s) { return str(s).toLowerCase().replace(/[’ʼ]/g, "'").replace(/\s+/g, ' ').trim(); };

  var SORTS = ['popular', 'price-asc', 'price-desc', 'new'];

  // Фільтри, пошук, сортування й сторінки. p = { cat, use, q, sort, sale, page, per }
  function queryProducts(catalog, p) {
    p = p || {};
    var list = catalog.models.slice();
    var cat = findById(catalog.categories, p.cat) ? p.cat : '';
    if (cat) list = list.filter(function (m) { return m.category === cat; });
    var use = findById(catalog.uses, p.use) ? p.use : '';
    if (use) list = list.filter(function (m) { return (m.uses || []).indexOf(use) !== -1; });
    var sale = p.sale === true || p.sale === '1' || p.sale === 1;
    if (sale) list = list.filter(function (m) { return m.oldPrice && m.oldPrice > m.price; });
    var q = norm(p.q).slice(0, 60);
    if (q) {
      list = list.filter(function (m) {
        var c = findById(catalog.categories, m.category);
        var uses = (m.uses || []).map(function (u) { var x = findById(catalog.uses, u); return x ? x.name : ''; });
        var hay = norm([m.name, m.sku, c ? c.name : ''].concat(uses, m.colors.map(function (x) { return x.name; }), (m.details || []).map(function (d) { return d.value; })).join(' '));
        return q.split(' ').every(function (w) { return hay.indexOf(w) !== -1; });
      });
    }
    var sort = SORTS.indexOf(p.sort) !== -1 ? p.sort : 'popular';
    var order = catalog.models.map(function (m) { return m.id; });
    var pos = function (m) { return order.indexOf(m.id); };
    list.sort(function (a, b) {
      if (sort === 'price-asc') return a.price - b.price || pos(a) - pos(b);
      if (sort === 'price-desc') return b.price - a.price || pos(a) - pos(b);
      if (sort === 'new') return (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || pos(a) - pos(b);
      return (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || pos(a) - pos(b);
    });
    var per = Math.min(Math.max(parseInt(p.per, 10) || (catalog.shop && catalog.shop.perPage) || 12, 1), 48);
    var total = list.length;
    var pages = Math.max(1, Math.ceil(total / per));
    var page = Math.min(Math.max(parseInt(p.page, 10) || 1, 1), pages);
    return {
      items: list.slice((page - 1) * per, page * per).map(summary),
      total: total, page: page, pages: pages, per: per,
      query: { cat: cat, use: use, q: q, sort: sort, sale: sale },
    };
  }

  // Повна сторінка товару + схожі моделі з тієї ж категорії
  function productDetail(catalog, id) {
    var m = findById(catalog.models, id);
    if (!m) return null;
    var related = catalog.models.filter(function (x) { return x.category === m.category && x.id !== m.id; }).slice(0, 4);
    return { product: m, related: related.map(summary) };
  }

  function metaOf(catalog) {
    var onSale = catalog.models.filter(function (m) { return m.oldPrice && m.oldPrice > m.price; });
    return {
      shop: catalog.shop,
      categories: catalog.categories.map(function (c) {
        var ms = catalog.models.filter(function (m) { return m.category === c.id; });
        return { id: c.id, name: c.name, count: ms.length, sample: ms.length ? summary(ms[0]) : null };
      }),
      uses: (catalog.uses || []).map(function (u) {
        return { id: u.id, name: u.name, count: catalog.models.filter(function (m) { return (m.uses || []).indexOf(u.id) !== -1; }).length };
      }),
      devices: catalog.devices || [],
      reviews: catalog.reviews || [],
      reviewModels: (catalog.reviews || []).reduce(function (acc, r) {
        var m = findById(catalog.models, r.model);
        if (m) acc[m.id] = { id: m.id, name: m.name };
        return acc;
      }, {}),
      delivery: catalog.delivery,
      total: catalog.models.length,
      hero: findById(catalog.models, catalog.shop && catalog.shop.heroModel) ? summary(findById(catalog.models, catalog.shop.heroModel)) : summary(catalog.models[0]),
      saleCount: onSale.length,
      maxDiscount: onSale.reduce(function (a, m) { return Math.max(a, m.oldPrice - m.price); }, 0),
    };
  }

  return {
    queryProducts: queryProducts,
    productDetail: productDetail,
    metaOf: metaOf,
    summary: summary,
    inStock: inStock,
    runtime: runtime,
    hoursText: hoursText,
    findById: findById,
    validateFullName: validateFullName,
    validatePhone: validatePhone,
    validateCity: validateCity,
    validatePoint: validatePoint,
    validateComment: validateComment,
    nationalDigits: nationalDigits,
    formatNational: formatNational,
    price: price,
    pointText: pointText,
    POINT: POINT,
    FIO_EXAMPLE: FIO_EXAMPLE,
    OPERATOR_CODES: OPERATOR_CODES,
  };
});
