from django.apps import AppConfig
from django.db.models.signals import post_delete, post_save


class ShopConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'shop'
    verbose_name = 'Магазин'

    def ready(self):
        # Змінили товар чи налаштування в адмінці: наступний запит збере каталог заново.
        from . import models, store
        for model in (models.SiteSettings, models.Category, models.Use, models.Product,
                      models.ProductColor, models.DeliveryMethod, models.Review):
            post_save.connect(store.reset_catalog_cache, sender=model, weak=False,
                              dispatch_uid=f'reset-catalog-save-{model.__name__}')
            post_delete.connect(store.reset_catalog_cache, sender=model, weak=False,
                                dispatch_uid=f'reset-catalog-delete-{model.__name__}')
        # Зв'язок «вік ↔ товар» теж частина каталогу.
        from django.db.models.signals import m2m_changed
        m2m_changed.connect(store.reset_catalog_cache, sender=models.Product.uses.through, weak=False,
                            dispatch_uid='reset-catalog-m2m')
