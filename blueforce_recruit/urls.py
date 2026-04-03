from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from django.views.generic import TemplateView
from django.http import JsonResponse

def health_check(request):
    """Health check endpoint for Render"""
    return JsonResponse({
        'status': 'healthy',
        'service': 'BlueForce Recruit',
        'version': '1.0.0'
    })

urlpatterns = [
    path('admin/', admin.site.urls),
    path('health/', health_check, name='health_check'),
    path('api/auth/', include('accounts.urls')),
    path('api/applications/', include('applications.urls')),
    path('api/documents/', include('documents.urls')),
    path('api/communications/', include('communications.urls')),
    
    # Serve frontend files
    path('', TemplateView.as_view(template_name='index.html'), name='home'),
    path('applicant/', TemplateView.as_view(template_name='applicant-dashboard.html'), name='applicant_dashboard'),
    path('officer/', TemplateView.as_view(template_name='officer-dashboard.html'), name='officer_dashboard'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)