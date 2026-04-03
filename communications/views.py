from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.db.models import Q
from django.contrib.auth import get_user_model
from .models import Message, MessageTemplate, EmailLog
from .serializers import MessageSerializer, MessageCreateSerializer, MessageTemplateSerializer
from .email_utils import email_service, recruitment_email_service
import logging

User = get_user_model()
logger = logging.getLogger(__name__)

class MessageListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = MessageSerializer
    
    def get_queryset(self):
        user = self.request.user
        return Message.objects.filter(
            Q(sender=user) | Q(recipient=user)
        ).distinct()

class MessageCreateView(generics.CreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = MessageCreateSerializer

class MessageDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = MessageSerializer
    
    def get_queryset(self):
        user = self.request.user
        return Message.objects.filter(
            Q(sender=user) | Q(recipient=user)
        )
    
    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        
        # Mark as read if the current user is the recipient
        if instance.recipient == request.user and not instance.is_read:
            instance.is_read = True
            instance.read_at = timezone.now()
            instance.save()
        
        serializer = self.get_serializer(instance)
        return Response(serializer.data)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def inbox_messages(request):
    """Get messages received by the current user"""
    messages = Message.objects.filter(recipient=request.user)
    serializer = MessageSerializer(messages, many=True)
    return Response(serializer.data)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def sent_messages(request):
    """Get messages sent by the current user"""
    messages = Message.objects.filter(sender=request.user)
    serializer = MessageSerializer(messages, many=True)
    return Response(serializer.data)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def unread_count(request):
    """Get count of unread messages for the current user"""
    count = Message.objects.filter(recipient=request.user, is_read=False).count()
    return Response({'unread_count': count})

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def mark_as_read(request, pk):
    """Mark a specific message as read"""
    message = get_object_or_404(Message, pk=pk, recipient=request.user)
    
    if not message.is_read:
        message.is_read = True
        message.read_at = timezone.now()
        message.save()
    
    return Response({'message': 'Message marked as read'})

class MessageTemplateListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = MessageTemplateSerializer
    queryset = MessageTemplate.objects.filter(is_active=True)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_template(request, template_type):
    """Get a message template by type"""
    if not request.user.is_officer:
        return Response({
            'error': 'Only recruitment officers can access templates.'
        }, status=status.HTTP_403_FORBIDDEN)
    
    template = MessageTemplate.objects.filter(
        template_type=template_type, 
        is_active=True
    ).first()
    
    if not template:
        return Response({
            'error': 'Template not found'
        }, status=status.HTTP_404_NOT_FOUND)
    
    serializer = MessageTemplateSerializer(template)
    return Response(serializer.data)

# Email sending endpoints

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_email(request):
    """Send a simple email"""
    try:
        to_emails = request.data.get('to_emails', [])
        subject = request.data.get('subject', '')
        message = request.data.get('message', '')
        
        if not to_emails or not subject or not message:
            return Response({
                'error': 'to_emails, subject, and message are required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        success = email_service.send_simple_email(
            to_emails=to_emails,
            subject=subject,
            message=message
        )
        
        # Log the email
        for email in to_emails:
            EmailLog.objects.create(
                recipient_email=email,
                sender_user=request.user,
                subject=subject,
                content=message,
                status='sent' if success else 'failed'
            )
        
        return Response({
            'success': success,
            'message': 'Email sent successfully' if success else 'Failed to send email'
        })
        
    except Exception as e:
        logger.error(f"Error sending email: {str(e)}")
        return Response({
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_template_email(request):
    """Send email using a template"""
    if not request.user.is_officer:
        return Response({
            'error': 'Only recruitment officers can send template emails.'
        }, status=status.HTTP_403_FORBIDDEN)
    
    try:
        template_name = request.data.get('template_name')
        to_emails = request.data.get('to_emails', [])
        context = request.data.get('context', {})
        
        if not template_name or not to_emails:
            return Response({
                'error': 'template_name and to_emails are required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        success = email_service.send_template_email(
            template_name=template_name,
            to_emails=to_emails,
            context=context
        )
        
        # Log the email
        template = MessageTemplate.objects.get(name=template_name, is_active=True)
        for email in to_emails:
            EmailLog.objects.create(
                recipient_email=email,
                sender_user=request.user,
                subject=template.subject_template,
                content=template.content_template,
                template_used=template,
                status='sent' if success else 'failed'
            )
        
        return Response({
            'success': success,
            'message': 'Template email sent successfully' if success else 'Failed to send template email'
        })
        
    except Exception as e:
        logger.error(f"Error sending template email: {str(e)}")
        return Response({
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_application_confirmation(request):
    """Send application confirmation email"""
    if not request.user.is_officer:
        return Response({
            'error': 'Only recruitment officers can send confirmation emails.'
        }, status=status.HTTP_403_FORBIDDEN)
    
    try:
        applicant_id = request.data.get('applicant_id')
        application_id = request.data.get('application_id')
        
        if not applicant_id or not application_id:
            return Response({
                'error': 'applicant_id and application_id are required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        applicant = get_object_or_404(User, id=applicant_id)
        
        success = recruitment_email_service.send_application_confirmation(
            applicant=applicant,
            application_id=application_id
        )
        
        return Response({
            'success': success,
            'message': 'Confirmation email sent successfully' if success else 'Failed to send confirmation email'
        })
        
    except Exception as e:
        logger.error(f"Error sending confirmation email: {str(e)}")
        return Response({
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_interview_invitation(request):
    """Send interview invitation email"""
    if not request.user.is_officer:
        return Response({
            'error': 'Only recruitment officers can send interview invitations.'
        }, status=status.HTTP_403_FORBIDDEN)
    
    try:
        applicant_id = request.data.get('applicant_id')
        interview_date = request.data.get('interview_date')
        interview_time = request.data.get('interview_time')
        location = request.data.get('location')
        
        if not all([applicant_id, interview_date, interview_time, location]):
            return Response({
                'error': 'applicant_id, interview_date, interview_time, and location are required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        applicant = get_object_or_404(User, id=applicant_id)
        
        success = recruitment_email_service.send_interview_invitation(
            applicant=applicant,
            interview_date=interview_date,
            interview_time=interview_time,
            location=location,
            officer=request.user
        )
        
        return Response({
            'success': success,
            'message': 'Interview invitation sent successfully' if success else 'Failed to send interview invitation'
        })
        
    except Exception as e:
        logger.error(f"Error sending interview invitation: {str(e)}")
        return Response({
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_document_request(request):
    """Send document request email"""
    if not request.user.is_officer:
        return Response({
            'error': 'Only recruitment officers can send document requests.'
        }, status=status.HTTP_403_FORBIDDEN)
    
    try:
        applicant_id = request.data.get('applicant_id')
        documents_needed = request.data.get('documents_needed', [])
        deadline = request.data.get('deadline')
        
        if not all([applicant_id, documents_needed, deadline]):
            return Response({
                'error': 'applicant_id, documents_needed, and deadline are required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        applicant = get_object_or_404(User, id=applicant_id)
        
        success = recruitment_email_service.send_document_request(
            applicant=applicant,
            documents_needed=documents_needed,
            deadline=deadline,
            officer=request.user
        )
        
        return Response({
            'success': success,
            'message': 'Document request sent successfully' if success else 'Failed to send document request'
        })
        
    except Exception as e:
        logger.error(f"Error sending document request: {str(e)}")
        return Response({
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_status_update(request):
    """Send application status update email"""
    if not request.user.is_officer:
        return Response({
            'error': 'Only recruitment officers can send status updates.'
        }, status=status.HTTP_403_FORBIDDEN)
    
    try:
        applicant_id = request.data.get('applicant_id')
        status_text = request.data.get('status')
        additional_info = request.data.get('additional_info', '')
        
        if not applicant_id or not status_text:
            return Response({
                'error': 'applicant_id and status are required'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        applicant = get_object_or_404(User, id=applicant_id)
        
        success = recruitment_email_service.send_application_status_update(
            applicant=applicant,
            status=status_text,
            additional_info=additional_info,
            officer=request.user
        )
        
        return Response({
            'success': success,
            'message': 'Status update sent successfully' if success else 'Failed to send status update'
        })
        
    except Exception as e:
        logger.error(f"Error sending status update: {str(e)}")
        return Response({
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def email_logs(request):
    """Get email logs for the current user"""
    if not request.user.is_officer:
        return Response({
            'error': 'Only recruitment officers can view email logs.'
        }, status=status.HTTP_403_FORBIDDEN)
    
    logs = EmailLog.objects.filter(sender_user=request.user).order_by('-sent_at')[:50]
    
    data = []
    for log in logs:
        data.append({
            'id': log.id,
            'recipient_email': log.recipient_email,
            'subject': log.subject,
            'status': log.status,
            'sent_at': log.sent_at,
            'error_message': log.error_message
        })
    
    return Response(data)