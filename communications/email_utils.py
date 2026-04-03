"""
Enhanced email utilities for the BlueForce Recruit system.
Provides comprehensive email sending functionality with templates, logging, and error handling.
"""

import logging
from typing import List, Dict, Any, Optional
from django.core.mail import send_mail, EmailMultiAlternatives
from django.template.loader import render_to_string
from django.template import Template, Context
from django.conf import settings
from django.contrib.auth import get_user_model
from django.utils import timezone
from .models import Message, MessageTemplate, EmailLog
from .email_templates import *

User = get_user_model()
logger = logging.getLogger(__name__)


class EmailService:
    """Comprehensive email service for recruitment system."""
    
    def __init__(self):
        self.from_email = settings.DEFAULT_FROM_EMAIL
        
    def _log_email(self, 
                   recipient_email: str,
                   subject: str,
                   content: str,
                   html_content: str = "",
                   status: str = "pending",
                   error_message: str = "",
                   email_type: str = "",
                   recipient_user: User = None,
                   sender_user: User = None,
                   related_object_id: int = None) -> EmailLog:
        """Log email sending attempt."""
        return EmailLog.objects.create(
            recipient_email=recipient_email,
            recipient_user=recipient_user,
            sender_email=self.from_email,
            sender_user=sender_user,
            subject=subject,
            content=content,
            html_content=html_content,
            status=status,
            error_message=error_message,
            email_type=email_type,
            related_object_id=related_object_id
        )
    
    def send_simple_email(self, 
                         to_emails: List[str], 
                         subject: str, 
                         message: str,
                         from_email: Optional[str] = None,
                         fail_silently: bool = False,
                         email_type: str = "",
                         recipient_user: User = None,
                         sender_user: User = None,
                         related_object_id: int = None) -> bool:
        """
        Send a simple text email with logging.
        """
        email_log = None
        try:
            # Create email log
            email_log = self._log_email(
                recipient_email=to_emails[0] if to_emails else "",
                subject=subject,
                content=message,
                email_type=email_type,
                recipient_user=recipient_user,
                sender_user=sender_user,
                related_object_id=related_object_id
            )
            
            result = send_mail(
                subject=subject,
                message=message,
                from_email=from_email or self.from_email,
                recipient_list=to_emails,
                fail_silently=fail_silently
            )
            
            # Update log on success
            if result > 0:
                email_log.status = 'sent'
                email_log.sent_at = timezone.now()
                email_log.save()
                logger.info(f"Email sent successfully to {', '.join(to_emails)}")
                return True
            else:
                email_log.status = 'failed'
                email_log.error_message = 'Email sending returned 0 (no emails sent)'
                email_log.save()
                return False
            
        except Exception as e:
            error_msg = str(e)
            logger.error(f"Failed to send email: {error_msg}")
            
            # Update log on failure
            if email_log:
                email_log.status = 'failed'
                email_log.error_message = error_msg
                email_log.save()
            
            if not fail_silently:
                raise
            return False
    
    def send_html_email(self,
                       to_emails: List[str],
                       subject: str,
                       html_content: str,
                       text_content: Optional[str] = None,
                       from_email: Optional[str] = None,
                       attachments: Optional[List] = None,
                       email_type: str = "",
                       recipient_user: User = None,
                       sender_user: User = None,
                       related_object_id: int = None) -> bool:
        """
        Send an HTML email with optional text fallback and logging.
        """
        email_log = None
        try:
            # Create email log
            email_log = self._log_email(
                recipient_email=to_emails[0] if to_emails else "",
                subject=subject,
                content=text_content or "",
                html_content=html_content,
                email_type=email_type,
                recipient_user=recipient_user,
                sender_user=sender_user,
                related_object_id=related_object_id
            )
            
            email = EmailMultiAlternatives(
                subject=subject,
                body=text_content or '',
                from_email=from_email or self.from_email,
                to=to_emails
            )
            
            email.attach_alternative(html_content, "text/html")
            
            if attachments:
                for attachment in attachments:
                    email.attach_file(attachment)
            
            result = email.send()
            
            # Update log on success
            if result > 0:
                email_log.status = 'sent'
                email_log.sent_at = timezone.now()
                email_log.save()
                logger.info(f"HTML email sent successfully to {', '.join(to_emails)}")
                return True
            else:
                email_log.status = 'failed'
                email_log.error_message = 'Email sending returned 0 (no emails sent)'
                email_log.save()
                return False
            
        except Exception as e:
            error_msg = str(e)
            logger.error(f"Failed to send HTML email: {error_msg}")
            
            # Update log on failure
            if email_log:
                email_log.status = 'failed'
                email_log.error_message = error_msg
                email_log.save()
            
            raise
    
    def send_template_email(self,
                           template_name: str,
                           to_emails: List[str],
                           context: Dict[str, Any],
                           from_email: Optional[str] = None,
                           recipient_user: User = None,
                           sender_user: User = None,
                           related_object_id: int = None) -> bool:
        """
        Send email using a MessageTemplate with proper context rendering.
        """
        try:
            template = MessageTemplate.objects.get(
                name=template_name, 
                is_active=True
            )
            
            # Render subject and content with context
            subject_template = Template(template.subject_template)
            content_template = Template(template.content_template)
            
            subject = subject_template.render(Context(context))
            content = content_template.render(Context(context))
            
            return self.send_simple_email(
                to_emails=to_emails,
                subject=subject,
                message=content,
                from_email=from_email,
                email_type=f"template_{template.template_type}",
                recipient_user=recipient_user,
                sender_user=sender_user,
                related_object_id=related_object_id
            )
            
        except MessageTemplate.DoesNotExist:
            logger.error(f"Template '{template_name}' not found")
            raise ValueError(f"Email template '{template_name}' not found")
        except Exception as e:
            logger.error(f"Failed to send template email: {str(e)}")
            raise
    
    def send_user_notification(self,
                              user: User,
                              subject: str,
                              message: str,
                              sender: Optional[User] = None,
                              save_to_messages: bool = True,
                              email_type: str = "notification",
                              related_object_id: int = None) -> bool:
        """
        Send email notification to a user and optionally save to internal messages.
        """
        try:
            # Send email
            email_sent = self.send_simple_email(
                to_emails=[user.email],
                subject=subject,
                message=message,
                email_type=email_type,
                recipient_user=user,
                sender_user=sender,
                related_object_id=related_object_id
            )
            
            # Save to internal message system if requested
            if save_to_messages and sender:
                Message.objects.create(
                    sender=sender,
                    recipient=user,
                    subject=subject,
                    content=message
                )
            
            return email_sent
            
        except Exception as e:
            logger.error(f"Failed to send user notification: {str(e)}")
            raise


class RecruitmentEmailService(EmailService):
    """Specialized email service for recruitment-specific communications."""
    
    def send_welcome_email(self, user: User) -> bool:
        """Send welcome email to newly registered user."""
        context = {
            'user_name': user.get_full_name(),
            'first_name': user.first_name,
            'portal_url': f'{settings.SITE_URL}/applicant/' if hasattr(settings, 'SITE_URL') else 'http://localhost:8000/applicant/',
            'support_email': getattr(settings, 'ADMIN_EMAIL', 'support@blueforcerecruit.com')
        }
        
        try:
            html_content = f"""
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
                    .header {{ background: #1e3a8a; color: white; padding: 20px; text-align: center; }}
                    .content {{ padding: 20px; }}
                    .welcome-box {{ background: #f0f9ff; padding: 20px; border-left: 4px solid #1e3a8a; margin: 20px 0; }}
                    .button {{ display: inline-block; background: #1e3a8a; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 10px 0; }}
                    .footer {{ background: #f8f9fa; padding: 15px; text-align: center; font-size: 12px; color: #666; }}
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>Welcome to BlueForce Recruit!</h1>
                    <p>Your journey to serve and protect begins here</p>
                </div>
                <div class="content">
                    <h2>Hello {context['first_name']}!</h2>
                    <p>Welcome to the BlueForce Recruitment System. We're excited to have you join our community of dedicated individuals committed to serving and protecting our community.</p>
                    
                    <div class="welcome-box">
                        <h3>🎯 What's Next?</h3>
                        <p><strong>Complete your application:</strong> Fill out all required information and submit your application for review.</p>
                        <p><strong>Upload documents:</strong> Provide all necessary documents including NRC, certificates, and photo.</p>
                        <p><strong>Stay updated:</strong> We'll notify you via email about your application status and next steps.</p>
                    </div>
                    
                    <p>Ready to get started? Access your applicant dashboard:</p>
                    <a href="{context['portal_url']}" class="button">Go to Dashboard</a>
                    
                    <h3>📋 Required Documents</h3>
                    <ul>
                        <li>National Registration Card (NRC)</li>
                        <li>Educational Certificates</li>
                        <li>Recent Passport Photo</li>
                        <li>Medical Certificate (if applicable)</li>
                    </ul>
                    
                    <p>If you have any questions or need assistance, please don't hesitate to contact our support team at <a href="mailto:{context['support_email']}">{context['support_email']}</a>.</p>
                </div>
                <div class="footer">
                    <p>This email was sent by BlueForce Recruit System</p>
                    <p>&copy; 2026 BlueForce Recruit. All rights reserved.</p>
                </div>
            </body>
            </html>
            """
            
            text_content = f"""
Welcome to BlueForce Recruit!

Hello {context['first_name']}!

Welcome to the BlueForce Recruitment System. We're excited to have you join our community of dedicated individuals committed to serving and protecting our community.

What's Next?
- Complete your application: Fill out all required information and submit your application for review
- Upload documents: Provide all necessary documents including NRC, certificates, and photo  
- Stay updated: We'll notify you via email about your application status and next steps

Access your applicant dashboard: {context['portal_url']}

Required Documents:
- National Registration Card (NRC)
- Educational Certificates
- Recent Passport Photo
- Medical Certificate (if applicable)

If you have any questions or need assistance, please contact our support team at {context['support_email']}.

Best regards,
The BlueForce Recruitment Team
            """.strip()
            
            return self.send_html_email(
                to_emails=[user.email],
                subject="Welcome to BlueForce Recruit - Get Started!",
                html_content=html_content,
                text_content=text_content,
                email_type="welcome",
                recipient_user=user
            )
            
        except Exception as e:
            logger.error(f"Failed to send welcome email: {str(e)}")
            return False
    
    def send_application_confirmation(self, applicant: User, application_id: str) -> bool:
        """Send application confirmation email with HTML template."""
        context = {
            'applicant_name': applicant.get_full_name(),
            'application_id': application_id,
            'submission_date': timezone.now().strftime('%B %d, %Y'),
            'portal_url': f'{settings.SITE_URL}/applicant/' if hasattr(settings, 'SITE_URL') else 'http://localhost:8000/applicant/'
        }
        
        try:
            # Try to use HTML template first
            html_content = get_application_confirmation_template()
            html_template = Template(html_content)
            rendered_html = html_template.render(Context(context))
            
            text_content = f"""
Dear {applicant.get_full_name()},

Thank you for submitting your application to BlueForce Recruit!

Application ID: {application_id}
Submitted: {context['submission_date']}
Status: Under Review

Your application is now in our system and will be reviewed by our recruitment team. We will notify you of any updates regarding your application status.

You can track your application progress by logging into your applicant portal at {context['portal_url']}.

We appreciate your interest in joining BlueForce and look forward to reviewing your application.

Best regards,
The BlueForce Recruitment Team
            """.strip()
            
            return self.send_html_email(
                to_emails=[applicant.email],
                subject=f"Application Confirmation - #{application_id}",
                html_content=rendered_html,
                text_content=text_content,
                email_type="application_confirmation",
                recipient_user=applicant,
                related_object_id=int(application_id.replace('APP', '')) if application_id.startswith('APP') else None
            )
            
        except Exception as e:
            logger.error(f"Failed to send application confirmation: {str(e)}")
            # Fallback to simple email
            return self.send_user_notification(
                user=applicant,
                subject=f"Application Confirmation - #{application_id}",
                message=text_content,
                email_type="application_confirmation"
            )
    
    def send_interview_invitation(self, 
                                 applicant: User, 
                                 interview_date: str,
                                 interview_time: str,
                                 location: str,
                                 officer: User) -> bool:
        """Send interview invitation email with HTML template."""
        context = {
            'applicant_name': applicant.get_full_name(),
            'interview_date': interview_date,
            'interview_time': interview_time,
            'location': location,
            'officer_name': officer.get_full_name(),
            'officer_email': officer.email
        }
        
        try:
            html_content = get_interview_invitation_template()
            html_template = Template(html_content)
            rendered_html = html_template.render(Context(context))
            
            text_content = f"""
Dear {applicant.get_full_name()},

Congratulations! You have been selected for an interview with BlueForce.

Interview Details:
- Date: {interview_date}
- Time: {interview_time}
- Location: {location}
- Interviewer: {officer.get_full_name()}

Please confirm your attendance by replying to this email or contacting {officer.get_full_name()} at {officer.email}.

What to bring:
- Valid identification document
- Copies of your certificates and qualifications
- Any additional documents requested

We recommend arriving 15 minutes early to complete any necessary paperwork.

We look forward to meeting you and discussing your potential role with BlueForce.

Best regards,
{officer.get_full_name()}
BlueForce Recruitment Team
            """.strip()
            
            return self.send_html_email(
                to_emails=[applicant.email],
                subject="Interview Invitation - BlueForce Recruit",
                html_content=rendered_html,
                text_content=text_content,
                email_type="interview_invitation",
                recipient_user=applicant,
                sender_user=officer
            )
            
        except Exception as e:
            logger.error(f"Failed to send interview invitation: {str(e)}")
            return False
    
    def send_document_request(self, 
                             applicant: User, 
                             documents_needed: List[str],
                             deadline: str,
                             officer: User) -> bool:
        """Send document request email with HTML template."""
        context = {
            'applicant_name': applicant.get_full_name(),
            'documents_html': '<ul>' + ''.join(f'<li>{doc}</li>' for doc in documents_needed) + '</ul>',
            'deadline': deadline,
            'officer_name': officer.get_full_name(),
            'portal_url': f'{settings.SITE_URL}/applicant/' if hasattr(settings, 'SITE_URL') else 'http://localhost:8000/applicant/'
        }
        
        try:
            html_content = get_document_request_template()
            html_template = Template(html_content)
            rendered_html = html_template.render(Context(context))
            
            text_content = f"""
Dear {applicant.get_full_name()},

To continue processing your application, we require additional documents from you.

Required Documents:
{chr(10).join(f"- {doc}" for doc in documents_needed)}

Deadline: {deadline}
Submission Method: Upload through your applicant portal

Please submit these documents by the deadline specified above to avoid any delays in processing your application.

You can upload documents at: {context['portal_url']}

If you have any questions about the required documents or need assistance with the upload process, please don't hesitate to contact us.

Best regards,
{officer.get_full_name()}
BlueForce Recruitment Team
            """.strip()
            
            return self.send_html_email(
                to_emails=[applicant.email],
                subject="Additional Documents Required - BlueForce Recruit",
                html_content=rendered_html,
                text_content=text_content,
                email_type="document_request",
                recipient_user=applicant,
                sender_user=officer
            )
            
        except Exception as e:
            logger.error(f"Failed to send document request: {str(e)}")
            return False
    
    def send_application_status_update(self, 
                                      applicant: User, 
                                      status: str,
                                      additional_info: str = "",
                                      officer: User = None) -> bool:
        """Send application status update email with HTML template."""
        context = {
            'applicant_name': applicant.get_full_name(),
            'status': status,
            'additional_info': additional_info,
            'update_date': timezone.now().strftime('%B %d, %Y'),
            'portal_url': f'{settings.SITE_URL}/applicant/' if hasattr(settings, 'SITE_URL') else 'http://localhost:8000/applicant/'
        }
        
        try:
            html_content = get_status_update_template()
            html_template = Template(html_content)
            rendered_html = html_template.render(Context(context))
            
            text_content = f"""
Dear {applicant.get_full_name()},

We wanted to update you on the status of your application with BlueForce.

Current Status: {status}
Updated: {context['update_date']}

{additional_info}

You can view your complete application details and history by logging into your applicant portal at {context['portal_url']}.

Thank you for your continued interest in BlueForce. We will keep you informed of any further updates.

Best regards,
The BlueForce Recruitment Team
            """.strip()
            
            return self.send_html_email(
                to_emails=[applicant.email],
                subject=f"Application Status Update - {status}",
                html_content=rendered_html,
                text_content=text_content,
                email_type="status_update",
                recipient_user=applicant,
                sender_user=officer
            )
            
        except Exception as e:
            logger.error(f"Failed to send status update: {str(e)}")
            return False


# Convenience instances
email_service = EmailService()
recruitment_email_service = RecruitmentEmailService()

def send_email(to_emails: List[str], subject: str, message: str, **kwargs) -> bool:
    """Quick function to send simple email."""
    return email_service.send_simple_email(to_emails, subject, message, **kwargs)

def send_html_email(to_emails: List[str], subject: str, html_content: str, **kwargs) -> bool:
    """Quick function to send HTML email."""
    return email_service.send_html_email(to_emails, subject, html_content, **kwargs)