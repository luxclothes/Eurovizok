// Знімає «еталонні» відповіді з shared.js (на ньому працював Node-сервер), щоб Python-порт
// каталогу й перевірок можна було порівняти з ними: node scripts/make_parity_fixture.js
const fs = require('fs');
const path = require('path');
const KW = require('../frontend/src/lib/shared.js');
const root = path.join(__dirname, '..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'catalog.json'), 'utf8'));

const queries = [
  {}, { cat: 'strollers' }, { cat: 'nope' }, { use: 'newborn' }, { use: 'y3', sort: 'price-asc' },
  { sale: '1' }, { sale: '1', sort: 'price-desc' }, { sort: 'new' }, { q: 'сірий' }, { q: 'Коляска 3в1' },
  { q: 'isofix' }, { q: 'EV-10' }, { q: '  ліжечко   білий ' }, { q: 'zzzz' }, { page: '2' }, { page: '99' },
  { page: 'abc' }, { per: '5', page: '2' }, { per: '1000' }, { per: '0' }, { cat: 'cribs', use: 'newborn', sort: 'price-desc' },
  { sort: 'bogus' }, { q: 'м’ятний' }, { q: "м'ятний" }, { per: '8', sort: 'popular' },
];
const out = {
  queries: queries.map((p) => ({ params: p, result: KW.queryProducts(catalog, p) })),
  details: catalog.models.map((m) => ({ id: m.id, result: KW.productDetail(catalog, m.id) })),
  missing: KW.productDetail(catalog, 'no-such'),
  meta: KW.metaOf(catalog),
  phones: ['0671234567', '+380671234567', '380671234567', '80671234567', '(067) 123-45-67', '671234567', '067 123 45', '0671234567890',
    '0121234567', 'abc', '', '+38 (050) 211-02-21', '067-1234-567', '0 67 123 45 67'].map((s) => ({ in: s, out: KW.validatePhone(s) })),
  names: ['Коваленко Олена Ігорівна', 'шевченко тарас', 'ШЕВЧЕНКО ТАРАС', 'McDonald John', 'Іванова-Петренко Оксана', 'Об’єднана Марія',
    'Іван', 'І. Петренко', 'Петренко 2', 'Ёлкин Иван', 'Shevchenko Stanislav', 'a b', 'Один Два Три Чотири П’ять', '   Коваленко   Олена  ', '',
    'Петренко-', "O'Brien Pat", '1234'].map((s) => ({ in: s, out: KW.validateFullName(s) })),
  cities: ['Київ', 'біла церква', 'смт. Гостомель', 'Кам’янець-Подільський', 'К', 'Київ1', '', 'с. Петрівка (Київська обл.)', 'Kyiv'].map((s) => ({ in: s, out: KW.validateCity(s) })),
  points: [['branch', '12'], ['branch', '№ 12'], ['branch', '0'], ['branch', 'abc'], ['branch', '123456'], ['locker', '5321'], ['index', '01001'], ['index', '1001'],
    ['abroad', 'Польща, ul. Prosta 12/4, 00-850'], ['abroad', 'Польща'], ['abroad', ''], ['x', '1'], ['branch', '007']].map((a) => ({ in: a, out: KW.validatePoint(a[0], a[1]) })),
  comments: ['', ' привіт ', 'a\n\n\n\nb', 'x'.repeat(301), 'x'.repeat(300), 'a\u0001b'].map((s) => ({ in: s, out: KW.validateComment(s) })),
  prices: [0, 5, 999, 1000, 2899, 18900, 1234567].map((n) => ({ in: n, out: KW.price(n) })),
};
fs.writeFileSync(path.join(root, 'shop/tests/fixtures/parity.json'), JSON.stringify(out, null, 1));
console.log('queries:', out.queries.length, 'details:', out.details.length);
