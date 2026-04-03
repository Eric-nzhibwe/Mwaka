from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import Document
from .serializers import DocumentSerializer, DocumentUploadSerializer, DocumentReviewSerializer

class DocumentListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = DocumentSerializer
    
    def get_queryset(self):
        if self.request.user.is_officer:
            return Document.objects.all()
        return Document.objects.filter(applicant=self.request.user)

class DocumentUploadView(generics.CreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = DocumentUploadSerializer
    
    def create(self, request, *args, **kwargs):
        # Check if document of this type already exists for the user
        document_type = request.data.get('document_type')
        existing_doc = Document.objects.filter(
            applicant=request.user, 
            document_type=document_type
        ).first()
        
        if existing_doc:
            # Update existing document
            serializer = self.get_serializer(existing_doc, data=request.data, partial=True)
            if serializer.is_valid():
                # Delete old file
                if existing_doc.file:
                    existing_doc.file.delete()
                
                serializer.save()
                return Response({
                    'message': 'Document updated successfully',
                    'document': DocumentSerializer(serializer.instance, context={'request': request}).data
                }, status=status.HTTP_200_OK)
        else:
            # Create new document
            serializer = self.get_serializer(data=request.data)
            if serializer.is_valid():
                serializer.save()
                return Response({
                    'message': 'Document uploaded successfully',
                    'document': DocumentSerializer(serializer.instance, context={'request': request}).data
                }, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class DocumentDetailView(generics.RetrieveDestroyAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = DocumentSerializer
    
    def get_queryset(self):
        if self.request.user.is_officer:
            return Document.objects.all()
        return Document.objects.filter(applicant=self.request.user)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def review_document(request, pk):
    if not request.user.is_officer:
        return Response({
            'error': 'Only recruitment officers can review documents.'
        }, status=status.HTTP_403_FORBIDDEN)
    
    document = get_object_or_404(Document, pk=pk)
    serializer = DocumentReviewSerializer(
        document, data=request.data, 
        context={'request': request}, partial=True
    )
    
    if serializer.is_valid():
        serializer.save()
        return Response({
            'message': 'Document review completed',
            'document': DocumentSerializer(document, context={'request': request}).data
        })
    
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def document_summary(request):
    """Get document upload summary for the current user"""
    if request.user.is_officer:
        return Response({
            'error': 'This endpoint is for applicants only.'
        }, status=status.HTTP_403_FORBIDDEN)
    
    document_types = ['nrc', 'certificate', 'photo', 'medical']
    summary = {}
    
    for doc_type in document_types:
        document = Document.objects.filter(
            applicant=request.user, 
            document_type=doc_type
        ).first()
        
        summary[doc_type] = {
            'uploaded': document is not None,
            'status': document.status if document else 'not_uploaded',
            'id': document.id if document else None
        }
    
    return Response(summary)