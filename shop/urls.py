from django.urls import path, re_path

from . import views

urlpatterns = [
    path('api/health', views.health),
    path('api/meta', views.meta),
    path('api/products', views.products),
    path('api/products/<slug:pid>', views.product),
    path('api/orders', views.create_order),
    # Сторінки сайту: одна оболонка, вміст малює React
    re_path(r'^$', views.index),
    re_path(r'^(?:catalog|order|vidguky|delivery)/?$', views.index),
    re_path(r'^p/[a-z0-9-]{1,80}/?$', views.index),
]
