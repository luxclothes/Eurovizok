from django.contrib import admin

from .models import (Category, DeliveryMethod, Order, Product, ProductColor, Review,
                     SiteSettings, Use)

admin.site.site_header = 'Eurovizok: керування магазином'
admin.site.site_title = 'Eurovizok'
admin.site.index_title = 'Товари, замовлення, налаштування'


@admin.register(SiteSettings)
class SiteSettingsAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        # Рядок налаштувань має бути один
        return not SiteSettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'id', 'position')
    list_editable = ('position',)


@admin.register(Use)
class UseAdmin(admin.ModelAdmin):
    list_display = ('name', 'id', 'position')
    list_editable = ('position',)


class ProductColorInline(admin.StackedInline):
    model = ProductColor
    extra = 0
    fields = (('slug', 'name'), ('swatch', 'stock'), 'palette', 'note', 'images', 'position')


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ('name', 'sku', 'category', 'price', 'old_price', 'featured', 'is_new', 'position')
    list_editable = ('price', 'old_price', 'featured', 'is_new', 'position')
    list_filter = ('category', 'featured', 'is_new')
    search_fields = ('name', 'sku', 'id')
    filter_horizontal = ('uses',)
    inlines = [ProductColorInline]


@admin.register(DeliveryMethod)
class DeliveryMethodAdmin(admin.ModelAdmin):
    list_display = ('name', 'detail', 'point', 'position')
    list_editable = ('position',)


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ('who', 'product', 'position')
    list_editable = ('position',)


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ('id', 'created_at', 'product_name', 'color_name', 'qty', 'total', 'full_name', 'phone', 'city')
    list_filter = ('created_at',)
    search_fields = ('id', 'full_name', 'phone', 'city', 'product_name')
    date_hierarchy = 'created_at'

    def has_add_permission(self, request):
        return False  # замовлення створює лише сайт

    def has_change_permission(self, request, obj=None):
        return False  # історію замовлень не правимо, лише переглядаємо й видаляємо
