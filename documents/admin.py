from django.contrib import admin
from .models import Document

@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    list_display = ['applicant', 'document_type', 'status', 'uploaded_at', 'reviewed_by']
    list_filter = ['document_type', 'status', 'uploaded_at']
    search_fields = ['applicant__first_name', 'applicant__last_name', 'applicant__email']
    readonly_fields = ['original_filename', 'file_size', 'uploaded_at', 'updated_at']
    
    fieldsets = (
        ('Document Information', {
            'fields': ('applicant', 'document_type', 'file', 'original_filename', 'file_size')
        }),
        ('Review Information', {
            'fields': ('status', 'reviewed_by', 'reviewed_at', 'review_notes')
        }),
        ('Timestamps', {
            'fields': ('uploaded_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )