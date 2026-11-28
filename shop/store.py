"""
Збирає каталог із бази у той самий словник, що й catalog.json,
і тримає його в кеші, щоб кожен запит не ходив у базу по всі товари.
Кеш скидається, коли в адмінці щось зберегли чи видалили (див. apps.py).
"""
from django.core.cache import cache

from .models import Category, DeliveryMethod, Product, Review, SiteSettings, Use

CACHE_KEY = 'shop:catalog:v1'
CACHE_SECONDS = 60


class CatalogEmpty(Exception):
    """У базі ще немає каталогу: треба виконати import_catalog."""


def build_catalog():
    s = SiteSettings.objects.select_related('hero_product').first()
    products = list(Product.objects.prefetch_related('colors', 'uses'))
    if s is None or not products:
        raise CatalogEmpty('Каталог порожній. Виконайте: python manage.py import_catalog')

    models = []
    for p in products:
        m = {
            'id': p.id, 'name': p.name, 'sku': p.sku,
            'category': p.category_id, 'price': p.price, 'featured': p.featured, 'isNew': p.is_new,
            'kind': p.kind, 'age': p.age, 'weight': p.weight,
            'uses': [u.id for u in sorted(p.uses.all(), key=lambda u: (u.position, u.id))],
            'about': p.about, 'details': p.details or [],
            'colors': [
                {'id': c.slug, 'name': c.name, 'swatch': c.swatch, 'palette': c.palette, 'note': c.note,
                 'stock': c.stock, 'images': c.images or []}
                for c in p.colors.all()
            ],
        }
        if p.old_price:
            m['oldPrice'] = p.old_price
        models.append(m)

    return {
        'shop': {
            'name': s.name, 'phone': s.phone, 'phoneHref': s.phone_href, 'hoursText': s.hours_text,
            'payment': s.payment, 'exchange': s.exchange, 'shipping': s.shipping, 'note': s.note,
            'heroModel': s.hero_product_id, 'perPage': s.per_page, 'abroad': s.abroad or [],
        },
        'categories': [{'id': c.id, 'name': c.name} for c in Category.objects.all()],
        'uses': [{'id': u.id, 'name': u.name} for u in Use.objects.all()],
        'devices': [],
        'reviews': [{'who': r.who, 'model': r.product_id, 'text': r.text} for r in Review.objects.all()],
        'delivery': [{'id': d.id, 'name': d.name, 'detail': d.detail, 'point': d.point}
                     for d in DeliveryMethod.objects.all()],
        'models': models,
    }


def get_catalog():
    cat = cache.get(CACHE_KEY)
    if cat is None:
        cat = build_catalog()
        cache.set(CACHE_KEY, cat, CACHE_SECONDS)
    return cat


def reset_catalog_cache(**_kwargs):
    cache.delete(CACHE_KEY)
