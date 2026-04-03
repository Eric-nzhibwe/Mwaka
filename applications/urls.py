from django.urls import path
from . import views

urlpatterns = [
    path('', views.ApplicationListCreateView.as_view(), name='application_list_create'),
    path('<int:pk>/', views.ApplicationDetailView.as_view(), name='application_detail'),
    path('<int:pk>/submit/', views.submit_application, name='submit_application'),
    path('<int:pk>/update-status/', views.update_application_status, name='update_application_status'),
    path('<int:pk>/history/', views.application_status_history, name='application_status_history'),
]