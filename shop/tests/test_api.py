"""
Тести сайту разом з базою: python manage.py test shop
Telegram у тестах підмінено, справжніх повідомлень вони не надсилають.
"""
import json
from unittest import mock

from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase, override_settings

from shop import telegram
from shop.models import Order, Product

TG = {'TELEGRAM_BOT_TOKEN': 'TEST-TOKEN', 'TELEGRAM_CHAT_ID': '42'}


def body(**over):
    data = {'model': 'bambi-3in1', 'color': 'mint', 'qty': 2, 'delivery': 'np_branch', 'city': 'Київ', 'point': '12',
            'fullName': 'Коваленко Олена Ігорівна', 'phone': '0671234567', 'comment': 'зателефонуйте після 18:00',
            'rid': 'test-rid-0001'}
    data.update(over)
    return data


class ShopTestCase(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('import_catalog', verbosity=0)

    def setUp(self):
        cache.clear()

    def post(self, data, **extra):
        return self.client.post('/api/orders', data=json.dumps(data), content_type='application/json', **extra)


class CatalogApi(ShopTestCase):
    def test_import_counts(self):
        self.assertEqual(Product.objects.count(), 21)

    def test_meta(self):
        r = self.client.get('/api/meta')
        self.assertEqual(r.status_code, 200)
        d = r.json()
        self.assertEqual(d['total'], 21)
        self.assertEqual(d['shop']['name'], 'Eurovizok')
        self.assertFalse(d['ordersEnabled'])  # токена в тестах немає
        self.assertEqual(d['hero']['id'], 'cloudy-2in1')

    @override_settings(**TG)
    def test_meta_orders_enabled_with_telegram(self):
        self.assertTrue(self.client.get('/api/meta').json()['ordersEnabled'])

    def test_products_filter_and_search(self):
        d = self.client.get('/api/products?cat=strollers').json()
        self.assertTrue(d['total'] > 0)
        self.assertTrue(all(i['category'] == 'strollers' for i in d['items']))
        d = self.client.get('/api/products', {'q': 'bambi'}).json()
        self.assertTrue(any(i['id'] == 'bambi-3in1' for i in d['items']))
        d = self.client.get('/api/products?sort=price-asc&per=100').json()
        prices = [i['price'] for i in d['items']]
        self.assertEqual(prices, sorted(prices))

    def test_product_page_and_404(self):
        r = self.client.get('/api/products/bambi-3in1')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['product']['id'], 'bambi-3in1')
        self.assertEqual(self.client.get('/api/products/nope').status_code, 404)

    def test_admin_change_shows_up_immediately(self):
        Product.objects.filter(pk='bambi-3in1').update(price=100)
        p = Product.objects.get(pk='bambi-3in1')
        p.price = 12345
        p.save()  # save() скидає кеш каталогу
        self.assertEqual(self.client.get('/api/products/bambi-3in1').json()['product']['price'], 12345)

    def test_pages_serve_the_shell(self):
        for url in ('/', '/catalog', '/catalog?cat=strollers', '/p/bambi-3in1', '/order', '/vidguky', '/delivery'):
            r = self.client.get(url)
            self.assertEqual(r.status_code, 200, url)
            self.assertContains(r, 'id="root"')
        self.assertEqual(self.client.get('/nonexistent').status_code, 404)


@override_settings(**TG)
class OrderApi(ShopTestCase):
    @mock.patch('shop.views.telegram.send_message')
    def test_creates_order_and_notifies(self, send):
        r = self.post(body())
        self.assertEqual(r.status_code, 201, r.content)
        o = r.json()['order']
        self.assertEqual(o['total'], 18900 * 2)
        self.assertTrue(o['id'].startswith('EV-'))
        send.assert_called_once()
        text = send.call_args[0][0]
        self.assertIn('Bambi', text)
        self.assertIn('+380671234567', text)
        saved = Order.objects.get(pk=o['id'])
        self.assertEqual(saved.full_name, 'Коваленко Олена Ігорівна')
        self.assertEqual(saved.product_id, 'bambi-3in1')

    @mock.patch('shop.views.telegram.send_message')
    def test_repeat_with_same_rid_is_not_duplicated(self, send):
        first = self.post(body())
        again = self.post(body())
        self.assertEqual(first.status_code, 201)
        self.assertEqual(again.status_code, 200)
        self.assertTrue(again.json()['repeated'])
        self.assertEqual(send.call_count, 1)
        self.assertEqual(Order.objects.count(), 1)

    @mock.patch('shop.views.telegram.send_message')
    def test_validation_errors(self, send):
        r = self.post(body(phone='123', fullName='Іван'))
        self.assertEqual(r.status_code, 400)
        fields = r.json()['fields']
        self.assertIn('phone', fields)
        self.assertIn('fullName', fields)
        send.assert_not_called()
        self.assertEqual(Order.objects.count(), 0)

    @mock.patch('shop.views.telegram.send_message', side_effect=telegram.TelegramError('network', 'timeout'))
    def test_telegram_failure_means_no_order(self, send):
        r = self.post(body())
        self.assertEqual(r.status_code, 502)
        self.assertEqual(Order.objects.count(), 0)
        # після збою ту саму спробу можна повторити
        send.side_effect = None
        self.assertEqual(self.post(body()).status_code, 201)

    @override_settings(TELEGRAM_BOT_TOKEN='', TELEGRAM_CHAT_ID='')
    def test_not_configured(self):
        r = self.post(body())
        self.assertEqual(r.status_code, 503)
        self.assertEqual(Order.objects.count(), 0)

    def test_wrong_content_type_and_garbage(self):
        r = self.client.post('/api/orders', data='model=x', content_type='application/x-www-form-urlencoded')
        self.assertEqual(r.status_code, 415)
        r = self.client.post('/api/orders', data='{oops', content_type='application/json')
        self.assertEqual(r.status_code, 400)
        r = self.client.post('/api/orders', data='[1,2]', content_type='application/json')
        self.assertEqual(r.status_code, 400)

    def test_too_big_body(self):
        r = self.client.post('/api/orders', data=json.dumps({'comment': 'x' * 20000}), content_type='application/json')
        self.assertEqual(r.status_code, 413)

    def test_get_not_allowed(self):
        self.assertEqual(self.client.get('/api/orders').status_code, 405)

    @override_settings(ORDER_RATE_MAX=2)
    @mock.patch('shop.views.telegram.send_message')
    def test_rate_limit(self, send):
        self.assertEqual(self.post(body(rid='rid-aaaa-0001')).status_code, 201)
        self.assertEqual(self.post(body(rid='rid-aaaa-0002')).status_code, 201)
        self.assertEqual(self.post(body(rid='rid-aaaa-0003')).status_code, 429)
