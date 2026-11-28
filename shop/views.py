import json
import logging

from django.conf import settings
from django.core.cache import cache
from django.http import JsonResponse
from django.shortcuts import render
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from . import catalog as C
from . import orders as O
from . import ratelimit, telegram
from .models import Order, Product
from .store import CatalogEmpty, get_catalog

log = logging.getLogger('shop')

MAX_BODY = 8 * 1024


def _json(data, status=200):
    resp = JsonResponse(data, status=status, json_dumps_params={'ensure_ascii': False})
    resp['Cache-Control'] = 'no-store'
    return resp


def _client_ip(request):
    if settings.TRUST_PROXY:
        fwd = request.META.get('HTTP_X_FORWARDED_FOR', '').split(',')[0].strip()
        if fwd:
            return fwd
    return request.META.get('REMOTE_ADDR', 'unknown')


def _telegram_ready():
    return bool(settings.TELEGRAM_BOT_TOKEN and settings.TELEGRAM_CHAT_ID)


def _catalog_or_503():
    try:
        return get_catalog(), None
    except CatalogEmpty as e:
        return None, _json({'error': 'empty_catalog', 'message': str(e)}, 503)


# ---------- Сторінки ----------
def index(request, *args, **kwargs):
    """Усі адреси сайту віддають одну оболонку, а вміст малює React за адресою."""
    return render(request, 'shop/index.html')


# ---------- API ----------
@require_GET
def health(request):
    return _json({'ok': True})


@require_GET
def meta(request):
    cat, err = _catalog_or_503()
    if err:
        return err
    data = C.meta_of(cat)
    data['ordersEnabled'] = _telegram_ready()
    return _json(data)


@require_GET
def products(request):
    cat, err = _catalog_or_503()
    if err:
        return err
    params = {k: request.GET[k] for k in ('cat', 'use', 'q', 'sort', 'sale', 'page', 'per') if k in request.GET}
    return _json(C.query_products(cat, params))


@require_GET
def product(request, pid):
    cat, err = _catalog_or_503()
    if err:
        return err
    data = C.product_detail(cat, pid)
    if not data:
        return _json({'error': 'not_found', 'message': 'Такої моделі немає'}, 404)
    return _json(data)


def _read_json(request):
    """Повертає (словник, None) або (None, відповідь з помилкою)."""
    if not request.content_type or request.content_type.lower() != 'application/json':
        return None, 415
    try:
        if int(request.META.get('CONTENT_LENGTH') or 0) > MAX_BODY:
            return None, 413
        raw = request.body
    except Exception:  # RequestDataTooBig та подібні
        return None, 413
    if len(raw) > MAX_BODY:
        return None, 413
    try:
        data = json.loads(raw.decode('utf-8'))
    except ValueError:
        return None, 400
    if not isinstance(data, dict):
        return None, 400
    return data, None


@csrf_exempt  # публічна форма без входу: ліміт запитів і перевірка полів захищають її замість токена
@require_POST
def create_order(request):
    if not ratelimit.allow('orders:' + _client_ip(request), settings.ORDER_RATE_MAX, settings.ORDER_RATE_WINDOW):
        return _json({'error': 'rate_limited', 'message': 'Забагато спроб. Зачекайте кілька хвилин і спробуйте знову.'}, 429)

    body, bad = _read_json(request)
    if bad:
        return _json({'error': 'bad_request', 'message': 'Некоректний запит. Оновіть сторінку й спробуйте ще раз.'}, bad)

    cat, err = _catalog_or_503()
    if err:
        return err
    shop = cat['shop']

    fields, order = O.validate_order(body, cat)
    if fields:
        return _json({'error': 'validation', 'message': 'Перевірте виділені поля', 'fields': fields}, 400)

    if not _telegram_ready():
        log.error('[замовлення] Telegram не налаштовано: задайте TELEGRAM_BOT_TOKEN і TELEGRAM_CHAT_ID. Замовлення відхилено.')
        return _json({'error': 'not_configured',
                      'message': f"Онлайн-замовлення тимчасово недоступне. Зателефонуйте нам: {shop['phone']}"}, 503)

    rid = order['rid']
    if rid:
        # Повторна відправка того самого замовлення (напр. після обриву зв'язку) не створює дубль.
        prev = Order.objects.filter(rid=rid, phone=order['phone']).first()
        if prev:
            return _json({'ok': True, 'repeated': True, 'order': O.public_order(_order_dict(prev))})
        if not cache.add(f'inflight:{rid}', 1, 30):
            return _json({'error': 'in_progress', 'message': 'Замовлення вже надсилається, зачекайте кілька секунд.'}, 409)

    try:
        try:
            telegram.send_message(O.build_message(order, shop['name']), settings.TELEGRAM_BOT_TOKEN,
                                  settings.TELEGRAM_CHAT_ID, settings.TELEGRAM_API_BASE,
                                  timeout=settings.TELEGRAM_TIMEOUT)
        except telegram.TelegramError as e:
            hint = ''
            if e.kind == 'api' and 400 <= e.status < 500:
                hint = ' Перевірте TELEGRAM_BOT_TOKEN і TELEGRAM_CHAT_ID (python manage.py telegram_test).'
            log.error('[telegram] не вдалося надіслати замовлення (%s %s): %s.%s', e.kind, e.status or '', e, hint)
            return _json({'error': 'telegram_failed',
                          'message': f"Не вдалося оформити замовлення. Спробуйте ще раз за хвилину або зателефонуйте нам: {shop['phone']}"}, 502)
    finally:
        if rid:
            cache.delete(f'inflight:{rid}')

    # Спочатку Telegram: покупець бачить підтвердження лише після успішної відправки.
    try:
        Order.objects.create(
            id=order['id'], rid=rid, product=Product.objects.filter(pk=order['modelId']).first(),
            product_name=order['modelName'], sku=order['sku'], color_name=order['colorName'],
            qty=order['qty'], price=order['price'], total=order['total'],
            delivery_name=order['deliveryName'], point_kind=order['point'], point_value=order['pointValue'],
            city=order['city'], full_name=order['fullName'], phone=order['phone'], comment=order['comment'],
        )
    except Exception:
        log.exception('[база] не вдалося зберегти замовлення %s. Власник уже отримав його в Telegram.', order['id'])
    return _json({'ok': True, 'order': O.public_order(order)}, 201)


def _order_dict(o):
    """Замовлення з бази у вигляді, який очікує public_order."""
    return {
        'id': o.id, 'modelName': o.product_name, 'modelId': o.product_id or '', 'colorName': o.color_name,
        'sku': o.sku, 'qty': o.qty, 'price': o.price, 'total': o.total, 'deliveryName': o.delivery_name,
        'point': o.point_kind, 'pointValue': o.point_value, 'city': o.city, 'fullName': o.full_name,
        'phone': o.phone,
    }
