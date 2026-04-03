from django.contrib import admin
from .models import Message, MessageTemplate

@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ['sender', 'recipient', 'subject', 'is_read', 'created_at']
    list_filter = ['is_read', 'created_at']
    search_fields = ['sender__first_name', 'sender__last_name', 'recipient__first_name', 
                    'recipient__last_name', 'subject']
    readonly_fields = ['created_at', 'read_at']

@admin.register(MessageTemplate)
class MessageTemplateAdmin(admin.ModelAdmin):
    list_display = ['name', 'template_type', 'created_by', 'is_active', 'created_at']
    list_filter = ['template_type', 'is_active', 'created_at']
    search_fields = ['name', 'subject_template']
    readonly_fields = ['created_at']