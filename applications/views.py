from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.utils import timezone
from .models import Application, ApplicationStatusHistory
from .serializers import (
    ApplicationSerializer, ApplicationCreateSerializer, 
    ApplicationStatusUpdateSerializer, ApplicationStatusHistorySerializer
)
from communications.email_utils import recruitment_email_service

class ApplicationListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    
    def get_serializer_class(self):
        if self.request.method == 'POST':
            return ApplicationCreateSerializer
        return ApplicationSerializer
    
    def get_queryset(self):
        if self.request.user.is_officer:
            return Application.objects.all()
        return Application.objects.filter(applicant=self.request.user)

class ApplicationDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = ApplicationSerializer
    
    def get_queryset(self):
        if self.request.user.is_officer:
            return Application.objects.all()
        return Application.objects.filter(applicant=self.request.user)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def submit_application(request, pk):
    application = get_object_or_404(Application, pk=pk, applicant=request.user)
    
    if not application.is_complete:
        return Response({
            'error': 'Application is incomplete. Please fill all required fields.'
        }, status=status.HTTP_400_BAD_REQUEST)
    
    if application.status != 'draft':
        return Response({
            'error': 'Application has already been submitted.'
        }, status=status.HTTP_400_BAD_REQUEST)
    
    application.status = 'submitted'
    application.submitted_at = timezone.now()
    application.save()
    
    # Create status history
    ApplicationStatusHistory.objects.create(
        application=application,
        status='submitted',
        changed_by=request.user,
        notes='Application submitted by applicant'
    )
    
    # Send confirmation email
    try:
        recruitment_email_service.send_application_confirmation(
            applicant=request.user,
            application_id=f"APP{application.id:06d}"
        )
    except Exception as e:
        # Log error but don't fail the submission
        import logging
        logger = logging.getLogger(__name__)
        logger.error(f"Failed to send confirmation email: {str(e)}")
    
    return Response({
        'message': 'Application submitted successfully',
        'application': ApplicationSerializer(application).data
    })

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def update_application_status(request, pk):
    if not request.user.is_officer:
        return Response({
            'error': 'Only recruitment officers can update application status.'
        }, status=status.HTTP_403_FORBIDDEN)
    
    application = get_object_or_404(Application, pk=pk)
    serializer = ApplicationStatusUpdateSerializer(
        application, data=request.data, 
        context={'request': request}, partial=True
    )
    
    if serializer.is_valid():
        old_status = application.status
        application = serializer.save()
        application.reviewed_by = request.user
        application.reviewed_at = timezone.now()
        application.save()
        
        # Send status update email if status changed
        if old_status != application.status:
            try:
                additional_info = request.data.get('notes', '')
                recruitment_email_service.send_application_status_update(
                    applicant=application.applicant,
                    status=application.get_status_display(),
                    additional_info=additional_info,
                    officer=request.user
                )
            except Exception as e:
                # Log error but don't fail the status update
                import logging
                logger = logging.getLogger(__name__)
                logger.error(f"Failed to send status update email: {str(e)}")
        
        return Response({
            'message': 'Application status updated successfully',
            'application': ApplicationSerializer(application).data
        })
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def application_status_history(request, pk):
    application = get_object_or_404(Application, pk=pk)
    
    # Check permissions
    if not (request.user == application.applicant or request.user.is_officer):
        return Response({
            'error': 'Permission denied.'
        }, status=status.HTTP_403_FORBIDDEN)
    
    history = ApplicationStatusHistory.objects.filter(application=application)
    serializer = ApplicationStatusHistorySerializer(history, many=True)
    return Response(serializer.data)