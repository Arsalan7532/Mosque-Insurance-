from django.urls import path
from . import views

urlpatterns = [
    path('csrf/', views.csrf_token_view, name='api-csrf'),
    path('banners/', views.banners_view, name='api-banners'),
    path('announcements/', views.announcements_view, name='api-announcements'),
    path('user-data/', views.user_data_view, name='api-user-data'),
    path('endorsement/pay/', views.endorsement_pay_view, name='api-endorsement-pay'),
    path('RequestBime/', views.RequestQuoteAPIView.as_view(), name='RequestApi'),
]