// Police Recruiting System - Django Backend Integration

// API Configuration
const API_BASE_URL = window.location.origin;
const API_ENDPOINTS = {
    auth: {
        login: '/api/auth/login/',
        register: '/api/auth/register/',
        logout: '/api/auth/logout/',
        profile: '/api/auth/profile/',
        updateProfile: '/api/auth/profile/update/'
    },
    applications: {
        list: '/api/applications/',
        create: '/api/applications/',
        detail: (id) => `/api/applications/${id}/`,
        submit: (id) => `/api/applications/${id}/submit/`,
        updateStatus: (id) => `/api/applications/${id}/update-status/`,
        history: (id) => `/api/applications/${id}/history/`
    },
    documents: {
        list: '/api/documents/',
        upload: '/api/documents/upload/',
        detail: (id) => `/api/documents/${id}/`,
        review: (id) => `/api/documents/${id}/review/`,
        summary: '/api/documents/summary/'
    },
    communications: {
        messages: '/api/communications/messages/',
        create: '/api/communications/messages/create/',
        detail: (id) => `/api/communications/messages/${id}/`,
        inbox: '/api/communications/inbox/',
        sent: '/api/communications/sent/',
        unreadCount: '/api/communications/unread-count/',
        markRead: (id) => `/api/communications/messages/${id}/read/`,
        templates: '/api/communications/templates/',
        getTemplate: (type) => `/api/communications/templates/${type}/`
    }
};

// Utility Functions
function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
        const cookies = document.cookie.split(';');
        for (let i = 0; i < cookies.length; i++) {
            const cookie = cookies[i].trim();
            if (cookie.substring(0, name.length + 1) === (name + '=')) {
                cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                break;
            }
        }
    }
    return cookieValue;
}

async function apiRequest(url, options = {}) {
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCookie('csrftoken')
        },
        credentials: 'include'
    };

    const config = {
        ...defaultOptions,
        ...options,
        headers: {
            ...defaultOptions.headers,
            ...options.headers
        }
    };

    try {
        const response = await fetch(API_BASE_URL + url, config);
        
        if (response.status === 401) {
            // Unauthorized - redirect to login
            window.location.href = '/';
            return null;
        }

        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || data.message || 'Request failed');
        }

        return data;
    } catch (error) {
        console.error('API Request Error:', error);
        throw error;
    }
}

// Authentication Functions
async function handleLogin(event) {
    event.preventDefault();
    
    const form = event.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Logging in...';
    submitBtn.disabled = true;
    
    try {
        const formData = {
            email: document.getElementById('loginEmail').value,
            password: document.getElementById('loginPassword').value
        };
        
        const response = await apiRequest(API_ENDPOINTS.auth.login, {
            method: 'POST',
            body: JSON.stringify(formData)
        });
        
        if (response) {
            showNotification('Login successful!', 'success');
            
            // Redirect based on user type
            if (response.user.user_type === 'applicant') {
                window.location.href = '/applicant/';
            } else if (response.user.user_type === 'officer') {
                window.location.href = '/officer/';
            }
        }
    } catch (error) {
        showNotification('Login failed: ' + error.message, 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

async function handleRegister(event) {
    event.preventDefault();
    
    const form = event.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Registering...';
    submitBtn.disabled = true;
    
    try {
        const fullName = document.getElementById('regFullName').value;
        const nameParts = fullName.split(' ');
        
        const formData = {
            username: document.getElementById('regEmail').value,
            email: document.getElementById('regEmail').value,
            first_name: nameParts[0] || '',
            last_name: nameParts.slice(1).join(' ') || '',
            password: document.getElementById('regPassword').value,
            confirm_password: document.getElementById('regConfirmPassword').value,
            nrc_number: document.getElementById('regNRC').value,
            phone_number: document.getElementById('regPhone').value,
            address: document.getElementById('regAddress').value
        };
        
        const response = await apiRequest(API_ENDPOINTS.auth.register, {
            method: 'POST',
            body: JSON.stringify(formData)
        });
        
        if (response) {
            showNotification('Registration successful! Please login.', 'success');
            switchToLogin();
            form.reset();
        }
    } catch (error) {
        showNotification('Registration failed: ' + error.message, 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

async function logout() {
    try {
        await apiRequest(API_ENDPOINTS.auth.logout, {
            method: 'POST'
        });
    } catch (error) {
        console.error('Logout error:', error);
    } finally {
        window.location.href = '/';
    }
}

// Check Authentication
async function checkAuth() {
    try {
        const response = await apiRequest(API_ENDPOINTS.auth.profile);
        return response;
    } catch (error) {
        // If on a protected page without auth, redirect to home
        const protectedPages = ['/applicant/', '/officer/'];
        const currentPath = window.location.pathname;
        
        if (protectedPages.some(page => currentPath.includes(page))) {
            window.location.href = '/';
        }
        return null;
    }
}
// Applicant Dashboard Functions
async function initializeApplicantDashboard() {
    const user = await checkAuth();
    if (!user) return;
    
    await loadApplicantData(user);
    await updateApplicantStats(user);
    await loadRecentActivity();
    populateApplicationForm(user);
}

async function loadApplicantData(user) {
    // Update profile information
    const profileFields = {
        'profileFullName': `${user.first_name} ${user.last_name}`,
        'profileNRC': user.nrc_number,
        'profileEmail': user.email,
        'profilePhone': user.phone_number,
        'profileAddress': user.address
    };

    Object.entries(profileFields).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.value = value || '';
    });

    // Update user name display
    const userNameElements = document.querySelectorAll('#userName');
    userNameElements.forEach(el => {
        if (el) el.textContent = `${user.first_name} ${user.last_name}`;
    });
}

async function updateApplicantStats(user) {
    try {
        // Get user's applications
        const applications = await apiRequest(API_ENDPOINTS.applications.list);
        const userApplication = applications.length > 0 ? applications[0] : null;

        // Get document summary
        const docSummary = await apiRequest(API_ENDPOINTS.documents.summary);
        
        // Get unread messages count
        const unreadData = await apiRequest(API_ENDPOINTS.communications.unreadCount);

        // Update stats
        const applicationStatus = document.getElementById('applicationStatus');
        if (applicationStatus) {
            applicationStatus.textContent = userApplication ? 
                userApplication.status_display : 'Not Started';
        }

        const documentsCount = document.getElementById('documentsCount');
        if (documentsCount) {
            let uploadedCount = 0;
            Object.values(docSummary).forEach(doc => {
                if (doc.uploaded) uploadedCount++;
            });
            documentsCount.textContent = `${uploadedCount}/4`;
        }

        const unreadMessagesCount = document.getElementById('unreadMessages');
        if (unreadMessagesCount) {
            unreadMessagesCount.textContent = unreadData.unread_count;
        }

        // Update messages badge
        const messagesBadge = document.getElementById('messagesBadge');
        if (messagesBadge) {
            messagesBadge.textContent = unreadData.unread_count;
        }

    } catch (error) {
        console.error('Error updating stats:', error);
    }
}

async function loadRecentActivity() {
    // For now, show a placeholder. In a full implementation, 
    // you might have a notifications/activity endpoint
    const activityContainer = document.getElementById('recentActivity');
    if (!activityContainer) return;

    activityContainer.innerHTML = `
        <div class="activity-item">
            <strong>Welcome!</strong>
            <p style="margin: 0; color: var(--gray-600); font-size: 0.8rem;">
                Complete your application to get started.
            </p>
            <small style="color: var(--gray-500);">
                ${new Date().toLocaleDateString()}
            </small>
        </div>
    `;
}

function populateApplicationForm(user) {
    // Pre-fill form with user data
    const formFields = {
        'appFullName': `${user.first_name} ${user.last_name}`,
        'appNRC': user.nrc_number,
        'appEmail': user.email,
        'appPhone': user.phone_number,
        'appAddress': user.address
    };

    Object.entries(formFields).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.value = value || '';
    });
}

async function submitApplication(event) {
    event.preventDefault();
    
    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';
    submitBtn.disabled = true;
    
    try {
        const formData = {
            position_applied: document.getElementById('appPosition').value,
            education_level: document.getElementById('appEducationLevel').value,
            institution_name: document.getElementById('appInstitution').value,
            graduation_year: parseInt(document.getElementById('appGraduationYear').value),
            grade_gpa: document.getElementById('appGrade').value
        };

        // First create/update the application
        const response = await apiRequest(API_ENDPOINTS.applications.create, {
            method: 'POST',
            body: JSON.stringify(formData)
        });

        if (response) {
            // Then submit it
            const submitResponse = await apiRequest(API_ENDPOINTS.applications.submit(response.id), {
                method: 'POST'
            });

            if (submitResponse) {
                showNotification('Application submitted successfully!', 'success');
                await updateApplicantStats(await checkAuth());
            }
        }
    } catch (error) {
        showNotification('Error submitting application: ' + error.message, 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

async function saveDraft() {
    try {
        const formData = {
            position_applied: document.getElementById('appPosition').value,
            education_level: document.getElementById('appEducationLevel').value,
            institution_name: document.getElementById('appInstitution').value,
            graduation_year: document.getElementById('appGraduationYear').value ? 
                parseInt(document.getElementById('appGraduationYear').value) : null,
            grade_gpa: document.getElementById('appGrade').value
        };

        await apiRequest(API_ENDPOINTS.applications.create, {
            method: 'POST',
            body: JSON.stringify(formData)
        });

        showNotification('Draft saved successfully!', 'success');
    } catch (error) {
        showNotification('Error saving draft: ' + error.message, 'error');
    }
}

async function uploadDocument(type, input) {
    const file = input.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('document_type', type);
    formData.append('file', file);

    try {
        const response = await fetch(API_BASE_URL + API_ENDPOINTS.documents.upload, {
            method: 'POST',
            headers: {
                'X-CSRFToken': getCookie('csrftoken')
            },
            credentials: 'include',
            body: formData
        });

        const data = await response.json();

        if (response.ok) {
            showNotification('Document uploaded successfully!', 'success');
            
            // Update UI
            const statusElement = document.getElementById(type + 'Status');
            if (statusElement) {
                statusElement.innerHTML = '<span class="status-uploaded">Uploaded</span>';
            }

            const cardElement = document.getElementById(type + 'Card');
            if (cardElement) {
                cardElement.style.borderColor = 'var(--success)';
            }

            await updateApplicantStats(await checkAuth());
        } else {
            throw new Error(data.error || 'Upload failed');
        }
    } catch (error) {
        showNotification('Upload error: ' + error.message, 'error');
    }
}

async function loadDocumentStatus() {
    try {
        const docSummary = await apiRequest(API_ENDPOINTS.documents.summary);
        
        // Update document status for each type
        ['nrc', 'certificate', 'photo', 'medical'].forEach(type => {
            const doc = docSummary[type];
            const statusElement = document.getElementById(type + 'Status');
            const cardElement = document.getElementById(type + 'Card');
            
            if (doc && doc.uploaded && statusElement && cardElement) {
                statusElement.innerHTML = '<span class="status-uploaded">Uploaded</span>';
                cardElement.style.borderColor = 'var(--success)';
            }
        });
    } catch (error) {
        console.error('Error loading document status:', error);
    }
}

async function loadApplicationStatus() {
    try {
        const applications = await apiRequest(API_ENDPOINTS.applications.list);
        const application = applications.length > 0 ? applications[0] : null;
        const timeline = document.getElementById('statusTimeline');
        
        if (!timeline) return;

        if (!application) {
            timeline.innerHTML = `
                <div class="status-item">
                    <div class="status-icon pending">
                        <i class="fas fa-clock"></i>
                    </div>
                    <div class="status-content">
                        <h4>Application Not Started</h4>
                        <p>Complete your application to begin the recruitment process.</p>
                    </div>
                </div>
            `;
            return;
        }

        // Get status history
        const history = await apiRequest(API_ENDPOINTS.applications.history(application.id));
        
        const statusSteps = [
            { key: 'submitted', title: 'Application Submitted', icon: 'paper-plane' },
            { key: 'under_review', title: 'Under Review', icon: 'search' },
            { key: 'shortlisted', title: 'Shortlisted', icon: 'check-circle' },
            { key: 'interview_scheduled', title: 'Interview Scheduled', icon: 'calendar' },
            { key: 'selected', title: 'Selected', icon: 'trophy' }
        ];

        const currentStatusIndex = statusSteps.findIndex(step => step.key === application.status);
        
        timeline.innerHTML = statusSteps.map((step, index) => {
            const isCompleted = index <= currentStatusIndex;
            const isCurrent = index === currentStatusIndex;
            const statusClass = isCompleted ? 'completed' : isCurrent ? 'current' : 'pending';
            
            return `
                <div class="status-item ${statusClass}">
                    <div class="status-icon ${statusClass}">
                        <i class="fas fa-${step.icon}"></i>
                    </div>
                    <div class="status-content">
                        <h4>${step.title}</h4>
                        <p>${isCompleted ? 'Completed' : isCurrent ? 'In Progress' : 'Pending'}</p>
                        ${isCurrent && application.updated_at ? 
                            `<small>Updated: ${new Date(application.updated_at).toLocaleDateString()}</small>` : 
                            ''
                        }
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading application status:', error);
    }
}

async function loadMessages() {
    try {
        const messages = await apiRequest(API_ENDPOINTS.communications.inbox);
        const messagesList = document.getElementById('messagesList');
        
        if (!messagesList) return;

        if (messages.length === 0) {
            messagesList.innerHTML = `
                <div style="text-align: center; padding: 2rem; color: var(--gray-500);">
                    <i class="fas fa-inbox" style="font-size: 3rem; margin-bottom: 1rem; opacity: 0.5;"></i>
                    <p>No messages yet</p>
                </div>
            `;
            return;
        }

        messagesList.innerHTML = messages.map(message => `
            <div class="message-item ${message.is_read ? '' : 'unread'}" onclick="openMessage(${message.id})">
                <div class="message-header">
                    <strong>${message.subject}</strong>
                    <span class="message-date">${new Date(message.created_at).toLocaleDateString()}</span>
                </div>
                <p class="message-preview">${message.content.substring(0, 100)}...</p>
                ${!message.is_read ? '<div class="unread-indicator"></div>' : ''}
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading messages:', error);
    }
}

async function openMessage(messageId) {
    try {
        const message = await apiRequest(API_ENDPOINTS.communications.detail(messageId));
        
        if (message) {
            // Mark as read
            await apiRequest(API_ENDPOINTS.communications.markRead(messageId), {
                method: 'POST'
            });
            
            // Show message (you can create a proper modal for this)
            alert(`From: ${message.sender_name}\nSubject: ${message.subject}\n\nMessage: ${message.content}`);
            
            // Reload messages and update counts
            await loadMessages();
            await updateApplicantStats(await checkAuth());
        }
    } catch (error) {
        console.error('Error opening message:', error);
    }
}

async function updateProfile(event) {
    event.preventDefault();
    
    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Updating...';
    submitBtn.disabled = true;
    
    try {
        const formData = {
            first_name: document.getElementById('profileFullName').value.split(' ')[0] || '',
            last_name: document.getElementById('profileFullName').value.split(' ').slice(1).join(' ') || '',
            email: document.getElementById('profileEmail').value,
            phone_number: document.getElementById('profilePhone').value,
            address: document.getElementById('profileAddress').value
        };

        const response = await apiRequest(API_ENDPOINTS.auth.updateProfile, {
            method: 'PUT',
            body: JSON.stringify(formData)
        });

        if (response) {
            showNotification('Profile updated successfully!', 'success');
            await loadApplicantData(response.user);
        }
    } catch (error) {
        showNotification('Error updating profile: ' + error.message, 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}
// Officer Dashboard Functions
async function initializeOfficerDashboard() {
    const user = await checkAuth();
    if (!user || user.user_type !== 'officer') {
        window.location.href = '/';
        return;
    }
    
    await loadOfficerStats();
    await loadApplicationsForReview();
    await populateMessageRecipients();
    
    // Update officer name
    const officerNameElements = document.querySelectorAll('#officerName');
    officerNameElements.forEach(el => {
        if (el) el.textContent = `${user.first_name} ${user.last_name}`;
    });
}

async function loadOfficerStats() {
    try {
        const applications = await apiRequest(API_ENDPOINTS.applications.list);
        
        // Calculate statistics
        const stats = {
            total: applications.length,
            pending: applications.filter(app => app.status === 'submitted').length,
            shortlisted: applications.filter(app => app.status === 'shortlisted').length,
            rejected: applications.filter(app => app.status === 'rejected').length
        };

        // Update UI
        const statElements = {
            'totalApplications': stats.total,
            'pendingReview': stats.pending,
            'shortlistedCount': stats.shortlisted,
            'rejectedCount': stats.rejected,
            'pendingBadge': stats.pending
        };

        Object.entries(statElements).forEach(([id, value]) => {
            const element = document.getElementById(id);
            if (element) element.textContent = value;
        });
    } catch (error) {
        console.error('Error loading officer stats:', error);
    }
}

async function loadApplicationsForReview() {
    try {
        const applications = await apiRequest(API_ENDPOINTS.applications.list);
        const applicationsGrid = document.getElementById('applicationsGrid');
        
        if (!applicationsGrid) return;

        if (applications.length === 0) {
            applicationsGrid.innerHTML = `
                <div style="text-align: center; padding: 2rem; color: var(--gray-500); grid-column: 1 / -1;">
                    <i class="fas fa-inbox" style="font-size: 3rem; margin-bottom: 1rem; opacity: 0.5;"></i>
                    <p>No applications submitted yet</p>
                </div>
            `;
            return;
        }

        applicationsGrid.innerHTML = applications.map(application => {
            const statusClass = application.status.replace('_', '');
            
            return `
                <div class="application-card ${statusClass}" onclick="viewApplicationDetails(${application.id})">
                    <div class="application-header">
                        <h4>${application.applicant_name}</h4>
                        <span class="status-badge status-${statusClass}">${application.status_display}</span>
                    </div>
                    <div class="application-info">
                        <p><i class="fas fa-envelope"></i> ${application.applicant_email}</p>
                        <p><i class="fas fa-briefcase"></i> ${application.position_display || 'Not specified'}</p>
                        <p><i class="fas fa-calendar"></i> ${new Date(application.created_at).toLocaleDateString()}</p>
                    </div>
                    <div class="application-actions">
                        ${application.status === 'submitted' ? `
                            <button class="btn-success" onclick="event.stopPropagation(); updateApplicationStatus(${application.id}, 'shortlisted')">
                                <i class="fas fa-check"></i> Shortlist
                            </button>
                            <button class="btn-danger" onclick="event.stopPropagation(); updateApplicationStatus(${application.id}, 'rejected')">
                                <i class="fas fa-times"></i> Reject
                            </button>
                        ` : ''}
                        <button class="btn-secondary" onclick="event.stopPropagation(); viewApplicationDetails(${application.id})">
                            <i class="fas fa-eye"></i> View Details
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading applications:', error);
    }
}

async function updateApplicationStatus(applicationId, status) {
    try {
        const response = await apiRequest(API_ENDPOINTS.applications.updateStatus(applicationId), {
            method: 'POST',
            body: JSON.stringify({
                status: status,
                notes: `Status updated to ${status} by officer`
            })
        });

        if (response) {
            showNotification(`Application has been ${status}.`, 'success');
            await loadOfficerStats();
            await loadApplicationsForReview();
        }
    } catch (error) {
        showNotification('Error updating status: ' + error.message, 'error');
    }
}

async function viewApplicationDetails(applicationId) {
    try {
        const application = await apiRequest(API_ENDPOINTS.applications.detail(applicationId));
        const documents = await apiRequest(API_ENDPOINTS.documents.list);
        const applicantDocs = documents.filter(doc => doc.applicant === application.applicant);

        const modal = document.getElementById('applicationModal');
        const detailsContainer = document.getElementById('applicationDetails');
        
        if (!modal || !detailsContainer) return;

        detailsContainer.innerHTML = `
            <h2><i class="fas fa-file-alt"></i> Application Details</h2>
            
            <div class="application-detail-grid">
                <div class="detail-section">
                    <h3>Personal Information</h3>
                    <div class="detail-item">
                        <label>Full Name:</label>
                        <span>${application.applicant_name}</span>
                    </div>
                    <div class="detail-item">
                        <label>Email:</label>
                        <span>${application.applicant_email}</span>
                    </div>
                    <div class="detail-item">
                        <label>Position Applied:</label>
                        <span>${application.position_display || 'Not specified'}</span>
                    </div>
                </div>

                <div class="detail-section">
                    <h3>Education Information</h3>
                    <div class="detail-item">
                        <label>Education Level:</label>
                        <span>${application.education_level || 'Not provided'}</span>
                    </div>
                    <div class="detail-item">
                        <label>Institution:</label>
                        <span>${application.institution_name || 'Not provided'}</span>
                    </div>
                    <div class="detail-item">
                        <label>Graduation Year:</label>
                        <span>${application.graduation_year || 'Not provided'}</span>
                    </div>
                    <div class="detail-item">
                        <label>Grade/GPA:</label>
                        <span>${application.grade_gpa || 'Not provided'}</span>
                    </div>
                </div>

                <div class="detail-section">
                    <h3>Documents</h3>
                    <div class="documents-list">
                        ${applicantDocs.length > 0 ? 
                            applicantDocs.map(doc => `
                                <div class="document-item">
                                    <i class="fas fa-file"></i>
                                    <span>${doc.document_type_display}</span>
                                    <small>(${doc.status_display})</small>
                                </div>
                            `).join('') :
                            '<p>No documents uploaded</p>'
                        }
                    </div>
                </div>

                <div class="detail-section">
                    <h3>Status & Actions</h3>
                    <div class="detail-item">
                        <label>Current Status:</label>
                        <span class="status-badge status-${application.status.replace('_', '')}">${application.status_display}</span>
                    </div>
                    <div class="detail-item">
                        <label>Submitted:</label>
                        <span>${new Date(application.created_at).toLocaleString()}</span>
                    </div>
                    <div class="detail-item">
                        <label>Last Updated:</label>
                        <span>${new Date(application.updated_at).toLocaleString()}</span>
                    </div>
                    
                    ${application.status === 'submitted' ? `
                        <div class="action-buttons" style="margin-top: 1rem;">
                            <button class="btn-success" onclick="updateApplicationStatus(${application.id}, 'shortlisted'); closeApplicationModal();">
                                <i class="fas fa-check"></i> Shortlist
                            </button>
                            <button class="btn-danger" onclick="updateApplicationStatus(${application.id}, 'rejected'); closeApplicationModal();">
                                <i class="fas fa-times"></i> Reject
                            </button>
                            <button class="btn-secondary" onclick="composeMessageToApplicant(${application.applicant})">
                                <i class="fas fa-envelope"></i> Send Message
                            </button>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;

        modal.style.display = 'block';
    } catch (error) {
        console.error('Error loading application details:', error);
        showNotification('Error loading application details', 'error');
    }
}

async function populateMessageRecipients() {
    try {
        // Get all applications to find applicants
        const applications = await apiRequest(API_ENDPOINTS.applications.list);
        const recipientSelect = document.getElementById('messageRecipient');
        
        if (!recipientSelect) return;

        const uniqueApplicants = new Map();
        applications.forEach(app => {
            uniqueApplicants.set(app.applicant, {
                id: app.applicant,
                name: app.applicant_name,
                email: app.applicant_email
            });
        });

        recipientSelect.innerHTML = '<option value="">Select Applicant</option>' +
            Array.from(uniqueApplicants.values()).map(applicant => 
                `<option value="${applicant.id}">${applicant.name} (${applicant.email})</option>`
            ).join('');
    } catch (error) {
        console.error('Error populating recipients:', error);
    }
}

async function sendMessage(event) {
    event.preventDefault();
    
    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';
    submitBtn.disabled = true;
    
    try {
        const formData = {
            recipient: parseInt(document.getElementById('messageRecipient').value),
            subject: document.getElementById('messageSubject').value,
            content: document.getElementById('messageContent').value
        };

        if (!formData.recipient || !formData.subject || !formData.content) {
            throw new Error('Please fill in all required fields.');
        }

        const response = await apiRequest(API_ENDPOINTS.communications.create, {
            method: 'POST',
            body: JSON.stringify(formData)
        });

        if (response) {
            showNotification('Message sent successfully!', 'success');
            event.target.reset();
        }
    } catch (error) {
        showNotification('Error sending message: ' + error.message, 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

async function loadMessageHistory() {
    try {
        const messages = await apiRequest(API_ENDPOINTS.communications.sent);
        const messageHistory = document.getElementById('messageHistory');
        
        if (!messageHistory) return;

        if (messages.length === 0) {
            messageHistory.innerHTML = '<p style="text-align: center; color: var(--gray-500);">No messages sent yet</p>';
            return;
        }

        messageHistory.innerHTML = messages.map(message => `
            <div class="message-history-item">
                <div class="message-header">
                    <strong>To: ${message.recipient_name}</strong>
                    <span class="message-date">${new Date(message.created_at).toLocaleDateString()}</span>
                </div>
                <div class="message-subject">${message.subject}</div>
                <div class="message-preview">${message.content.substring(0, 100)}...</div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading message history:', error);
    }
}

async function useTemplate(templateType) {
    try {
        const template = await apiRequest(API_ENDPOINTS.communications.getTemplate(templateType));
        
        if (template) {
            document.getElementById('messageSubject').value = template.subject_template;
            document.getElementById('messageContent').value = template.content_template;
            
            // Switch to compose tab
            showCommTab('compose');
        }
    } catch (error) {
        console.error('Error loading template:', error);
        showNotification('Error loading template', 'error');
    }
}

function composeMessageToApplicant(applicantId) {
    // Switch to communication section
    showOfficerSection('communication');
    
    // Select the applicant
    const recipientSelect = document.getElementById('messageRecipient');
    if (recipientSelect) {
        recipientSelect.value = applicantId;
    }
    
    // Switch to compose tab
    showCommTab('compose');
    
    // Close the application modal
    closeApplicationModal();
}

async function generateReport(reportType) {
    try {
        // For now, we'll generate a simple report from the applications data
        const applications = await apiRequest(API_ENDPOINTS.applications.list);
        
        let reportData;
        
        switch (reportType) {
            case 'applicant-summary':
                reportData = {
                    totalApplicants: applications.length,
                    statusBreakdown: applications.reduce((acc, app) => {
                        acc[app.status] = (acc[app.status] || 0) + 1;
                        return acc;
                    }, {}),
                    generatedAt: new Date().toISOString()
                };
                break;
            case 'status-distribution':
                reportData = {
                    statusDistribution: applications.reduce((acc, app) => {
                        acc[app.status] = (acc[app.status] || 0) + 1;
                        return acc;
                    }, {}),
                    totalApplications: applications.length,
                    generatedAt: new Date().toISOString()
                };
                break;
            case 'monthly':
                const currentMonth = new Date().getMonth();
                const currentYear = new Date().getFullYear();
                
                const monthlyApplications = applications.filter(app => {
                    const appDate = new Date(app.created_at);
                    return appDate.getMonth() === currentMonth && appDate.getFullYear() === currentYear;
                });

                reportData = {
                    month: currentMonth + 1,
                    year: currentYear,
                    totalApplications: monthlyApplications.length,
                    applications: monthlyApplications,
                    generatedAt: new Date().toISOString()
                };
                break;
            default:
                throw new Error('Unknown report type');
        }
        
        // Create and download report
        const dataStr = JSON.stringify(reportData, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `${reportType}-report-${new Date().toISOString().split('T')[0]}.json`;
        link.click();
        
        URL.revokeObjectURL(url);
        
        showNotification(`${reportType} report has been downloaded.`, 'success');
        
    } catch (error) {
        showNotification('Error generating report: ' + error.message, 'error');
    }
}

async function exportData() {
    try {
        const applications = await apiRequest(API_ENDPOINTS.applications.list);
        const documents = await apiRequest(API_ENDPOINTS.documents.list);
        const messages = await apiRequest(API_ENDPOINTS.communications.messages);
        
        const data = {
            applications,
            documents,
            messages,
            exportedAt: new Date().toISOString()
        };

        const dataStr = JSON.stringify(data, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `police-recruiting-data-${new Date().toISOString().split('T')[0]}.json`;
        link.click();
        
        URL.revokeObjectURL(url);
        
        showNotification('All system data has been exported successfully.', 'success');
        
    } catch (error) {
        showNotification('Export failed: ' + error.message, 'error');
    }
}
// UI Helper Functions
function showSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });

    // Remove active class from all nav items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });

    // Show selected section
    const targetSection = document.getElementById(sectionName + 'Section');
    if (targetSection) {
        targetSection.classList.add('active');
    }

    // Add active class to clicked nav item
    const navItem = document.querySelector(`[onclick="showSection('${sectionName}')"]`);
    if (navItem) {
        navItem.classList.add('active');
    }

    // Update section title
    const sectionTitle = document.getElementById('sectionTitle');
    if (sectionTitle) {
        const titles = {
            'dashboard': 'Dashboard',
            'application': 'My Application',
            'documents': 'Documents',
            'status': 'Application Status',
            'messages': 'Messages',
            'profile': 'Profile'
        };
        sectionTitle.textContent = titles[sectionName] || 'Dashboard';
    }

    // Load section-specific data
    switch (sectionName) {
        case 'status':
            loadApplicationStatus();
            break;
        case 'messages':
            loadMessages();
            break;
        case 'documents':
            loadDocumentStatus();
            break;
    }
}

function showOfficerSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });

    // Remove active class from all nav items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });

    // Show selected section
    const targetSection = document.getElementById('officer' + sectionName.charAt(0).toUpperCase() + sectionName.slice(1) + 'Section');
    if (targetSection) {
        targetSection.classList.add('active');
    }

    // Add active class to clicked nav item
    const navItem = document.querySelector(`[onclick="showOfficerSection('${sectionName}')"]`);
    if (navItem) {
        navItem.classList.add('active');
    }

    // Update section title
    const sectionTitle = document.getElementById('officerSectionTitle');
    if (sectionTitle) {
        const titles = {
            'dashboard': 'Officer Dashboard',
            'applications': 'Applications Management',
            'screening': 'Application Screening',
            'communication': 'Communication Center',
            'reports': 'Reports & Analytics'
        };
        sectionTitle.textContent = titles[sectionName] || 'Officer Dashboard';
    }

    // Load section-specific data
    switch (sectionName) {
        case 'applications':
            loadApplicationsForReview();
            break;
        case 'screening':
            loadScreeningData();
            break;
        case 'communication':
            loadMessageHistory();
            break;
    }
}

async function loadScreeningData() {
    try {
        const applications = await apiRequest(API_ENDPOINTS.applications.list);
        const pendingApplications = applications.filter(app => app.status === 'submitted');
        const screeningResults = document.getElementById('screeningResults');
        
        if (!screeningResults) return;

        screeningResults.innerHTML = `
            <h3>Applications Ready for Screening (${pendingApplications.length})</h3>
            <div class="screening-list">
                ${pendingApplications.map(app => `
                    <div class="screening-item">
                        <div class="applicant-info">
                            <h4>${app.applicant_name}</h4>
                            <p>Position: ${app.position_display || 'Not specified'}</p>
                            <p>Submitted: ${new Date(app.created_at).toLocaleDateString()}</p>
                        </div>
                        <div class="screening-actions">
                            <button class="btn-success" onclick="updateApplicationStatus(${app.id}, 'shortlisted')">
                                Shortlist
                            </button>
                            <button class="btn-danger" onclick="updateApplicationStatus(${app.id}, 'rejected')">
                                Reject
                            </button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    } catch (error) {
        console.error('Error loading screening data:', error);
    }
}

async function autoScreen() {
    try {
        const applications = await apiRequest(API_ENDPOINTS.applications.list);
        const documents = await apiRequest(API_ENDPOINTS.documents.list);
        const pendingApplications = applications.filter(app => app.status === 'submitted');
        
        let screenedCount = 0;

        for (const app of pendingApplications) {
            // Simple auto-screening logic
            const applicantDocs = documents.filter(doc => doc.applicant === app.applicant);
            const hasRequiredDocs = applicantDocs.length >= 3;
            const hasEducation = app.education_level && app.education_level !== '';
            
            if (hasRequiredDocs && hasEducation) {
                await updateApplicationStatus(app.id, 'shortlisted');
                screenedCount++;
            }
        }

        showNotification(`${screenedCount} applications have been automatically shortlisted.`, 'success');
        await loadOfficerStats();
        await loadScreeningData();
    } catch (error) {
        showNotification('Error during auto screening: ' + error.message, 'error');
    }
}

function showCommTab(tabName) {
    // Hide all tabs
    document.querySelectorAll('.comm-tab').forEach(tab => {
        tab.classList.remove('active');
    });

    // Remove active class from all tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    // Show selected tab
    const targetTab = document.getElementById(tabName + 'Tab');
    if (targetTab) {
        targetTab.classList.add('active');
    }

    // Add active class to clicked tab button
    const tabButton = document.querySelector(`[onclick="showCommTab('${tabName}')"]`);
    if (tabButton) {
        tabButton.classList.add('active');
    }

    if (tabName === 'history') {
        loadMessageHistory();
    }
}

function closeApplicationModal() {
    const modal = document.getElementById('applicationModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

function filterApplications() {
    // This would need to be implemented with backend filtering
    // For now, we'll reload all applications
    loadApplicationsForReview();
}

function searchApplications() {
    // This would need to be implemented with backend search
    // For now, we'll reload all applications
    loadApplicationsForReview();
}

function toggleNotifications() {
    // Toggle notifications dropdown (implement as needed)
    console.log('Toggle notifications');
}

// Notification System
function showNotification(message, type = 'info') {
    const container = document.getElementById('notificationContainer') || createNotificationContainer();
    
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <div style="display: flex; align-items: center; gap: 0.5rem;">
            <i class="fas fa-${getNotificationIcon(type)}"></i>
            <span>${message}</span>
        </div>
    `;

    container.appendChild(notification);

    // Auto-remove after 5 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease-out';
        setTimeout(() => {
            if (container.contains(notification)) {
                container.removeChild(notification);
            }
        }, 300);
    }, 5000);
}

function createNotificationContainer() {
    const container = document.createElement('div');
    container.id = 'notificationContainer';
    container.className = 'notification-container';
    container.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 10000;
        max-width: 400px;
    `;
    document.body.appendChild(container);
    return container;
}

function getNotificationIcon(type) {
    const icons = {
        success: 'check-circle',
        error: 'exclamation-circle',
        warning: 'exclamation-triangle',
        info: 'info-circle'
    };
    return icons[type] || 'bell';
}

// Password strength checker
function checkPasswordStrength(password) {
    const strengthDiv = document.getElementById('passwordStrength');
    if (!strengthDiv) return;

    if (password.length === 0) {
        strengthDiv.innerHTML = '';
        return;
    }

    let strength = 0;
    let color = '';
    let text = '';

    if (password.length >= 8) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[a-z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;

    switch(strength) {
        case 0:
        case 1:
            color = '#dc3545';
            text = 'Weak';
            break;
        case 2:
        case 3:
            color = '#ffc107';
            text = 'Medium';
            break;
        case 4:
        case 5:
            color = '#28a745';
            text = 'Strong';
            break;
    }

    strengthDiv.innerHTML = `
        <div style="display: flex; align-items: center; gap: 0.5rem;">
            <div style="flex: 1; height: 4px; background: #e0e0e0; border-radius: 2px; overflow: hidden;">
                <div style="width: ${strength * 20}%; height: 100%; background: ${color}; transition: all 0.3s;"></div>
            </div>
            <span style="color: ${color}; font-weight: 600;">${text}</span>
        </div>
    `;
}

// Modal Functions
function showAuthModal(type = 'login') {
    const modal = document.getElementById('authModal');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    if (modal) {
        modal.classList.add('show');
        modal.style.display = 'block';
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        
        if (type === 'register') {
            loginForm?.classList.remove('active');
            registerForm?.classList.add('active');
        } else {
            registerForm?.classList.remove('active');
            loginForm?.classList.add('active');
        }
    }
}

function closeAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.remove('show');
        modal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        
        // Clear form data
        const forms = modal.querySelectorAll('form');
        forms.forEach(form => form.reset());
    }
}

function switchToLogin() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    registerForm?.classList.remove('active');
    loginForm?.classList.add('active');
}

function switchToRegister() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    loginForm?.classList.remove('active');
    registerForm?.classList.add('active');
}

// Mobile Menu Functions (keeping existing functionality)
function toggleMobileMenu() {
    const navLinks = document.getElementById('navLinks');
    const menuToggle = document.querySelector('.mobile-menu-toggle');
    
    if (navLinks) {
        navLinks.classList.toggle('active');
        menuToggle?.classList.toggle('active');
        
        if (navLinks.classList.contains('active')) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
    }
}

function closeMobileMenu() {
    const navLinks = document.getElementById('navLinks');
    const menuToggle = document.querySelector('.mobile-menu-toggle');
    
    if (navLinks && navLinks.classList.contains('active')) {
        navLinks.classList.remove('active');
        menuToggle?.classList.remove('active');
        document.body.style.overflow = '';
    }
}

// Close modal when clicking outside
window.onclick = function(event) {
    const modal = document.getElementById('authModal');
    const applicationModal = document.getElementById('applicationModal');
    
    if (event.target === modal) {
        closeAuthModal();
    }
    
    if (event.target === applicationModal) {
        closeApplicationModal();
    }
}

// Handle escape key to close modal
document.addEventListener('keydown', function(event) {
    if (event.key === 'Escape') {
        const modal = document.getElementById('authModal');
        const applicationModal = document.getElementById('applicationModal');
        
        if (modal && modal.style.display === 'block') {
            closeAuthModal();
        }
        
        if (applicationModal && applicationModal.style.display === 'block') {
            closeApplicationModal();
        }
    }
});

// Initialize based on current page
document.addEventListener('DOMContentLoaded', function() {
    const currentPath = window.location.pathname;
    
    if (currentPath.includes('applicant')) {
        initializeApplicantDashboard();
    } else if (currentPath.includes('officer')) {
        initializeOfficerDashboard();
    }
});