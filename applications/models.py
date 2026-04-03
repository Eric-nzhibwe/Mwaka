from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()

class Application(models.Model):
    STATUS_CHOICES = [
        ('draft', 'Draft'),
        ('submitted', 'Submitted'),
        ('under_review', 'Under Review'),
        ('shortlisted', 'Shortlisted'),
        ('interview_scheduled', 'Interview Scheduled'),
        ('selected', 'Selected'),
        ('rejected', 'Rejected'),
    ]
    
    POSITION_CHOICES = [
        ('police_constable', 'Police Constable'),
        ('detective', 'Detective'),
        ('traffic_officer', 'Traffic Officer'),
        ('special_unit', 'Special Unit Officer'),
    ]
    
    EDUCATION_CHOICES = [
        ('grade12', 'Grade 12'),
        ('diploma', 'Diploma'),
        ('degree', 'Bachelor\'s Degree'),
        ('masters', 'Master\'s Degree'),
    ]
    
    applicant = models.OneToOneField(User, on_delete=models.CASCADE, related_name='application')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft')
    position_applied = models.CharField(max_length=20, choices=POSITION_CHOICES)
    
    # Educational Information
    education_level = models.CharField(max_length=20, choices=EDUCATION_CHOICES)
    institution_name = models.CharField(max_length=200)
    graduation_year = models.IntegerField()
    grade_gpa = models.CharField(max_length=10, blank=True)
    
    # Application metadata
    submitted_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='reviewed_applications')
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_notes = models.TextField(blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.applicant.get_full_name()} - {self.get_position_applied_display()}"
    
    @property
    def is_complete(self):
        required_fields = [
            self.position_applied, self.education_level, 
            self.institution_name, self.graduation_year
        ]
        return all(field for field in required_fields)

class ApplicationStatusHistory(models.Model):
    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name='status_history')
    status = models.CharField(max_length=20, choices=Application.STATUS_CHOICES)
    changed_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
        verbose_name_plural = 'Application Status Histories'