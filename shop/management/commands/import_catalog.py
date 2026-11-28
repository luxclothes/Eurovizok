"""python manage.py import_catalog [файл.json]: завантажує каталог з catalog.json у базу."""
import json
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from shop.models import (Category, DeliveryMethod, Product, ProductColor, Review,
                         SiteSettings, Use)


class Command(BaseCommand):
    help = 'Завантажує товари, категорії, відгуки й налаштування магазину з catalog.json. Безпечно запускати повторно.'

    def add_arguments(self, parser):
        parser.add_argument('file', nargs='?', default=str(Path(settings.BASE_DIR) / 'catalog.json'))

    def handle(self, *args, **opts):
        path = Path(opts['file'])
        try:
            cat = json.loads(path.read_text(encoding='utf-8'))
        except (OSError, ValueError) as e:
            raise CommandError(f'Не вдалося прочитати {path}: {e}')
        self.validate_catalog(cat)

        with transaction.atomic():
            sh = cat['shop']
            settings_row = SiteSettings.objects.first() or SiteSettings()
            settings_row.name = sh.get('name', 'Eurovizok')
            settings_row.phone = sh.get('phone', '')
            settings_row.phone_href = sh.get('phoneHref', '')
            settings_row.hours_text = sh.get('hoursText', '')
            settings_row.payment = sh.get('payment', '')
            settings_row.exchange = sh.get('exchange', '')
            settings_row.shipping = sh.get('shipping', '')
            settings_row.note = sh.get('note', '')
            settings_row.per_page = sh.get('perPage', 12)
            settings_row.abroad = sh.get('abroad', [])
            settings_row.save()

            for i, c in enumerate(cat['categories']):
                Category.objects.update_or_create(id=c['id'], defaults={'name': c['name'], 'position': i})
            for i, u in enumerate(cat.get('uses', [])):
                Use.objects.update_or_create(id=u['id'], defaults={'name': u['name'], 'position': i})
            for i, d in enumerate(cat['delivery']):
                DeliveryMethod.objects.update_or_create(
                    id=d['id'], defaults={'name': d['name'], 'detail': d['detail'], 'point': d['point'], 'position': i})

            seen = []
            for i, m in enumerate(cat['models']):
                p, _ = Product.objects.update_or_create(id=m['id'], defaults={
                    'name': m['name'], 'sku': m['sku'], 'category_id': m['category'], 'price': m['price'],
                    'old_price': m.get('oldPrice'), 'featured': bool(m.get('featured')), 'is_new': bool(m.get('isNew')),
                    'kind': m['kind'], 'age': m.get('age', ''), 'weight': m.get('weight', ''),
                    'about': m.get('about', ''), 'details': m.get('details', []), 'position': i,
                })
                p.uses.set(m.get('uses', []))
                keep = []
                for j, c in enumerate(m['colors']):
                    ProductColor.objects.update_or_create(product=p, slug=c['id'], defaults={
                        'name': c['name'], 'swatch': c.get('swatch', []), 'palette': c.get('palette', {}),
                        'note': c.get('note', ''), 'stock': c.get('stock') is not False,
                        'images': c.get('images', []), 'position': j,
                    })
                    keep.append(c['id'])
                p.colors.exclude(slug__in=keep).delete()
                seen.append(m['id'])
            Product.objects.exclude(id__in=seen).delete()

            hero = sh.get('heroModel')
            settings_row.hero_product = Product.objects.filter(pk=hero).first() if hero else None
            settings_row.save()

            Review.objects.all().delete()
            for i, r in enumerate(cat.get('reviews', [])):
                Review.objects.create(who=r['who'], product=Product.objects.filter(pk=r.get('model')).first(),
                                      text=r['text'], position=i)

        self.stdout.write(self.style.SUCCESS(
            f"Готово: {len(cat['models'])} товарів, {len(cat['categories'])} категорій, "
            f"{len(cat.get('reviews', []))} відгуків."))

    def validate_catalog(self, cat):
        """Помилка в файлі краще виявляється тут, а не під час замовлення.
        (Назва не check: так називається службовий метод самого Django.)"""
        problems = []
        cats = {c['id'] for c in cat['categories']}
        uses = {u['id'] for u in cat.get('uses', [])}
        kinds = {d['point'] for d in cat['delivery']}
        for k in kinds - {'branch', 'locker', 'index', 'abroad'}:
            problems.append(f'доставка: невідомий тип {k}')
        ids = set()
        for m in cat['models']:
            if m['id'] in ids:
                problems.append(f"повторний id: {m['id']}")
            ids.add(m['id'])
            if m['category'] not in cats:
                problems.append(f"{m['id']}: невідома категорія {m['category']}")
            if not isinstance(m['price'], int) or m['price'] <= 0:
                problems.append(f"{m['id']}: ціна має бути цілим числом")
            if not m.get('colors'):
                problems.append(f"{m['id']}: потрібен хоча б один колір")
            for u in m.get('uses', []):
                if u not in uses:
                    problems.append(f"{m['id']}: невідомий вік {u}")
        if problems:
            raise CommandError('Помилки в каталозі:\n  ' + '\n  '.join(problems))
