"""
Перевірка замовлення й текст повідомлення для Telegram.
Без Django: працює зі словником каталогу (див. catalog.py).
"""
import re
import secrets

from . import validators as V
from .catalog import find_by_id


def _esc(s):
    """Telegram у режимі HTML вимагає екранувати лише ці чотири символи."""
    return (str(s).replace('&', '&amp;').replace('<', '&lt;')
            .replace('>', '&gt;').replace('"', '&quot;'))


def new_order_id():
    return 'EV-' + secrets.token_hex(3).upper()


def clean_rid(value):
    """Ідентифікатор спроби оформлення: за ним повторне надсилання не створює дубль."""
    if isinstance(value, str) and re.fullmatch(r'[\w-]{8,64}', value):
        return value
    return None


def validate_order(body, catalog):
    """Повертає (fields, order). Якщо fields не порожній, замовлення некоректне."""
    fields = {}
    models = {m['id']: m for m in catalog['models']}
    model = models.get(body.get('model')) if isinstance(body.get('model'), str) else None
    if not model:
        fields['model'] = 'Оберіть модель'

    color = None
    if model and isinstance(body.get('color'), str):
        color = next((c for c in model['colors'] if c['id'] == body['color']), None)
    if model and not color:
        fields['color'] = 'Оберіть колір'
    elif color and color.get('stock') is False:
        fields['color'] = 'Цього кольору зараз немає в наявності. Оберіть інший'

    qty = body['qty'] if 'qty' in body else 1
    if isinstance(qty, bool) or not isinstance(qty, int) or qty < 1 or qty > 10:
        fields['qty'] = 'Кількість від 1 до 10'

    delivery = None
    if isinstance(body.get('delivery'), str):
        delivery = find_by_id(catalog['delivery'], body['delivery'])
    if not delivery:
        fields['delivery'] = 'Оберіть спосіб доставки'

    city = V.validate_city(body.get('city'))
    if not city['ok']:
        fields['city'] = city['error']
    point = V.validate_point(delivery['point'], body.get('point')) if delivery else {'ok': True}
    if not point['ok']:
        fields['point'] = point['error']
    full_name = V.validate_full_name(body.get('fullName'))
    if not full_name['ok']:
        fields['fullName'] = full_name['error']
    phone = V.validate_phone(body.get('phone'))
    if not phone['ok']:
        fields['phone'] = phone['error']
    comment = V.validate_comment(body.get('comment'))
    if not comment['ok']:
        fields['comment'] = comment['error']
    if fields:
        return fields, None

    order = {
        'id': new_order_id(),
        'rid': clean_rid(body.get('rid')),
        'modelId': model['id'], 'modelName': model['name'], 'sku': model['sku'],
        'colorId': color['id'], 'colorName': color['name'],
        'qty': qty, 'price': model['price'], 'total': model['price'] * qty,
        'deliveryId': delivery['id'], 'deliveryName': f"{delivery['name']} {delivery['detail']}",
        'point': delivery['point'], 'pointValue': point['value'],
        'city': city['value'], 'fullName': full_name['value'],
        'phone': phone['value'], 'comment': comment['value'],
    }
    return {}, order


def build_message(o, shop_name):
    lines = [
        f'🛒 <b>Нове замовлення {_esc(shop_name)}</b>',
        '',
        f"🧸 <b>Товар:</b> {_esc(o['modelName'])} ({_esc(o['sku'])})",
        f"🎨 <b>Колір:</b> {_esc(o['colorName'])}",
        f"🔢 <b>Кількість:</b> {o['qty']} шт.",
        f"💰 <b>Сума:</b> {V.price(o['total'])} грн" + (f" ({o['qty']} × {V.price(o['price'])})" if o['qty'] > 1 else ''),
        f"🚚 <b>Доставка:</b> {_esc(o['deliveryName'])}, {_esc(V.point_text(o['point'], o['pointValue']))}",
        f"🏙 <b>Населений пункт:</b> {_esc(o['city'])}",
        f"👤 <b>ПІБ:</b> {_esc(o['fullName'])}",
        f"📞 <b>Телефон:</b> {_esc(o['phone'])}",
    ]
    if o.get('comment'):
        lines.append(f"💬 <b>Коментар:</b> {_esc(o['comment'])}")
    lines += ['', f"№ {_esc(o['id'])}"]
    return '\n'.join(lines)


def public_order(o):
    """Що бачить покупець після оформлення (без службових полів)."""
    return {
        'id': o['id'], 'model': o['modelName'], 'modelId': o['modelId'], 'color': o['colorName'],
        'sku': o['sku'], 'qty': o['qty'], 'price': o['price'], 'total': o['total'],
        'delivery': o['deliveryName'], 'point': o['point'], 'pointValue': o['pointValue'],
        'city': o['city'], 'fullName': o['fullName'], 'phone': o['phone'],
    }
