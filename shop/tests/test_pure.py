"""
Тести без бази й без Django: перевірки полів, каталог, замовлення, Telegram.
Python-код порівнюється з еталоном, знятим зі старого shared.js (fixtures/parity.json).

Запуск: python manage.py test shop
        або без Django: python -m unittest shop.tests.test_pure
"""
import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

from shop import catalog as C
from shop import orders as O
from shop import telegram as T
from shop import validators as V

ROOT = Path(__file__).resolve().parents[2]
CATALOG = json.loads((ROOT / 'catalog.json').read_text(encoding='utf-8'))
PARITY = json.loads((Path(__file__).parent / 'fixtures' / 'parity.json').read_text(encoding='utf-8'))


def same(a, b):
    """Порівняння через JSON, щоб None/null і порядок ключів не заважали."""
    return json.dumps(a, sort_keys=True, ensure_ascii=False) == json.dumps(b, sort_keys=True, ensure_ascii=False)


def expect(out):
    """Еталон з JS: {ok, value|error, ...} без зайвих порожніх ключів."""
    return {k: v for k, v in out.items() if v is not None}


class Parity(unittest.TestCase):
    def test_queries(self):
        for case in PARITY['queries']:
            with self.subTest(params=case['params']):
                self.assertTrue(same(C.query_products(CATALOG, case['params']), case['result']))

    def test_details(self):
        for case in PARITY['details']:
            with self.subTest(id=case['id']):
                self.assertTrue(same(C.product_detail(CATALOG, case['id']), case['result']))
        self.assertIsNone(C.product_detail(CATALOG, 'no-such'))

    def test_meta(self):
        self.assertTrue(same(C.meta_of(CATALOG), PARITY['meta']))

    def test_phone(self):
        for c in PARITY['phones']:
            with self.subTest(i=c['in']):
                self.assertTrue(same(V.validate_phone(c['in']), expect(c['out'])))

    def test_names(self):
        for c in PARITY['names']:
            with self.subTest(i=c['in']):
                self.assertTrue(same(V.validate_full_name(c['in']), expect(c['out'])))

    def test_cities(self):
        for c in PARITY['cities']:
            with self.subTest(i=c['in']):
                self.assertTrue(same(V.validate_city(c['in']), expect(c['out'])))

    def test_points(self):
        for c in PARITY['points']:
            with self.subTest(i=c['in']):
                self.assertTrue(same(V.validate_point(*c['in']), expect(c['out'])))

    def test_comments(self):
        for c in PARITY['comments']:
            with self.subTest(i=c['in'][:20]):
                self.assertTrue(same(V.validate_comment(c['in']), expect(c['out'])))

    def test_price(self):
        for c in PARITY['prices']:
            self.assertEqual(V.price(c['in']), c['out'])


def good_body(**over):
    body = {'model': 'bambi-3in1', 'color': 'mint', 'qty': 2, 'delivery': 'np_branch', 'city': 'Київ', 'point': '12',
            'fullName': 'Коваленко Олена Ігорівна', 'phone': '0671234567', 'comment': '', 'rid': 'abcdef12-3456'}
    body.update(over)
    return body


class OrderRules(unittest.TestCase):
    def test_ok(self):
        fields, o = O.validate_order(good_body(), CATALOG)
        self.assertEqual(fields, {})
        self.assertEqual(o['total'], 18900 * 2)  # ціна береться з каталогу
        self.assertEqual(o['phone'], '+380671234567')
        self.assertTrue(o['id'].startswith('EV-') and len(o['id']) == 9)
        self.assertEqual(o['rid'], 'abcdef12-3456')

    def test_price_from_browser_ignored(self):
        _, o = O.validate_order(good_body(price=1, total=1), CATALOG)
        self.assertEqual(o['price'], 18900)

    def test_bad_fields(self):
        cases = [
            ({'model': 'x'}, 'model'), ({'color': 'zzz'}, 'color'), ({'qty': 0}, 'qty'), ({'qty': 11}, 'qty'),
            ({'qty': '2'}, 'qty'), ({'qty': True}, 'qty'), ({'qty': 1.5}, 'qty'), ({'delivery': 'x'}, 'delivery'),
            ({'city': ''}, 'city'), ({'point': 'abc'}, 'point'), ({'fullName': 'Іван'}, 'fullName'),
            ({'phone': '123'}, 'phone'), ({'comment': 'x' * 301}, 'comment'),
        ]
        for patch, key in cases:
            with self.subTest(patch=patch):
                fields, o = O.validate_order(good_body(**patch), CATALOG)
                self.assertIn(key, fields)
                self.assertIsNone(o)

    def test_abroad_needs_address(self):
        fields, _ = O.validate_order(good_body(delivery='abroad', point='12'), CATALOG)
        self.assertIn('point', fields)
        fields, o = O.validate_order(good_body(delivery='abroad', point='Польща, ul. Prosta 12/4, 00-850'), CATALOG)
        self.assertEqual(fields, {})
        self.assertIn('Польща', o['pointValue'])

    def test_out_of_stock_color(self):
        cat = json.loads(json.dumps(CATALOG))
        for m in cat['models']:
            if m['id'] == 'bambi-3in1':
                for c in m['colors']:
                    if c['id'] == 'mint':
                        c['stock'] = False
        fields, _ = O.validate_order(good_body(), cat)
        self.assertIn('color', fields)

    def test_rid_cleaning(self):
        self.assertIsNone(O.clean_rid('short'))
        self.assertIsNone(O.clean_rid(123))
        self.assertIsNone(O.clean_rid('bad rid with spaces!'))
        self.assertEqual(O.clean_rid('abcdef12-3456'), 'abcdef12-3456')

    def test_message_escapes_html(self):
        _, o = O.validate_order(good_body(comment='<b>hack</b> & "q"'), CATALOG)
        text = O.build_message(o, 'Euro<vizok')
        self.assertIn('&lt;b&gt;hack&lt;/b&gt; &amp; &quot;q&quot;', text)
        self.assertIn('Euro&lt;vizok', text)
        self.assertIn('+380671234567', text)
        self.assertIn(o['id'], text)

    def test_public_order_has_no_internal_fields(self):
        _, o = O.validate_order(good_body(), CATALOG)
        pub = O.public_order(o)
        self.assertNotIn('rid', pub)
        self.assertNotIn('comment', pub)
        self.assertEqual(pub['total'], o['total'])


class FakeTelegram(BaseHTTPRequestHandler):
    calls = []
    plan = []  # відповіді по черзі: (код, тіло)

    def do_POST(self):
        n = int(self.headers.get('Content-Length', 0))
        body = json.loads(self.rfile.read(n).decode('utf-8'))
        FakeTelegram.calls.append((self.path, body))
        code, payload = FakeTelegram.plan.pop(0) if FakeTelegram.plan else (200, {'ok': True, 'result': {}})
        raw = json.dumps(payload).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def log_message(self, *a):
        pass


class TelegramClient(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = HTTPServer(('127.0.0.1', 0), FakeTelegram)
        cls.base = f'http://127.0.0.1:{cls.srv.server_port}'
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def setUp(self):
        FakeTelegram.calls = []
        FakeTelegram.plan = []

    def test_sends_html_to_chat(self):
        T.send_message('<b>hi</b>', 'TOKEN', '42', self.base, retry_delay=0)
        path, body = FakeTelegram.calls[0]
        self.assertEqual(path, '/botTOKEN/sendMessage')
        self.assertEqual(body['chat_id'], '42')
        self.assertEqual(body['parse_mode'], 'HTML')

    def test_retries_once_on_5xx(self):
        FakeTelegram.plan = [(502, {'ok': False, 'description': 'bad gateway'}), (200, {'ok': True, 'result': {}})]
        T.send_message('x', 'TOKEN', '42', self.base, retry_delay=0)
        self.assertEqual(len(FakeTelegram.calls), 2)

    def test_no_retry_on_4xx_and_token_is_hidden(self):
        FakeTelegram.plan = [(401, {'ok': False, 'description': 'Unauthorized TOKEN'})]
        with self.assertRaises(T.TelegramError) as cm:
            T.send_message('x', 'TOKEN', '42', self.base, retry_delay=0)
        self.assertEqual(cm.exception.status, 401)
        self.assertEqual(cm.exception.kind, 'api')
        self.assertNotIn('TOKEN', str(cm.exception))
        self.assertEqual(len(FakeTelegram.calls), 1)

    def test_network_error(self):
        with self.assertRaises(T.TelegramError) as cm:
            T.send_message('x', 'TOKEN', '42', 'http://127.0.0.1:1', timeout=1, retry_delay=0)
        self.assertEqual(cm.exception.kind, 'network')
        self.assertNotIn('TOKEN', str(cm.exception))


if __name__ == '__main__':
    unittest.main()
