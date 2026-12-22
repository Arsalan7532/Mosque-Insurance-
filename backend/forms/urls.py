from django.urls import path
from . import views

urlpatterns = [
    path('signin/', views.signin, name='signin'),
    path('verify-signup-otp/', views.verify_signup_otp, name='verify_signup_otp'),
    path('login/', views.login, name='login'),
    path('otp/send/', views.send_otp, name='send_otp'),
    path('otp/login/', views.otp_login, name='otp_login'),
    path('password-reset/confirm/', views.password_reset_confirm, name='password_reset_confirm'),
    path('logout/', views.logout, name='logout'),
    path('mainform/', views.MainRegistration_view, name='mainform'),
    path('personform/', views.PersonInfo_view, name='personform'),
    path('buildform/', views.BuildingInformation_view, name='buildform'),
    path('boardform/', views.trusteesboard_view, name='boardform'),
    path('questionform/', views.question_view, name='questionform'),
]