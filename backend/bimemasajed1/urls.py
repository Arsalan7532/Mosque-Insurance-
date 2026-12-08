from django.contrib import admin
from django.urls import include, path
from django.views.generic import RedirectView
from . import views

admin.site.site_header = "پنل مدیریت سامانه بیمه مساجد"
admin.site.site_title = "مدیریت بیمه مساجد"
admin.site.index_title = "داشبورد مدیریت بیمه‌نامه‌ها، کاربران، مساجد و پرداخت‌ها"

urlpatterns = [
    path('Admin/', admin.site.urls),
    path('Admin', RedirectView.as_view(url='/Admin/', permanent=False)),
    path('admin/', RedirectView.as_view(url='/Admin/', permanent=False)),
    path('admin', RedirectView.as_view(url='/Admin/', permanent=False)),
    path('account/', include('forms.urls')),
    path('', views.home, name='home'),
    path('insurance/', include('Insurance.urls')),
    path('pay/', include('payment.urls')),
    path('api/', include('api.urls')),
]

