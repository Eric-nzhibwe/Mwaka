from django.db import models
from django.contrib.auth import get_user_model
import os

User = get_user_model()

def document_upload_path(instance, filename):
    return f'documents/{instance.applicant.id}/{instance.document_type}/{filename}'

class Document(models.Model):
    DOCUMENT_TYPES = [
        ('nrc', 'National Registration Card'),
        ('certificate', 'Educational Certificate'),
        ('photo', 'Passport Photo'),
        ('medical', 'Medical Certificate'),
    ]
    
    STATUS_CHOICES = [
        ('pending', 'Pending Review'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('resubmission_required', 'Resubmission Required'),
    ]
    
    applicant = models.ForeignKey(User, on_delete=models.CASCADE, related_name='documents')
    document_type = models.CharField(max_length=20, choices=DOCUMENT_TYPES)
    file = models.FileField(upload_to=document_upload_path)
    original_filename = models.CharField(max_length=255)
    file_size = models.PositiveIntegerField()
    status = models.CharField(max_length=25, choices=STATUS_CHOICES, default='pending')
    
    # Review information
    reviewed_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='reviewed_documents')
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_notes = models.TextField(blank=True)
    
    uploaded_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        unique_together = ['applicant', 'document_type']
        ordering = ['-uploaded_at']
    
    def __str__(self):
        return f"{self.applicant.get_full_name()} - {self.get_document_type_display()}"
    
    def save(self, *args, **kwargs):
        if self.file:
            self.original_filename = self.file.name
            self.file_size = self.file.size
        super().save(*args, **kwargs)
    
    def delete(self, *args, **kwargs):
        # Delete the file when the model instance is deleted
        if self.file and os.path.isfile(self.file.path):
            os.remove(self.file.path)
        super().delete(*args, **kwargs)