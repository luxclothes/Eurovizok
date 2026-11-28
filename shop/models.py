from django.db import models


class SiteSettings(models.Model):
    """Налаштування магазину. Рядок один: його правлять в адмінці."""
    name = models.CharField('Назва магазину', max_length=60, default='Eurovizok')
    phone = models.CharField('Телефон для покупців', max_length=30, blank=True)
    phone_href = models.CharField('Телефон без пробілів (для дзвінка)', max_length=20, blank=True)
    hours_text = models.CharField('Години роботи', max_length=200, blank=True)
    payment = models.TextField('Оплата', blank=True)
    exchange = models.TextField('Гарантія й повернення', blank=True)
    shipping = models.TextField('Доставка', blank=True)
    note = models.CharField('Примітка внизу сторінки', max_length=200, blank=True)
    hero_product = models.ForeignKey('Product', verbose_name='Товар на головній', null=True, blank=True,
                                     on_delete=models.SET_NULL, related_name='+')
    per_page = models.PositiveSmallIntegerField('Товарів на сторінці каталогу', default=12)
    abroad = models.JSONField('Країни, куди відправляємо', default=list, blank=True,
                              help_text='Список назв, наприклад: ["Польща", "Німеччина"]')

    class Meta:
        verbose_name = 'Налаштування магазину'
        verbose_name_plural = 'Налаштування магазину'

    def __str__(self):
        return self.name


class Category(models.Model):
    id = models.SlugField('Код (латиницею)', primary_key=True, max_length=40)
    name = models.CharField('Назва', max_length=80)
    position = models.PositiveSmallIntegerField('Порядок', default=0)

    class Meta:
        ordering = ['position', 'id']
        verbose_name = 'Категорія'
        verbose_name_plural = 'Категорії'

    def __str__(self):
        return self.name


class Use(models.Model):
    """Для якого віку підходить товар."""
    id = models.SlugField('Код (латиницею)', primary_key=True, max_length=40)
    name = models.CharField('Назва', max_length=80)
    position = models.PositiveSmallIntegerField('Порядок', default=0)

    class Meta:
        ordering = ['position', 'id']
        verbose_name = 'Вік'
        verbose_name_plural = 'Вік'

    def __str__(self):
        return self.name


class Product(models.Model):
    id = models.SlugField('Код (латиницею, без пробілів)', primary_key=True, max_length=80)
    name = models.CharField('Назва', max_length=120)
    sku = models.CharField('Артикул', max_length=40)
    category = models.ForeignKey(Category, verbose_name='Категорія', on_delete=models.PROTECT, related_name='products')
    price = models.PositiveIntegerField('Ціна, грн')
    old_price = models.PositiveIntegerField('Стара ціна, грн', null=True, blank=True)
    featured = models.BooleanField('Хіт продажу', default=False)
    is_new = models.BooleanField('Новинка', default=False)
    kind = models.CharField('Тип малюнка', max_length=40, help_text='Наприклад: stroller-pram, crib-oval, carseat-infant')
    age = models.CharField('Вік', max_length=60, blank=True)
    weight = models.CharField('Вага', max_length=60, blank=True)
    uses = models.ManyToManyField(Use, verbose_name='Підходить для віку', blank=True, related_name='products')
    about = models.TextField('Опис', blank=True)
    details = models.JSONField('Характеристики', default=list, blank=True,
                               help_text='Список з пар: [{"name": "Колеса", "value": "надувні"}]')
    position = models.PositiveSmallIntegerField('Порядок у каталозі', default=0)

    class Meta:
        ordering = ['position', 'id']
        verbose_name = 'Товар'
        verbose_name_plural = 'Товари'

    def __str__(self):
        return f'{self.name} ({self.sku})'


class ProductColor(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='colors')
    slug = models.SlugField('Код кольору', max_length=40)
    name = models.CharField('Назва кольору', max_length=60)
    swatch = models.JSONField('Кружечок (2 кольори HEX)', default=list)
    palette = models.JSONField('Палітра малюнка', default=dict)
    note = models.CharField('Підпис', max_length=200, blank=True)
    stock = models.BooleanField('Є в наявності', default=True)
    images = models.JSONField('Адреси фото', default=list, blank=True,
                              help_text='Поки порожньо, сайт малює товар сам. Тут можна вказати адреси справжніх фото.')
    position = models.PositiveSmallIntegerField('Порядок', default=0)

    class Meta:
        ordering = ['position', 'id']
        constraints = [models.UniqueConstraint(fields=['product', 'slug'], name='uniq_color_per_product')]
        verbose_name = 'Колір'
        verbose_name_plural = 'Кольори'

    def __str__(self):
        return f'{self.product_id}: {self.name}'


class DeliveryMethod(models.Model):
    POINTS = [('branch', 'Номер відділення'), ('locker', 'Номер поштомату'),
              ('index', 'Поштовий індекс'), ('abroad', 'Адреса за кордоном')]
    id = models.SlugField('Код', primary_key=True, max_length=40)
    name = models.CharField('Назва', max_length=60)
    detail = models.CharField('Уточнення', max_length=100)
    point = models.CharField('Що вказує покупець', max_length=10, choices=POINTS)
    position = models.PositiveSmallIntegerField('Порядок', default=0)

    class Meta:
        ordering = ['position', 'id']
        verbose_name = 'Спосіб доставки'
        verbose_name_plural = 'Способи доставки'

    def __str__(self):
        return f'{self.name} {self.detail}'


class Review(models.Model):
    who = models.CharField('Хто', max_length=80)
    product = models.ForeignKey(Product, verbose_name='Товар', null=True, blank=True,
                                on_delete=models.SET_NULL, related_name='reviews')
    text = models.TextField('Текст відгуку')
    position = models.PositiveSmallIntegerField('Порядок', default=0)

    class Meta:
        ordering = ['position', 'id']
        verbose_name = 'Відгук'
        verbose_name_plural = 'Відгуки'

    def __str__(self):
        return self.who


class Order(models.Model):
    id = models.CharField('Номер', primary_key=True, max_length=20)
    rid = models.CharField(max_length=64, null=True, blank=True, db_index=True, editable=False)
    created_at = models.DateTimeField('Створено', auto_now_add=True)
    product = models.ForeignKey(Product, null=True, blank=True, on_delete=models.SET_NULL, related_name='orders')
    product_name = models.CharField('Товар', max_length=120)
    sku = models.CharField('Артикул', max_length=40)
    color_name = models.CharField('Колір', max_length=60)
    qty = models.PositiveSmallIntegerField('Кількість')
    price = models.PositiveIntegerField('Ціна за штуку, грн')
    total = models.PositiveIntegerField('Сума, грн')
    delivery_name = models.CharField('Доставка', max_length=120)
    point_kind = models.CharField(max_length=10, editable=False)
    point_value = models.CharField('Відділення / адреса', max_length=140)
    city = models.CharField('Населений пункт', max_length=80)
    full_name = models.CharField('ПІБ', max_length=60)
    phone = models.CharField('Телефон', max_length=20)
    comment = models.TextField('Коментар', blank=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Замовлення'
        verbose_name_plural = 'Замовлення'

    def __str__(self):
        return f'{self.id}: {self.product_name}, {self.full_name}'
