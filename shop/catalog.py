"""
Каталог: фільтри, пошук, сортування, сторінки.

Працює зі словником у форматі catalog.json (його ж збирає shop/store.py з бази),
тому логіку можна перевірити без Django. Результати збігаються з shared.js,
на якому працював попередній Node-сервер.
"""
import re

SORTS = ['popular', 'price-asc', 'price-desc', 'new']


def find_by_id(items, id_):
    for it in items or []:
        if it.get('id') == id_:
            return it
    return None


def in_stock(m):
    return any(c.get('stock') is not False for c in m['colors'])


def summary(m):
    """Коротка картка для каталогу (без опису й характеристик)."""
    return {
        'id': m['id'], 'name': m['name'], 'sku': m['sku'], 'category': m['category'],
        'price': m['price'], 'oldPrice': m.get('oldPrice') or None, 'isNew': bool(m.get('isNew')),
        'kind': m['kind'], 'age': m.get('age') or '', 'weight': m.get('weight') or '',
        'uses': m.get('uses') or [], 'inStock': in_stock(m),
        'colors': [
            {'id': c['id'], 'name': c['name'], 'swatch': c['swatch'], 'palette': c['palette'],
             'stock': c.get('stock') is not False, 'image': (c.get('images') or [None])[0]}
            for c in m['colors']
        ],
    }


def norm(s):
    s = '' if s is None else str(s)
    s = s.lower().replace('’', "'").replace('ʼ', "'")
    return re.sub(r'\s+', ' ', s).strip()


def _parse_int(v):
    """Як parseInt у JavaScript: бере число з початку рядка, інакше None."""
    m = re.match(r'\s*([+-]?[0-9]+)', '' if v is None else str(v))
    return int(m.group(1)) if m else None


def query_products(catalog, p=None):
    """p = {cat, use, q, sort, sale, page, per}; значення можуть бути рядками з адреси."""
    p = p or {}
    models = catalog['models']
    items = list(models)

    cat = p.get('cat') if find_by_id(catalog['categories'], p.get('cat')) else ''
    if cat:
        items = [m for m in items if m['category'] == cat]

    use = p.get('use') if find_by_id(catalog.get('uses'), p.get('use')) else ''
    if use:
        items = [m for m in items if use in (m.get('uses') or [])]

    sale = p.get('sale') in (True, '1', 1)
    if sale:
        items = [m for m in items if m.get('oldPrice') and m['oldPrice'] > m['price']]

    q = norm(p.get('q'))[:60]
    if q:
        def haystack(m):
            c = find_by_id(catalog['categories'], m['category'])
            uses = [(find_by_id(catalog.get('uses'), u) or {}).get('name', '') for u in (m.get('uses') or [])]
            parts = [m['name'], m['sku'], c['name'] if c else ''] + uses
            parts += [x['name'] for x in m['colors']] + [d['value'] for d in (m.get('details') or [])]
            return norm(' '.join(parts))
        items = [m for m in items if all(w in haystack(m) for w in q.split(' '))]

    sort = p.get('sort') if p.get('sort') in SORTS else 'popular'
    pos = {m['id']: i for i, m in enumerate(models)}
    if sort == 'price-asc':
        items.sort(key=lambda m: (m['price'], pos[m['id']]))
    elif sort == 'price-desc':
        items.sort(key=lambda m: (-m['price'], pos[m['id']]))
    elif sort == 'new':
        items.sort(key=lambda m: (0 if m.get('isNew') else 1, pos[m['id']]))
    else:
        items.sort(key=lambda m: (0 if m.get('featured') else 1, pos[m['id']]))

    per = _parse_int(p.get('per')) or (catalog.get('shop') or {}).get('perPage') or 12
    per = min(max(per, 1), 48)
    total = len(items)
    pages = max(1, -(-total // per))
    page = min(max(_parse_int(p.get('page')) or 1, 1), pages)
    return {
        'items': [summary(m) for m in items[(page - 1) * per: page * per]],
        'total': total, 'page': page, 'pages': pages, 'per': per,
        'query': {'cat': cat, 'use': use, 'q': q, 'sort': sort, 'sale': sale},
    }


def product_detail(catalog, id_):
    """Повна сторінка товару + схожі моделі з тієї ж категорії."""
    m = find_by_id(catalog['models'], id_)
    if not m:
        return None
    related = [x for x in catalog['models'] if x['category'] == m['category'] and x['id'] != m['id']][:4]
    return {'product': m, 'related': [summary(x) for x in related]}


def meta_of(catalog):
    models = catalog['models']
    on_sale = [m for m in models if m.get('oldPrice') and m['oldPrice'] > m['price']]
    shop = catalog.get('shop') or {}
    review_models = {}
    for r in catalog.get('reviews') or []:
        m = find_by_id(models, r.get('model'))
        if m:
            review_models[m['id']] = {'id': m['id'], 'name': m['name']}
    hero = find_by_id(models, shop.get('heroModel')) or models[0]
    categories = []
    for c in catalog['categories']:
        ms = [m for m in models if m['category'] == c['id']]
        categories.append({'id': c['id'], 'name': c['name'], 'count': len(ms),
                           'sample': summary(ms[0]) if ms else None})
    return {
        'shop': shop,
        'categories': categories,
        'uses': [{'id': u['id'], 'name': u['name'],
                  'count': len([m for m in models if u['id'] in (m.get('uses') or [])])}
                 for u in (catalog.get('uses') or [])],
        'devices': catalog.get('devices') or [],
        'reviews': catalog.get('reviews') or [],
        'reviewModels': review_models,
        'delivery': catalog['delivery'],
        'total': len(models),
        'hero': summary(hero),
        'saleCount': len(on_sale),
        'maxDiscount': max([m['oldPrice'] - m['price'] for m in on_sale], default=0),
    }
