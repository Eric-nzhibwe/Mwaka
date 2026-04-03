from rest_framework import serializers
from .models import Application, ApplicationStatusHistory
from accounts.serializers import UserProfileSerializer

class ApplicationSerializer(serializers.ModelSerializer):
    applicant_name = serializers.CharField(source='applicant.get_full_name', read_only=True)
    applicant_email = serializers.CharField(source='applicant.email', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    position_display = serializers.CharField(source='get_position_applied_display', read_only=True)
    
    class Meta:
        model = Application
        fields = '__all__'
        read_only_fields = ['applicant', 'submitted_at', 'reviewed_by', 'reviewed_at']

class ApplicationCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Application
        fields = ['position_applied', 'education_level', 'institution_name', 
                 'graduation_year', 'grade_gpa']
    
    def create(self, validated_data):
        validated_data['applicant'] = self.context['request'].user
        return super().create(validated_data)

class ApplicationStatusUpdateSerializer(serializers.ModelSerializer):
    notes = serializers.CharField(required=False, allow_blank=True)
    
    class Meta:
        model = Application
        fields = ['status', 'review_notes']
    
    def update(self, instance, validated_data):
        notes = validated_data.pop('notes', '')
        application = super().update(instance, validated_data)
        
        # Create status history entry
        ApplicationStatusHistory.objects.create(
            application=application,
            status=application.status,
            changed_by=self.context['request'].user,
            notes=notes
        )
        
        return application

class ApplicationStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(source='changed_by.get_full_name', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    
    class Meta:
        model = ApplicationStatusHistory
        fields = '__all__'