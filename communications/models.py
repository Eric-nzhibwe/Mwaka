from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()

class Message(models.Model):
    sender = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sent_messages')
    recipient = models.ForeignKey(User, on_delete=models.CASCADE, related_name='received_messages')
    subject = models.CharField(max_length=200)
    content = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    read_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        return f"From {self.sender.get_full_name()} to {self.recipient.get_full_name()}: {self.subject}"

class MessageTemplate(models.Model):
    TEMPLATE_TYPES = [
        ('interview', 'Interview Invitation'),
        ('rejection', 'Application Rejection'),
        ('documents', 'Document Request'),
        ('selection', 'Selection Notification'),
        ('general', 'General Communication'),
        ('confirmation', 'Application Confirmation'),
        ('status_update', 'Status Update'),
    ]
    
    name = models.CharField(max_length=100)
    template_type = models.CharField(max_length=20, choices=TEMPLATE_TYPES)
    subject_template = models.CharField(max_length=200)
    content_template = models.TextField()
    created_by = models.ForeignKey(User, on_delete=models.CASCADE)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return f"{self.name} ({self.get_template_type_display()})"

class EmailLog(models.Model):
    """Log all email sending attempts for tracking and debugging."""
    
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('sent', 'Sent Successfully'),
        ('failed', 'Failed'),
        ('bounced', 'Bounced'),
    ]
    
    recipient_email = models.EmailField()
    recipient_user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    sender_email = models.EmailField()
    sender_user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='sent_email_logs')
    
    subject = models.CharField(max_length=200)
    content = models.TextField()
    html_content = models.TextField(blank=True)
    
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    error_message = models.TextField(blank=True)
    
    # Email metadata
    email_type = models.CharField(max_length=50, blank=True)  # e.g., 'application_confirmation', 'interview_invitation'
    related_object_id = models.PositiveIntegerField(null=True, blank=True)  # ID of related application, etc.
    
    # Timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['recipient_email', 'status']),
            models.Index(fields=['email_type', 'created_at']),
        ]
    
    def __str__(self):
        return f"Email to {self.recipient_email}: {self.subject} ({self.status})"