"""
HTML email templates for the BlueForce Recruit system.
"""

def get_base_template():
    """Base HTML template for all emails."""
    return """
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ subject }}</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f4f4f4;
        }
        .email-container {
            background-color: white;
            padding: 30px;
            border-radius: 10px;
            box-shadow: 0 0 10px rgba(0,0,0,0.1);
        }
        .header {
            text-align: center;
            border-bottom: 3px solid #1e3a8a;
            padding-bottom: 20px;
            margin-bottom: 30px;
        }
        .logo {
            font-size: 24px;
            font-weight: bold;
            color: #1e3a8a;
            margin-bottom: 10px;
        }
        .content {
            margin-bottom: 30px;
        }
        .highlight {
            background-color: #f0f9ff;
            padding: 15px;
            border-left: 4px solid #1e3a8a;
            margin: 20px 0;
        }
        .button {
            display: inline-block;
            background-color: #1e3a8a;
            color: white;
            padding: 12px 24px;
            text-decoration: none;
            border-radius: 5px;
            margin: 20px 0;
        }
        .footer {
            border-top: 1px solid #ddd;
            padding-top: 20px;
            text-align: center;
            font-size: 12px;
            color: #666;
        }
        .document-list {
            background-color: #f8f9fa;
            padding: 15px;
            border-radius: 5px;
            margin: 15px 0;
        }
        .document-list ul {
            margin: 0;
            padding-left: 20px;
        }
    </style>
</head>
<body>
    <div class="email-container">
        <div class="header">
            <div class="logo">BlueForce Recruit</div>
            <div>Professional Recruitment Services</div>
        </div>
        
        <div class="content">
            {{ content }}
        </div>
        
        <div class="footer">
            <p>This email was sent by BlueForce Recruit</p>
            <p>If you have any questions, please contact us at support@blueforcerecruit.com</p>
            <p>&copy; 2026 BlueForce Recruit. All rights reserved.</p>
        </div>
    </div>
</body>
</html>
    """

def get_application_confirmation_template():
    """HTML template for application confirmation."""
    content = """
        <h2>Application Confirmation</h2>
        
        <p>Dear {{ applicant_name }},</p>
        
        <p>Thank you for submitting your application to BlueForce Recruit!</p>
        
        <div class="highlight">
            <strong>Application ID:</strong> {{ application_id }}<br>
            <strong>Submitted:</strong> {{ submission_date }}<br>
            <strong>Status:</strong> Under Review
        </div>
        
        <p>Your application is now in our system and will be reviewed by our recruitment team. We will notify you of any updates regarding your application status.</p>
        
        <p>You can track your application progress by logging into your applicant portal:</p>
        
        <a href="{{ portal_url }}" class="button">View Application Status</a>
        
        <p>We appreciate your interest in joining BlueForce and look forward to reviewing your application.</p>
        
        <p>Best regards,<br>
        The BlueForce Recruitment Team</p>
    """
    
    return get_base_template().replace('{{ content }}', content)

def get_interview_invitation_template():
    """HTML template for interview invitation."""
    content = """
        <h2>Interview Invitation</h2>
        
        <p>Dear {{ applicant_name }},</p>
        
        <p><strong>Congratulations!</strong> You have been selected for an interview with BlueForce.</p>
        
        <div class="highlight">
            <h3>Interview Details</h3>
            <strong>Date:</strong> {{ interview_date }}<br>
            <strong>Time:</strong> {{ interview_time }}<br>
            <strong>Location:</strong> {{ location }}<br>
            <strong>Interviewer:</strong> {{ officer_name }}
        </div>
        
        <p>Please confirm your attendance by replying to this email or contacting {{ officer_name }} directly at {{ officer_email }}.</p>
        
        <p><strong>What to bring:</strong></p>
        <ul>
            <li>Valid identification document</li>
            <li>Copies of your certificates and qualifications</li>
            <li>Any additional documents requested</li>
        </ul>
        
        <p>We recommend arriving 15 minutes early to complete any necessary paperwork.</p>
        
        <p>We look forward to meeting you and discussing your potential role with BlueForce.</p>
        
        <p>Best regards,<br>
        {{ officer_name }}<br>
        BlueForce Recruitment Team</p>
    """
    
    return get_base_template().replace('{{ content }}', content)

def get_document_request_template():
    """HTML template for document request."""
    content = """
        <h2>Additional Documents Required</h2>
        
        <p>Dear {{ applicant_name }},</p>
        
        <p>To continue processing your application, we require additional documents from you.</p>
        
        <div class="document-list">
            <h3>Required Documents:</h3>
            {{ documents_html }}
        </div>
        
        <div class="highlight">
            <strong>Deadline:</strong> {{ deadline }}<br>
            <strong>Submission Method:</strong> Upload through your applicant portal
        </div>
        
        <p>Please submit these documents by the deadline specified above to avoid any delays in processing your application.</p>
        
        <a href="{{ portal_url }}" class="button">Upload Documents</a>
        
        <p>If you have any questions about the required documents or need assistance with the upload process, please don't hesitate to contact us.</p>
        
        <p>Best regards,<br>
        {{ officer_name }}<br>
        BlueForce Recruitment Team</p>
    """
    
    return get_base_template().replace('{{ content }}', content)

def get_status_update_template():
    """HTML template for application status updates."""
    content = """
        <h2>Application Status Update</h2>
        
        <p>Dear {{ applicant_name }},</p>
        
        <p>We wanted to update you on the status of your application with BlueForce.</p>
        
        <div class="highlight">
            <strong>Current Status:</strong> {{ status }}<br>
            <strong>Updated:</strong> {{ update_date }}
        </div>
        
        {% if additional_info %}
        <p>{{ additional_info }}</p>
        {% endif %}
        
        <p>You can view your complete application details and history by logging into your applicant portal:</p>
        
        <a href="{{ portal_url }}" class="button">View Application Details</a>
        
        <p>Thank you for your continued interest in BlueForce. We will keep you informed of any further updates.</p>
        
        <p>Best regards,<br>
        The BlueForce Recruitment Team</p>
    """
    
    return get_base_template().replace('{{ content }}', content)

def get_rejection_template():
    """HTML template for application rejection."""
    content = """
        <h2>Application Update</h2>
        
        <p>Dear {{ applicant_name }},</p>
        
        <p>Thank you for your interest in joining BlueForce and for taking the time to submit your application.</p>
        
        <p>After careful consideration of your application and qualifications, we regret to inform you that we will not be moving forward with your application at this time.</p>
        
        <div class="highlight">
            <p>This decision does not reflect on your qualifications or potential. We received many strong applications for this position, and the selection process was highly competitive.</p>
        </div>
        
        <p>We encourage you to:</p>
        <ul>
            <li>Apply for future positions that match your skills and experience</li>
            <li>Keep your profile updated in our system</li>
            <li>Continue developing your professional skills</li>
        </ul>
        
        <p>We will keep your application on file and may contact you if suitable opportunities arise in the future.</p>
        
        <p>Thank you again for your interest in BlueForce. We wish you success in your career endeavors.</p>
        
        <p>Best regards,<br>
        The BlueForce Recruitment Team</p>
    """
    
    return get_base_template().replace('{{ content }}', content)

def get_selection_template():
    """HTML template for successful selection."""
    content = """
        <h2>Congratulations - You've Been Selected!</h2>
        
        <p>Dear {{ applicant_name }},</p>
        
        <p><strong>Congratulations!</strong> We are pleased to inform you that you have been successfully selected to join BlueForce.</p>
        
        <div class="highlight">
            <h3>Next Steps</h3>
            <p>Our HR team will contact you within the next 2-3 business days with:</p>
            <ul>
                <li>Formal offer letter</li>
                <li>Employment contract details</li>
                <li>Onboarding information</li>
                <li>Start date confirmation</li>
            </ul>
        </div>
        
        <p>In the meantime, please ensure all your documents are up to date in our system and be prepared to provide any additional information that may be requested.</p>
        
        <a href="{{ portal_url }}" class="button">Access Your Portal</a>
        
        <p>We are excited to welcome you to the BlueForce team and look forward to working with you.</p>
        
        <p>Best regards,<br>
        {{ officer_name }}<br>
        BlueForce Recruitment Team</p>
    """
    
    return get_base_template().replace('{{ content }}', content)