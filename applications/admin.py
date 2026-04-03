from django.contrib import admin
from .models import Application, ApplicationStatusHistory

@admin.register(Application)
class ApplicationAdmin(admin.ModelAdmin):
    list_display = ['applicant', 'position_applied', 'status', 'submitted_at', 'reviewed_by']
    list_filter = ['status', 'position_applied', 'education_level', 'submitted_at']
    search_fields = ['applicant__first_name', 'applicant__last_name', 'applicant__email']
    readonly_fields = ['created_at', 'updated_at', 'submitted_at']
    
    fieldsets = (
        ('Applicant Information', {
            'fields': ('applicant', 'status')
        }),
        ('Position Details', {
            'fields': ('position_applied',)
        }),
        ('Education', {
            'fields': ('education_level', 'institution_name', 'graduation_year', 'grade_gpa')
        }),
        ('Review Information', {
            'fields': ('reviewed_by', 'reviewed_at', 'review_notes')
        }),
        ('Timestamps', {
            'fields': ('submitted_at', 'created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )

@admin.register(ApplicationStatusHistory)
class ApplicationStatusHistoryAdmin(admin.ModelAdmin):
    list_display = ['application', 'status', 'changed_by', 'created_at']
    list_filter = ['status', 'created_at']
    readonly_fields = ['created_at']