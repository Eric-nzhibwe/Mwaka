"""
Django management command to create default message templates for the recruitment system.
"""

from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from communications.models import MessageTemplate

User = get_user_model()

class Command(BaseCommand):
    help = 'Create default message templates for recruitment communications'

    def handle(self, *args, **options):
        # Get or create a system user for templates
        admin_user, created = User.objects.get_or_create(
            username='system',
            defaults={
                'email': 'system@blueforcerecruit.com',
                'first_name': 'System',
                'last_name': 'Admin',
                'user_type': 'officer',
                'is_staff': True
            }
        )

        templates = [
            {
                'name': 'Application Confirmation',
                'template_type': 'confirmation',
                'subject_template': 'Application Confirmation - #{application_id}',
                'content_template': '''Dear {{ applicant_name }},

Thank you for submitting your application (#{application_id}) to BlueForce Recruit.

We have received your application and it is currently under review. You will be notified of any updates regarding your application status.

You can track your application status by logging into your applicant portal at {{ portal_url }}.

Best regards,
BlueForce Recruitment Team'''
            },
            {
                'name': 'Interview Invitation',
                'template_type': 'interview',
                'subject_template': 'Interview Invitation - BlueForce Recruit',
                'content_template': '''Dear {{ applicant_name }},

Congratulations! You have been selected for an interview with BlueForce.

Interview Details:
- Date: {{ interview_date }}
- Time: {{ interview_time }}
- Location: {{ location }}

Please confirm your attendance by replying to this email or contacting {{ officer_name }} at {{ officer_email }}.

We look forward to meeting you.

Best regards,
{{ officer_name }}
BlueForce Recruitment Team'''
            },
            {
                'name': 'Document Request',
                'template_type': 'documents',
                'subject_template': 'Additional Documents Required - BlueForce Recruit',
                'content_template': '''Dear {{ applicant_name }},

We require additional documents to process your application. Please submit the following documents by {{ deadline }}:

{{ documents_list }}

You can upload these documents through your applicant portal at {{ portal_url }}.

If you have any questions, please contact {{ officer_name }}.

Best regards,
BlueForce Recruitment Team'''
            },
            {
                'name': 'Application Rejection',
                'template_type': 'rejection',
                'subject_template': 'Application Update - BlueForce Recruit',
                'content_template': '''Dear {{ applicant_name }},

Thank you for your interest in joining BlueForce and for taking the time to submit your application.

After careful consideration of your application and qualifications, we regret to inform you that we will not be moving forward with your application at this time.

This decision does not reflect on your qualifications or potential. We received many strong applications for this position, and the selection process was highly competitive.

We encourage you to apply for future positions that match your skills and experience. We will keep your application on file and may contact you if suitable opportunities arise in the future.

Thank you again for your interest in BlueForce. We wish you success in your career endeavors.

Best regards,
BlueForce Recruitment Team'''
            },
            {
                'name': 'Selection Notification',
                'template_type': 'selection',
                'subject_template': 'Congratulations - You\'ve Been Selected!',
                'content_template': '''Dear {{ applicant_name }},

Congratulations! We are pleased to inform you that you have been successfully selected to join BlueForce.

Our HR team will contact you within the next 2-3 business days with:
- Formal offer letter
- Employment contract details
- Onboarding information
- Start date confirmation

In the meantime, please ensure all your documents are up to date in our system and be prepared to provide any additional information that may be requested.

We are excited to welcome you to the BlueForce team and look forward to working with you.

Best regards,
{{ officer_name }}
BlueForce Recruitment Team'''
            },
            {
                'name': 'Status Update',
                'template_type': 'status_update',
                'subject_template': 'Application Status Update - {{ status }}',
                'content_template': '''Dear {{ applicant_name }},

Your application status has been updated to: {{ status }}

{{ additional_info }}

You can view your complete application status by logging into your portal at {{ portal_url }}.

Best regards,
BlueForce Recruitment Team'''
            },
            {
                'name': 'General Communication',
                'template_type': 'general',
                'subject_template': 'Communication from BlueForce Recruit',
                'content_template': '''Dear {{ recipient_name }},

{{ message_content }}

If you have any questions, please don't hesitate to contact us.

Best regards,
{{ sender_name }}
BlueForce Recruitment Team'''
            }
        ]

        created_count = 0
        updated_count = 0

        for template_data in templates:
            template, created = MessageTemplate.objects.get_or_create(
                name=template_data['name'],
                defaults={
                    'template_type': template_data['template_type'],
                    'subject_template': template_data['subject_template'],
                    'content_template': template_data['content_template'],
                    'created_by': admin_user,
                    'is_active': True
                }
            )
            
            if created:
                created_count += 1
                self.stdout.write(
                    self.style.SUCCESS(f'Created template: {template.name}')
                )
            else:
                # Update existing template
                template.subject_template = template_data['subject_template']
                template.content_template = template_data['content_template']
                template.template_type = template_data['template_type']
                template.is_active = True
                template.save()
                updated_count += 1
                self.stdout.write(
                    self.style.WARNING(f'Updated template: {template.name}')
                )

        self.stdout.write(
            self.style.SUCCESS(
                f'Successfully processed {created_count + updated_count} templates '
                f'({created_count} created, {updated_count} updated)'
            )
        )