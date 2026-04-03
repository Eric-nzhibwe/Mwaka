from django.urls import path
from . import views

urlpatterns = [
    # Message endpoints
    path('messages/', views.MessageListView.as_view(), name='message_list'),
    path('messages/create/', views.MessageCreateView.as_view(), name='message_create'),
    path('messages/<int:pk>/', views.MessageDetailView.as_view(), name='message_detail'),
    path('messages/<int:pk>/read/', views.mark_as_read, name='mark_as_read'),
    path('inbox/', views.inbox_messages, name='inbox_messages'),
    path('sent/', views.sent_messages, name='sent_messages'),
    path('unread-count/', views.unread_count, name='unread_count'),
    
    # Template endpoints
    path('templates/', views.MessageTemplateListView.as_view(), name='message_templates'),
    path('templates/<str:template_type>/', views.get_template, name='get_template'),
    
    # Email endpoints
    path('email/send/', views.send_email, name='send_email'),
    path('email/send-template/', views.send_template_email, name='send_template_email'),
    path('email/confirmation/', views.send_application_confirmation, name='send_confirmation'),
    path('email/interview/', views.send_interview_invitation, name='send_interview'),
    path('email/documents/', views.send_document_request, name='send_document_request'),
    path('email/status/', views.send_status_update, name='send_status_update'),
    path('email/logs/', views.email_logs, name='email_logs'),
]