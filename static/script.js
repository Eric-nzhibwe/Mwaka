// Police Recruiting System - JavaScript

// Security Utilities
const SecurityUtils = {
    // Simple password hashing (client-side - for demo purposes only)
    // In production, use server-side bcrypt/argon2
    async hashPassword(password) {
        const encoder = new TextEncoder();
        const data = encoder.encode(password + 'SALT_KEY_2024'); // Add salt
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    },

    // Generate secure token with expiration
    generateSecureToken(userId) {
        const payload = {
            userId: userId,
            timestamp: Date.now(),
            expiry: Date.now() + (24 * 60 * 60 * 1000), // 24 hours
            random: crypto.getRandomValues(new Uint32Array(1))[0]
        };
        return btoa(JSON.stringify(payload));
    },

    // Validate token expiration
    validateToken(token) {
        try {
            const payload = JSON.parse(atob(token));
            if (Date.now() > payload.expiry) {
                return { valid: false, reason: 'expired' };
            }
            return { valid: true, payload };
        } catch (e) {
            return { valid: false, reason: 'invalid' };
        }
    },

    // Input sanitization
    sanitizeInput(input) {
        if (typeof input !== 'string') return input;
        return input
            .trim()
            .replace(/[<>]/g, '') // Remove potential HTML tags
            .substring(0, 500); // Limit length
    },

    // Email validation
    validateEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    },

    // Password strength validation
    validatePassword(password) {
        const errors = [];
        if (password.length < 8) {
            errors.push('Password must be at least 8 characters long');
        }
        if (!/[A-Z]/.test(password)) {
            errors.push('Password must contain at least one uppercase letter');
        }
        if (!/[a-z]/.test(password)) {
            errors.push('Password must contain at least one lowercase letter');
        }
        if (!/[0-9]/.test(password)) {
            errors.push('Password must contain at least one number');
        }
        return {
            valid: errors.length === 0,
            errors: errors
        };
    },

    // Rate limiting for login attempts
    rateLimiter: {
        attempts: {},
        maxAttempts: 5,
        lockoutDuration: 15 * 60 * 1000, // 15 minutes

        checkLimit(identifier) {
            const now = Date.now();
            const record = this.attempts[identifier];

            if (!record) {
                this.attempts[identifier] = { count: 1, firstAttempt: now, lockedUntil: null };
                return { allowed: true, remaining: this.maxAttempts - 1 };
            }

            // Check if locked out
            if (record.lockedUntil && now < record.lockedUntil) {
                const remainingTime = Math.ceil((record.lockedUntil - now) / 1000 / 60);
                return { 
                    allowed: false, 
                    remaining: 0, 
                    message: `Too many attempts. Try again in ${remainingTime} minutes.` 
                };
            }

            // Reset if lockout expired
            if (record.lockedUntil && now >= record.lockedUntil) {
                this.attempts[identifier] = { count: 1, firstAttempt: now, lockedUntil: null };
                return { allowed: true, remaining: this.maxAttempts - 1 };
            }

            // Increment attempts
            record.count++;

            // Lock if exceeded
            if (record.count >= this.maxAttempts) {
                record.lockedUntil = now + this.lockoutDuration;
                return { 
                    allowed: false, 
                    remaining: 0, 
                    message: `Too many attempts. Account locked for 15 minutes.` 
                };
            }

            return { allowed: true, remaining: this.maxAttempts - record.count };
        },

        resetAttempts(identifier) {
            delete this.attempts[identifier];
        }
    }
};

class PoliceRecruitingSystem {
    constructor() {
        this.currentUser = null;
        this.applications = JSON.parse(localStorage.getItem('applications')) || [];
        this.users = JSON.parse(localStorage.getItem('users')) || [];
        this.messages = JSON.parse(localStorage.getItem('messages')) || [];
        this.notifications = JSON.parse(localStorage.getItem('notifications')) || [];
        this.documents = JSON.parse(localStorage.getItem('documents')) || [];
        
        this.init();
    }

    init() {
        this.checkAuth();
        this.loadCurrentUser();
        this.setupEventListeners();
    }

    // Authentication Methods
    checkAuth() {
        const token = localStorage.getItem('authToken');
        const userData = localStorage.getItem('currentUser');
        
        if (token && userData) {
            // Validate token expiration
            const validation = SecurityUtils.validateToken(token);
            if (!validation.valid) {
                // Token expired or invalid, clear auth
                this.logout();
                return false;
            }
            
            this.currentUser = JSON.parse(userData);
            return true;
        }
        
        // If on a protected page without auth, redirect to landing
        const protectedPages = ['applicant-dashboard.html', 'officer-dashboard.html'];
        const currentPage = window.location.pathname.split('/').pop();
        
        if (protectedPages.includes(currentPage)) {
            window.location.href = 'index.html';
            return false;
        }
        
        return false;
    }

    loadCurrentUser() {
        if (this.currentUser) {
            this.updateUserInterface();
        }
    }

    async register(userData) {
        // Sanitize all inputs
        const sanitizedData = {
            fullName: SecurityUtils.sanitizeInput(userData.fullName),
            nrc: SecurityUtils.sanitizeInput(userData.nrc),
            email: SecurityUtils.sanitizeInput(userData.email),
            phone: SecurityUtils.sanitizeInput(userData.phone),
            address: SecurityUtils.sanitizeInput(userData.address),
            password: userData.password // Don't sanitize password (allow special chars)
        };

        // Validate email format
        if (!SecurityUtils.validateEmail(sanitizedData.email)) {
            throw new Error('Invalid email format');
        }

        // Validate password strength
        const passwordValidation = SecurityUtils.validatePassword(sanitizedData.password);
        if (!passwordValidation.valid) {
            throw new Error(passwordValidation.errors.join('. '));
        }

        // Check if user already exists
        const existingUser = this.users.find(user => 
            user.email === sanitizedData.email || user.nrc === sanitizedData.nrc
        );
        if (existingUser) {
            throw new Error('User with this email or NRC already exists');
        }

        // Hash password before storing
        const hashedPassword = await SecurityUtils.hashPassword(sanitizedData.password);

        // Create new user
        const newUser = {
            id: Date.now(),
            fullName: sanitizedData.fullName,
            nrc: sanitizedData.nrc,
            email: sanitizedData.email,
            phone: sanitizedData.phone,
            address: sanitizedData.address,
            password: hashedPassword, // Store hashed password
            role: 'applicant',
            createdAt: new Date().toISOString(),
            status: 'active'
        };

        this.users.push(newUser);
        localStorage.setItem('users', JSON.stringify(this.users));

        // Auto-login after registration
        await this.login(sanitizedData.email, sanitizedData.password);
        
        return newUser;
    }

    async login(email, password) {
        // Sanitize inputs
        const sanitizedEmail = SecurityUtils.sanitizeInput(email);
        const sanitizedPassword = password; // Don't sanitize password

        // Validate email format
        if (!SecurityUtils.validateEmail(sanitizedEmail)) {
            throw new Error('Invalid email or password');
        }

        // Check rate limiting
        const rateLimitCheck = SecurityUtils.rateLimiter.checkLimit(sanitizedEmail);
        if (!rateLimitCheck.allowed) {
            throw new Error(rateLimitCheck.message);
        }

        // Add artificial delay to prevent timing attacks
        await new Promise(resolve => setTimeout(resolve, 500));

        // Hash the provided password
        const hashedPassword = await SecurityUtils.hashPassword(sanitizedPassword);

        // Find user with matching email and hashed password
        const user = this.users.find(u => 
            u.email === sanitizedEmail && u.password === hashedPassword
        );
        
        if (!user) {
            throw new Error('Invalid email or password');
        }

        // Reset rate limiter on successful login
        SecurityUtils.rateLimiter.resetAttempts(sanitizedEmail);

        // Generate secure token with expiration
        const token = SecurityUtils.generateSecureToken(user.id);
        localStorage.setItem('authToken', token);
        
        // Store user data (without password)
        const userDataToStore = { ...user };
        delete userDataToStore.password;
        localStorage.setItem('currentUser', JSON.stringify(userDataToStore));
        
        this.currentUser = userDataToStore;

        // Redirect based on role
        if (user.role === 'officer') {
            window.location.href = 'officer-dashboard.html';
        } else {
            window.location.href = 'applicant-dashboard.html';
        }

        return userDataToStore;
    }

    logout() {
        localStorage.removeItem('authToken');
        localStorage.removeItem('currentUser');
        this.currentUser = null;
        window.location.href = 'index.html';
    }

    // Application Methods
    submitApplication(applicationData) {
        if (!this.currentUser) {
            throw new Error('User not authenticated');
        }

        const application = {
            id: Date.now(),
            userId: this.currentUser.id,
            applicantName: this.currentUser.fullName,
            applicantEmail: this.currentUser.email,
            applicantNRC: this.currentUser.nrc,
            ...applicationData,
            status: 'submitted',
            submittedAt: new Date().toISOString(),
            lastUpdated: new Date().toISOString()
        };

        this.applications.push(application);
        localStorage.setItem('applications', JSON.stringify(this.applications));

        // Create notification
        this.addNotification({
            userId: this.currentUser.id,
            title: 'Application Submitted',
            message: 'Your application has been successfully submitted and is under review.',
            type: 'success'
        });

        return application;
    }

    updateApplicationStatus(applicationId, status, officerId, notes = '') {
        const application = this.applications.find(app => app.id === applicationId);
        if (!application) {
            throw new Error('Application not found');
        }

        application.status = status;
        application.lastUpdated = new Date().toISOString();
        application.reviewedBy = officerId;
        application.reviewNotes = notes;

        localStorage.setItem('applications', JSON.stringify(this.applications));

        // Notify applicant
        this.addNotification({
            userId: application.userId,
            title: `Application ${status.charAt(0).toUpperCase() + status.slice(1)}`,
            message: `Your application status has been updated to: ${status}`,
            type: status === 'shortlisted' ? 'success' : status === 'rejected' ? 'error' : 'info'
        });

        return application;
    }

    // Document Methods
    uploadDocument(documentData) {
        if (!this.currentUser) {
            throw new Error('User not authenticated');
        }

        const document = {
            id: Date.now(),
            userId: this.currentUser.id,
            ...documentData,
            uploadedAt: new Date().toISOString(),
            status: 'uploaded'
        };

        this.documents.push(document);
        localStorage.setItem('documents', JSON.stringify(this.documents));

        return document;
    }

    getUserDocuments(userId = null) {
        const targetUserId = userId || this.currentUser?.id;
        return this.documents.filter(doc => doc.userId === targetUserId);
    }

    // Message Methods
    sendMessage(messageData) {
        const message = {
            id: Date.now(),
            ...messageData,
            sentAt: new Date().toISOString(),
            read: false
        };

        this.messages.push(message);
        localStorage.setItem('messages', JSON.stringify(this.messages));

        // Create notification for recipient
        this.addNotification({
            userId: messageData.recipientId,
            title: 'New Message',
            message: `You have received a new message: ${messageData.subject}`,
            type: 'info'
        });

        return message;
    }

    getUserMessages(userId = null) {
        const targetUserId = userId || this.currentUser?.id;
        return this.messages.filter(msg => 
            msg.senderId === targetUserId || msg.recipientId === targetUserId
        );
    }

    markMessageAsRead(messageId) {
        const message = this.messages.find(msg => msg.id === messageId);
        if (message) {
            message.read = true;
            localStorage.setItem('messages', JSON.stringify(this.messages));
        }
    }

    // Notification Methods
    addNotification(notificationData) {
        const notification = {
            id: Date.now(),
            ...notificationData,
            createdAt: new Date().toISOString(),
            read: false
        };

        this.notifications.push(notification);
        localStorage.setItem('notifications', JSON.stringify(this.notifications));

        // Update UI if user is currently logged in
        if (this.currentUser && notification.userId === this.currentUser.id) {
            this.updateNotificationUI();
            this.showToastNotification(notification);
        }

        return notification;
    }

    getUserNotifications(userId = null) {
        const targetUserId = userId || this.currentUser?.id;
        return this.notifications
            .filter(notif => notif.userId === targetUserId)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    markNotificationAsRead(notificationId) {
        const notification = this.notifications.find(notif => notif.id === notificationId);
        if (notification) {
            notification.read = true;
            localStorage.setItem('notifications', JSON.stringify(this.notifications));
            this.updateNotificationUI();
        }
    }

    // UI Update Methods
    updateUserInterface() {
        if (!this.currentUser) return;

        // Update user name displays
        const userNameElements = document.querySelectorAll('#userName, #officerName');
        userNameElements.forEach(el => {
            if (el) el.textContent = this.currentUser.fullName;
        });

        // Update notification counts
        this.updateNotificationUI();
    }

    updateNotificationUI() {
        if (!this.currentUser) return;

        const unreadNotifications = this.getUserNotifications().filter(notif => !notif.read);
        const unreadMessages = this.getUserMessages().filter(msg => 
            msg.recipientId === this.currentUser.id && !msg.read
        );

        // Update notification count
        const notificationCountElements = document.querySelectorAll('#notificationCount, #officerNotificationCount');
        notificationCountElements.forEach(el => {
            if (el) el.textContent = unreadNotifications.length;
        });

        // Update messages badge
        const messagesBadgeElements = document.querySelectorAll('#messagesBadge');
        messagesBadgeElements.forEach(el => {
            if (el) el.textContent = unreadMessages.length;
        });
    }

    showToastNotification(notification) {
        const container = document.getElementById('notificationContainer');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `notification ${notification.type}`;
        toast.innerHTML = `
            <div style="display: flex; align-items: center; gap: 0.5rem;">
                <i class="fas fa-${this.getNotificationIcon(notification.type)}"></i>
                <div>
                    <strong>${notification.title}</strong>
                    <p style="margin: 0; font-size: 0.875rem; opacity: 0.9;">${notification.message}</p>
                </div>
            </div>
        `;

        container.appendChild(toast);

        // Auto-remove after 5 seconds
        setTimeout(() => {
            toast.style.animation = 'slideOutRight 0.3s ease-out';
            setTimeout(() => {
                if (container.contains(toast)) {
                    container.removeChild(toast);
                }
            }, 300);
        }, 5000);
    }

    getNotificationIcon(type) {
        const icons = {
            success: 'check-circle',
            error: 'exclamation-circle',
            warning: 'exclamation-triangle',
            info: 'info-circle'
        };
        return icons[type] || 'bell';
    }

    // Utility Methods
    setupEventListeners() {
        // Handle form submissions
        document.addEventListener('submit', (e) => {
            if (e.target.id === 'loginForm') {
                e.preventDefault();
                this.handleLogin(e);
            } else if (e.target.id === 'registerForm') {
                e.preventDefault();
                this.handleRegister(e);
            }
        });
    }

    async handleLogin(event) {
        const form = event.target;
        
        // Validate form
        if (!validateForm(form)) {
            return;
        }
        
        await handleFormSubmission(form, async () => {
            const formData = new FormData(event.target);
            const email = formData.get('email') || document.getElementById('loginEmail')?.value;
            const password = formData.get('password') || document.getElementById('loginPassword')?.value;

            try {
                await this.login(email, password);
            } catch (error) {
                this.showToastNotification({
                    title: 'Login Failed',
                    message: error.message,
                    type: 'error'
                });
            }
        });
    }

    async handleRegister(event) {
        const form = event.target;
        
        // Validate form
        if (!validateForm(form)) {
            return;
        }
        
        await handleFormSubmission(form, async () => {
            const formData = new FormData(event.target);
            const userData = {
                fullName: formData.get('fullName') || document.getElementById('regFullName')?.value,
                nrc: formData.get('nrc') || document.getElementById('regNRC')?.value,
                email: formData.get('email') || document.getElementById('regEmail')?.value,
                phone: formData.get('phone') || document.getElementById('regPhone')?.value,
                address: formData.get('address') || document.getElementById('regAddress')?.value,
                password: formData.get('password') || document.getElementById('regPassword')?.value
            };

            const confirmPassword = formData.get('confirmPassword') || document.getElementById('regConfirmPassword')?.value;

            if (userData.password !== confirmPassword) {
                this.showToastNotification({
                    title: 'Registration Failed',
                    message: 'Passwords do not match',
                    type: 'error'
                });
                return;
            }

            try {
                await this.register(userData);
            } catch (error) {
                this.showToastNotification({
                    title: 'Registration Failed',
                    message: error.message,
                    type: 'error'
                });
            }
        });
    }

    // Report Generation Methods
    generateReport(type) {
        switch (type) {
            case 'applicant-summary':
                return this.generateApplicantSummaryReport();
            case 'status-distribution':
                return this.generateStatusDistributionReport();
            case 'monthly':
                return this.generateMonthlyReport();
            default:
                throw new Error('Unknown report type');
        }
    }

    generateApplicantSummaryReport() {
        const report = {
            totalApplicants: this.applications.length,
            statusBreakdown: {},
            generatedAt: new Date().toISOString()
        };

        // Count by status
        this.applications.forEach(app => {
            report.statusBreakdown[app.status] = (report.statusBreakdown[app.status] || 0) + 1;
        });

        return report;
    }

    generateStatusDistributionReport() {
        const statusCounts = {};
        this.applications.forEach(app => {
            statusCounts[app.status] = (statusCounts[app.status] || 0) + 1;
        });

        return {
            statusDistribution: statusCounts,
            totalApplications: this.applications.length,
            generatedAt: new Date().toISOString()
        };
    }

    generateMonthlyReport() {
        const currentMonth = new Date().getMonth();
        const currentYear = new Date().getFullYear();
        
        const monthlyApplications = this.applications.filter(app => {
            const appDate = new Date(app.submittedAt);
            return appDate.getMonth() === currentMonth && appDate.getFullYear() === currentYear;
        });

        return {
            month: currentMonth + 1,
            year: currentYear,
            totalApplications: monthlyApplications.length,
            applications: monthlyApplications,
            generatedAt: new Date().toISOString()
        };
    }

    exportData() {
        const data = {
            applications: this.applications,
            users: this.users.map(user => ({ ...user, password: undefined })), // Remove passwords
            messages: this.messages,
            documents: this.documents,
            exportedAt: new Date().toISOString()
        };

        const dataStr = JSON.stringify(data, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        
        const link = document.createElement('a');
        link.href = URL.createObjectURL(dataBlob);
        link.download = `police-recruiting-data-${new Date().toISOString().split('T')[0]}.json`;
        link.click();
    }
}

// Initialize the system
const recruitingSystem = new PoliceRecruitingSystem();

// Global functions for HTML event handlers
function showAuthModal(type = 'login') {
    const modal = document.getElementById('authModal');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    if (modal) {
        // Add show class for better styling
        modal.classList.add('show');
        modal.style.display = 'block';
        modal.setAttribute('aria-hidden', 'false');
        
        // Prevent body scroll when modal is open
        document.body.style.overflow = 'hidden';
        
        // Center modal content
        const modalContent = modal.querySelector('.modal-content');
        if (modalContent) {
            modalContent.scrollTop = 0;
        }
        
        if (type === 'register') {
            loginForm?.classList.remove('active');
            registerForm?.classList.add('active');
            
            // Focus first input in register form
            setTimeout(() => {
                const firstInput = registerForm?.querySelector('input');
                if (firstInput) firstInput.focus();
            }, 300);
        } else {
            registerForm?.classList.remove('active');
            loginForm?.classList.add('active');
            
            // Focus first input in login form
            setTimeout(() => {
                const firstInput = loginForm?.querySelector('input');
                if (firstInput) firstInput.focus();
            }, 300);
        }
        
        // Handle window resize
        handleModalResize();
        window.addEventListener('resize', handleModalResize);
    }
}

function closeAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) {
        // Add closing animation
        modal.classList.add('closing');
        
        setTimeout(() => {
            modal.style.display = 'none';
            modal.classList.remove('show', 'closing');
            modal.setAttribute('aria-hidden', 'true');
            
            // Restore body scroll
            document.body.style.overflow = '';
            
            // Remove resize listener
            window.removeEventListener('resize', handleModalResize);
            
            // Clear form data
            const forms = modal.querySelectorAll('form');
            forms.forEach(form => form.reset());
        }, 300);
    }
}

function handleModalResize() {
    const modal = document.getElementById('authModal');
    const modalContent = modal?.querySelector('.modal-content');
    
    if (!modal || !modalContent) return;
    
    const windowHeight = window.innerHeight;
    const windowWidth = window.innerWidth;
    
    // Adjust modal for small screens
    if (windowHeight < 600 || windowWidth < 480) {
        modalContent.style.maxHeight = '95vh';
        modalContent.style.margin = '2.5vh auto';
    } else if (windowHeight < 800) {
        modalContent.style.maxHeight = '90vh';
        modalContent.style.margin = '5vh auto';
    } else {
        modalContent.style.maxHeight = '85vh';
        modalContent.style.margin = '7.5vh auto';
    }
    
    // Ensure form is scrollable if content is too tall
    const authForm = modalContent.querySelector('.auth-form.active');
    if (authForm) {
        const contentHeight = modalContent.scrollHeight;
        const maxHeight = parseInt(modalContent.style.maxHeight);
        
        if (contentHeight > maxHeight) {
            authForm.style.overflowY = 'auto';
        } else {
            authForm.style.overflowY = 'visible';
        }
    }
}

function switchToLogin() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    registerForm?.classList.remove('active');
    loginForm?.classList.add('active');
    
    // Focus first input and handle modal resize
    setTimeout(() => {
        const firstInput = loginForm?.querySelector('input');
        if (firstInput) firstInput.focus();
        handleModalResize();
    }, 100);
}

function switchToRegister() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    loginForm?.classList.remove('active');
    registerForm?.classList.add('active');
    
    // Focus first input and handle modal resize
    setTimeout(() => {
        const firstInput = registerForm?.querySelector('input');
        if (firstInput) firstInput.focus();
        handleModalResize();
    }, 100);
}

async function handleLogin(event) {
    event.preventDefault();
    await recruitingSystem.handleLogin(event);
}

async function handleRegister(event) {
    event.preventDefault();
    await recruitingSystem.handleRegister(event);
}

function logout() {
    recruitingSystem.logout();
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

// Handle form validation with better UX
function validateForm(form) {
    const inputs = form.querySelectorAll('input[required], select[required], textarea[required]');
    let isValid = true;
    
    inputs.forEach(input => {
        const formGroup = input.closest('.form-group');
        
        if (!input.value.trim()) {
            formGroup?.classList.add('error');
            formGroup?.classList.remove('success');
            isValid = false;
            
            // Add error message if not exists
            if (!formGroup?.querySelector('.error-message')) {
                const errorMsg = document.createElement('div');
                errorMsg.className = 'error-message';
                errorMsg.innerHTML = '<i class="fas fa-exclamation-circle"></i> This field is required';
                formGroup?.appendChild(errorMsg);
            }
        } else {
            formGroup?.classList.remove('error');
            formGroup?.classList.add('success');
            
            // Remove error message
            const errorMsg = formGroup?.querySelector('.error-message');
            if (errorMsg) errorMsg.remove();
        }
    });
    
    return isValid;
}

// Enhanced form submission with loading states
async function handleFormSubmission(form, submitHandler) {
    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn?.innerHTML;
    
    if (submitBtn) {
        submitBtn.classList.add('btn-loading');
        submitBtn.disabled = true;
    }
    
    try {
        await submitHandler();
    } catch (error) {
        console.error('Form submission error:', error);
    } finally {
        if (submitBtn) {
            submitBtn.classList.remove('btn-loading');
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
        }
    }
}

// Password strength checker
function checkPasswordStrength(password) {
    const strengthDiv = document.getElementById('passwordStrength');
    if (!strengthDiv) return;

    const validation = SecurityUtils.validatePassword(password);
    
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
        ${validation.errors.length > 0 ? `<div style="color: #dc3545; margin-top: 0.25rem;">${validation.errors.join('. ')}</div>` : ''}
    `;
}

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PoliceRecruitingSystem;
}
// Applicant Dashboard Functions
function initializeApplicantDashboard() {
    if (!recruitingSystem.checkAuth()) return;
    
    loadApplicantData();
    updateApplicantStats();
    loadRecentActivity();
    populateApplicationForm();
}

function loadApplicantData() {
    const user = recruitingSystem.currentUser;
    if (!user) return;

    // Update profile information
    const profileFields = {
        'profileFullName': user.fullName,
        'profileNRC': user.nrc,
        'profileEmail': user.email,
        'profilePhone': user.phone,
        'profileAddress': user.address
    };

    Object.entries(profileFields).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.value = value;
    });
}

function updateApplicantStats() {
    const user = recruitingSystem.currentUser;
    if (!user) return;

    // Get user's application
    const userApplication = recruitingSystem.applications.find(app => app.userId === user.id);
    const userDocuments = recruitingSystem.getUserDocuments();
    const unreadMessages = recruitingSystem.getUserMessages().filter(msg => 
        msg.recipientId === user.id && !msg.read
    );

    // Update stats
    const applicationStatus = document.getElementById('applicationStatus');
    if (applicationStatus) {
        applicationStatus.textContent = userApplication ? 
            userApplication.status.charAt(0).toUpperCase() + userApplication.status.slice(1) : 
            'Not Started';
    }

    const documentsCount = document.getElementById('documentsCount');
    if (documentsCount) {
        documentsCount.textContent = `${userDocuments.length}/4`;
    }

    const unreadMessagesCount = document.getElementById('unreadMessages');
    if (unreadMessagesCount) {
        unreadMessagesCount.textContent = unreadMessages.length;
    }
}

function loadRecentActivity() {
    const activityContainer = document.getElementById('recentActivity');
    if (!activityContainer) return;

    const notifications = recruitingSystem.getUserNotifications().slice(0, 5);
    
    if (notifications.length === 0) {
        activityContainer.innerHTML = '<p style="color: var(--gray-500); font-style: italic;">No recent activity</p>';
        return;
    }

    activityContainer.innerHTML = notifications.map(notification => `
        <div class="activity-item">
            <strong>${notification.title}</strong>
            <p style="margin: 0; color: var(--gray-600); font-size: 0.8rem;">
                ${notification.message}
            </p>
            <small style="color: var(--gray-500);">
                ${new Date(notification.createdAt).toLocaleDateString()}
            </small>
        </div>
    `).join('');
}

function populateApplicationForm() {
    const user = recruitingSystem.currentUser;
    if (!user) return;

    // Pre-fill form with user data
    const formFields = {
        'appFullName': user.fullName,
        'appNRC': user.nrc,
        'appEmail': user.email,
        'appPhone': user.phone,
        'appAddress': user.address
    };

    Object.entries(formFields).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.value = value;
    });

    // Load existing application data if available
    const existingApplication = recruitingSystem.applications.find(app => app.userId === user.id);
    if (existingApplication) {
        const appFields = {
            'appDateOfBirth': existingApplication.dateOfBirth,
            'appGender': existingApplication.gender,
            'appEducationLevel': existingApplication.educationLevel,
            'appInstitution': existingApplication.institution,
            'appGraduationYear': existingApplication.graduationYear,
            'appGrade': existingApplication.grade,
            'appPosition': existingApplication.position
        };

        Object.entries(appFields).forEach(([id, value]) => {
            const element = document.getElementById(id);
            if (element && value) element.value = value;
        });
    }
}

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

function submitApplication(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const applicationData = {
        dateOfBirth: formData.get('dateOfBirth') || document.getElementById('appDateOfBirth')?.value,
        gender: formData.get('gender') || document.getElementById('appGender')?.value,
        educationLevel: formData.get('educationLevel') || document.getElementById('appEducationLevel')?.value,
        institution: formData.get('institution') || document.getElementById('appInstitution')?.value,
        graduationYear: formData.get('graduationYear') || document.getElementById('appGraduationYear')?.value,
        grade: formData.get('grade') || document.getElementById('appGrade')?.value,
        position: formData.get('position') || document.getElementById('appPosition')?.value
    };

    try {
        recruitingSystem.submitApplication(applicationData);
        recruitingSystem.showToastNotification({
            title: 'Success',
            message: 'Application submitted successfully!',
            type: 'success'
        });
        updateApplicantStats();
    } catch (error) {
        recruitingSystem.showToastNotification({
            title: 'Error',
            message: error.message,
            type: 'error'
        });
    }
}

function saveDraft() {
    recruitingSystem.showToastNotification({
        title: 'Draft Saved',
        message: 'Your application draft has been saved.',
        type: 'info'
    });
}

function uploadDocument(type, input) {
    const file = input.files[0];
    if (!file) return;

    // Simulate file upload (in real app, this would upload to server)
    const documentData = {
        type: type,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type
    };

    try {
        recruitingSystem.uploadDocument(documentData);
        
        // Update UI
        const statusElement = document.getElementById(type + 'Status');
        if (statusElement) {
            statusElement.innerHTML = '<span class="status-uploaded">Uploaded</span>';
        }

        const cardElement = document.getElementById(type + 'Card');
        if (cardElement) {
            cardElement.style.borderColor = 'var(--success)';
        }

        recruitingSystem.showToastNotification({
            title: 'Document Uploaded',
            message: `${file.name} has been uploaded successfully.`,
            type: 'success'
        });

        updateApplicantStats();
    } catch (error) {
        recruitingSystem.showToastNotification({
            title: 'Upload Failed',
            message: error.message,
            type: 'error'
        });
    }
}

function loadDocumentStatus() {
    const userDocuments = recruitingSystem.getUserDocuments();
    
    // Update document status for each type
    ['nrc', 'certificate', 'photo', 'medical'].forEach(type => {
        const doc = userDocuments.find(d => d.type === type);
        const statusElement = document.getElementById(type + 'Status');
        const cardElement = document.getElementById(type + 'Card');
        
        if (doc && statusElement && cardElement) {
            statusElement.innerHTML = '<span class="status-uploaded">Uploaded</span>';
            cardElement.style.borderColor = 'var(--success)';
        }
    });
}

function loadApplicationStatus() {
    const user = recruitingSystem.currentUser;
    if (!user) return;

    const application = recruitingSystem.applications.find(app => app.userId === user.id);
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

    const statusSteps = [
        { key: 'submitted', title: 'Application Submitted', icon: 'paper-plane' },
        { key: 'under-review', title: 'Under Review', icon: 'search' },
        { key: 'shortlisted', title: 'Shortlisted', icon: 'check-circle' },
        { key: 'interview', title: 'Interview Scheduled', icon: 'calendar' },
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
                    ${isCurrent && application.lastUpdated ? 
                        `<small>Updated: ${new Date(application.lastUpdated).toLocaleDateString()}</small>` : 
                        ''
                    }
                </div>
            </div>
        `;
    }).join('');
}

function loadMessages() {
    const messagesList = document.getElementById('messagesList');
    if (!messagesList) return;

    const messages = recruitingSystem.getUserMessages();
    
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
        <div class="message-item ${message.read ? '' : 'unread'}" onclick="openMessage(${message.id})">
            <div class="message-header">
                <strong>${message.subject}</strong>
                <span class="message-date">${new Date(message.sentAt).toLocaleDateString()}</span>
            </div>
            <p class="message-preview">${message.content.substring(0, 100)}...</p>
            ${!message.read ? '<div class="unread-indicator"></div>' : ''}
        </div>
    `).join('');
}

function openMessage(messageId) {
    const message = recruitingSystem.messages.find(msg => msg.id === messageId);
    if (!message) return;

    // Mark as read
    recruitingSystem.markMessageAsRead(messageId);
    
    // Show message modal or expand inline
    alert(`Subject: ${message.subject}\n\nMessage: ${message.content}`);
    
    // Reload messages to update read status
    loadMessages();
    recruitingSystem.updateNotificationUI();
}

function updateProfile(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const updatedData = {
        fullName: formData.get('fullName') || document.getElementById('profileFullName')?.value,
        email: formData.get('email') || document.getElementById('profileEmail')?.value,
        phone: formData.get('phone') || document.getElementById('profilePhone')?.value,
        address: formData.get('address') || document.getElementById('profileAddress')?.value
    };

    // Update user data
    Object.assign(recruitingSystem.currentUser, updatedData);
    
    // Update in storage
    const userIndex = recruitingSystem.users.findIndex(u => u.id === recruitingSystem.currentUser.id);
    if (userIndex !== -1) {
        recruitingSystem.users[userIndex] = recruitingSystem.currentUser;
        localStorage.setItem('users', JSON.stringify(recruitingSystem.users));
        localStorage.setItem('currentUser', JSON.stringify(recruitingSystem.currentUser));
    }

    recruitingSystem.showToastNotification({
        title: 'Profile Updated',
        message: 'Your profile has been updated successfully.',
        type: 'success'
    });
}

function toggleNotifications() {
    // Toggle notifications dropdown (implement as needed)
    console.log('Toggle notifications');
}
// Officer Dashboard Functions
function initializeOfficerDashboard() {
    if (!recruitingSystem.checkAuth()) return;
    
    loadOfficerStats();
    loadApplicationsForReview();
    populateMessageRecipients();
}

function loadOfficerStats() {
    const applications = recruitingSystem.applications;
    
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
        case 'reports':
            // Reports are generated on demand
            break;
    }
}

function loadApplicationsForReview() {
    const applicationsGrid = document.getElementById('applicationsGrid');
    if (!applicationsGrid) return;

    const applications = recruitingSystem.applications;
    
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
        const applicant = recruitingSystem.users.find(u => u.id === application.userId);
        const statusClass = application.status.replace('-', '');
        
        return `
            <div class="application-card ${statusClass}" onclick="viewApplicationDetails(${application.id})">
                <div class="application-header">
                    <h4>${application.applicantName}</h4>
                    <span class="status-badge status-${statusClass}">${application.status}</span>
                </div>
                <div class="application-info">
                    <p><i class="fas fa-envelope"></i> ${application.applicantEmail}</p>
                    <p><i class="fas fa-id-card"></i> ${application.applicantNRC}</p>
                    <p><i class="fas fa-briefcase"></i> ${application.position || 'Not specified'}</p>
                    <p><i class="fas fa-calendar"></i> ${new Date(application.submittedAt).toLocaleDateString()}</p>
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
}

function filterApplications() {
    const statusFilter = document.getElementById('statusFilter')?.value;
    const searchTerm = document.getElementById('searchApplications')?.value.toLowerCase();
    
    let filteredApplications = recruitingSystem.applications;
    
    if (statusFilter) {
        filteredApplications = filteredApplications.filter(app => app.status === statusFilter);
    }
    
    if (searchTerm) {
        filteredApplications = filteredApplications.filter(app => 
            app.applicantName.toLowerCase().includes(searchTerm) ||
            app.applicantEmail.toLowerCase().includes(searchTerm) ||
            app.applicantNRC.toLowerCase().includes(searchTerm)
        );
    }
    
    // Update the display with filtered applications
    displayFilteredApplications(filteredApplications);
}

function searchApplications() {
    filterApplications();
}

function displayFilteredApplications(applications) {
    const applicationsGrid = document.getElementById('applicationsGrid');
    if (!applicationsGrid) return;

    if (applications.length === 0) {
        applicationsGrid.innerHTML = `
            <div style="text-align: center; padding: 2rem; color: var(--gray-500); grid-column: 1 / -1;">
                <i class="fas fa-search" style="font-size: 3rem; margin-bottom: 1rem; opacity: 0.5;"></i>
                <p>No applications match your criteria</p>
            </div>
        `;
        return;
    }

    applicationsGrid.innerHTML = applications.map(application => {
        const statusClass = application.status.replace('-', '');
        
        return `
            <div class="application-card ${statusClass}" onclick="viewApplicationDetails(${application.id})">
                <div class="application-header">
                    <h4>${application.applicantName}</h4>
                    <span class="status-badge status-${statusClass}">${application.status}</span>
                </div>
                <div class="application-info">
                    <p><i class="fas fa-envelope"></i> ${application.applicantEmail}</p>
                    <p><i class="fas fa-id-card"></i> ${application.applicantNRC}</p>
                    <p><i class="fas fa-briefcase"></i> ${application.position || 'Not specified'}</p>
                    <p><i class="fas fa-calendar"></i> ${new Date(application.submittedAt).toLocaleDateString()}</p>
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
}

function updateApplicationStatus(applicationId, status) {
    try {
        recruitingSystem.updateApplicationStatus(applicationId, status, recruitingSystem.currentUser.id);
        
        recruitingSystem.showToastNotification({
            title: 'Status Updated',
            message: `Application has been ${status}.`,
            type: 'success'
        });
        
        loadOfficerStats();
        loadApplicationsForReview();
    } catch (error) {
        recruitingSystem.showToastNotification({
            title: 'Error',
            message: error.message,
            type: 'error'
        });
    }
}

function viewApplicationDetails(applicationId) {
    const application = recruitingSystem.applications.find(app => app.id === applicationId);
    if (!application) return;

    const applicant = recruitingSystem.users.find(u => u.id === application.userId);
    const documents = recruitingSystem.documents.filter(doc => doc.userId === application.userId);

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
                    <span>${application.applicantName}</span>
                </div>
                <div class="detail-item">
                    <label>NRC Number:</label>
                    <span>${application.applicantNRC}</span>
                </div>
                <div class="detail-item">
                    <label>Email:</label>
                    <span>${application.applicantEmail}</span>
                </div>
                <div class="detail-item">
                    <label>Phone:</label>
                    <span>${applicant?.phone || 'Not provided'}</span>
                </div>
                <div class="detail-item">
                    <label>Address:</label>
                    <span>${applicant?.address || 'Not provided'}</span>
                </div>
            </div>

            <div class="detail-section">
                <h3>Application Information</h3>
                <div class="detail-item">
                    <label>Position Applied:</label>
                    <span>${application.position || 'Not specified'}</span>
                </div>
                <div class="detail-item">
                    <label>Date of Birth:</label>
                    <span>${application.dateOfBirth || 'Not provided'}</span>
                </div>
                <div class="detail-item">
                    <label>Gender:</label>
                    <span>${application.gender || 'Not provided'}</span>
                </div>
                <div class="detail-item">
                    <label>Education Level:</label>
                    <span>${application.educationLevel || 'Not provided'}</span>
                </div>
                <div class="detail-item">
                    <label>Institution:</label>
                    <span>${application.institution || 'Not provided'}</span>
                </div>
                <div class="detail-item">
                    <label>Graduation Year:</label>
                    <span>${application.graduationYear || 'Not provided'}</span>
                </div>
            </div>

            <div class="detail-section">
                <h3>Documents</h3>
                <div class="documents-list">
                    ${documents.length > 0 ? 
                        documents.map(doc => `
                            <div class="document-item">
                                <i class="fas fa-file"></i>
                                <span>${doc.fileName}</span>
                                <small>(${doc.type})</small>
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
                    <span class="status-badge status-${application.status.replace('-', '')}">${application.status}</span>
                </div>
                <div class="detail-item">
                    <label>Submitted:</label>
                    <span>${new Date(application.submittedAt).toLocaleString()}</span>
                </div>
                <div class="detail-item">
                    <label>Last Updated:</label>
                    <span>${new Date(application.lastUpdated).toLocaleString()}</span>
                </div>
                
                ${application.status === 'submitted' ? `
                    <div class="action-buttons" style="margin-top: 1rem;">
                        <button class="btn-success" onclick="updateApplicationStatus(${application.id}, 'shortlisted'); closeApplicationModal();">
                            <i class="fas fa-check"></i> Shortlist
                        </button>
                        <button class="btn-danger" onclick="updateApplicationStatus(${application.id}, 'rejected'); closeApplicationModal();">
                            <i class="fas fa-times"></i> Reject
                        </button>
                        <button class="btn-secondary" onclick="composeMessageToApplicant(${application.userId})">
                            <i class="fas fa-envelope"></i> Send Message
                        </button>
                    </div>
                ` : ''}
            </div>
        </div>
    `;

    modal.style.display = 'block';
}

function closeApplicationModal() {
    const modal = document.getElementById('applicationModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

function loadScreeningData() {
    const screeningResults = document.getElementById('screeningResults');
    if (!screeningResults) return;

    const applications = recruitingSystem.applications.filter(app => app.status === 'submitted');
    
    screeningResults.innerHTML = `
        <h3>Applications Ready for Screening (${applications.length})</h3>
        <div class="screening-list">
            ${applications.map(app => `
                <div class="screening-item">
                    <div class="applicant-info">
                        <h4>${app.applicantName}</h4>
                        <p>Position: ${app.position || 'Not specified'}</p>
                        <p>Submitted: ${new Date(app.submittedAt).toLocaleDateString()}</p>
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
}

function autoScreen() {
    const applications = recruitingSystem.applications.filter(app => app.status === 'submitted');
    let screenedCount = 0;

    applications.forEach(app => {
        // Simple auto-screening logic (can be enhanced)
        const hasRequiredDocs = recruitingSystem.documents.filter(doc => doc.userId === app.userId).length >= 3;
        const hasEducation = app.educationLevel && app.educationLevel !== '';
        
        if (hasRequiredDocs && hasEducation) {
            recruitingSystem.updateApplicationStatus(app.id, 'shortlisted', recruitingSystem.currentUser.id);
            screenedCount++;
        }
    });

    recruitingSystem.showToastNotification({
        title: 'Auto Screening Complete',
        message: `${screenedCount} applications have been automatically shortlisted.`,
        type: 'success'
    });

    loadOfficerStats();
    loadScreeningData();
}

function populateMessageRecipients() {
    const recipientSelect = document.getElementById('messageRecipient');
    if (!recipientSelect) return;

    const applicants = recruitingSystem.users.filter(user => user.role === 'applicant');
    
    recipientSelect.innerHTML = '<option value="">Select Applicant</option>' +
        applicants.map(applicant => 
            `<option value="${applicant.id}">${applicant.fullName} (${applicant.email})</option>`
        ).join('');
}

function sendMessage(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const messageData = {
        senderId: recruitingSystem.currentUser.id,
        senderName: recruitingSystem.currentUser.fullName,
        recipientId: parseInt(formData.get('recipient') || document.getElementById('messageRecipient')?.value),
        subject: formData.get('subject') || document.getElementById('messageSubject')?.value,
        content: formData.get('content') || document.getElementById('messageContent')?.value
    };

    if (!messageData.recipientId || !messageData.subject || !messageData.content) {
        recruitingSystem.showToastNotification({
            title: 'Error',
            message: 'Please fill in all required fields.',
            type: 'error'
        });
        return;
    }

    try {
        recruitingSystem.sendMessage(messageData);
        
        recruitingSystem.showToastNotification({
            title: 'Message Sent',
            message: 'Your message has been sent successfully.',
            type: 'success'
        });

        // Reset form
        event.target.reset();
        
    } catch (error) {
        recruitingSystem.showToastNotification({
            title: 'Error',
            message: error.message,
            type: 'error'
        });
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

function loadMessageHistory() {
    const messageHistory = document.getElementById('messageHistory');
    if (!messageHistory) return;

    const messages = recruitingSystem.messages.filter(msg => msg.senderId === recruitingSystem.currentUser.id);
    
    if (messages.length === 0) {
        messageHistory.innerHTML = '<p style="text-align: center; color: var(--gray-500);">No messages sent yet</p>';
        return;
    }

    messageHistory.innerHTML = messages.map(message => {
        const recipient = recruitingSystem.users.find(u => u.id === message.recipientId);
        return `
            <div class="message-history-item">
                <div class="message-header">
                    <strong>To: ${recipient?.fullName || 'Unknown'}</strong>
                    <span class="message-date">${new Date(message.sentAt).toLocaleDateString()}</span>
                </div>
                <div class="message-subject">${message.subject}</div>
                <div class="message-preview">${message.content.substring(0, 100)}...</div>
            </div>
        `;
    }).join('');
}

function useTemplate(templateType) {
    const templates = {
        interview: {
            subject: 'Interview Invitation - Police Recruitment',
            content: 'Dear Applicant,\n\nCongratulations! Your application has been shortlisted for the police recruitment process. You are invited for an interview.\n\nInterview Details:\nDate: [DATE]\nTime: [TIME]\nVenue: [VENUE]\n\nPlease bring all original documents for verification.\n\nBest regards,\nRecruitment Team'
        },
        rejection: {
            subject: 'Application Status Update - Police Recruitment',
            content: 'Dear Applicant,\n\nThank you for your interest in joining the police force. After careful review of your application, we regret to inform you that you have not been selected for the next stage of the recruitment process.\n\nWe encourage you to apply again in future recruitment cycles.\n\nBest regards,\nRecruitment Team'
        },
        documents: {
            subject: 'Additional Documents Required - Police Recruitment',
            content: 'Dear Applicant,\n\nWe are reviewing your application for the police recruitment process. To proceed with your application, we require the following additional documents:\n\n- [LIST DOCUMENTS]\n\nPlease upload these documents through your applicant portal within 7 days.\n\nBest regards,\nRecruitment Team'
        },
        selection: {
            subject: 'Congratulations - Police Recruitment Selection',
            content: 'Dear Applicant,\n\nCongratulations! We are pleased to inform you that you have been selected for the police training program.\n\nNext Steps:\n- Report to [LOCATION] on [DATE]\n- Bring all original documents\n- Complete medical examination\n\nWelcome to the police force!\n\nBest regards,\nRecruitment Team'
        }
    };

    const template = templates[templateType];
    if (template) {
        document.getElementById('messageSubject').value = template.subject;
        document.getElementById('messageContent').value = template.content;
        
        // Switch to compose tab
        showCommTab('compose');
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

function generateReport(reportType) {
    try {
        const report = recruitingSystem.generateReport(reportType);
        
        // Create and download report
        const reportData = JSON.stringify(report, null, 2);
        const blob = new Blob([reportData], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `${reportType}-report-${new Date().toISOString().split('T')[0]}.json`;
        link.click();
        
        URL.revokeObjectURL(url);
        
        recruitingSystem.showToastNotification({
            title: 'Report Generated',
            message: `${reportType} report has been downloaded.`,
            type: 'success'
        });
        
    } catch (error) {
        recruitingSystem.showToastNotification({
            title: 'Error',
            message: error.message,
            type: 'error'
        });
    }
}

function exportData() {
    try {
        recruitingSystem.exportData();
        
        recruitingSystem.showToastNotification({
            title: 'Data Exported',
            message: 'All system data has been exported successfully.',
            type: 'success'
        });
        
    } catch (error) {
        recruitingSystem.showToastNotification({
            title: 'Export Failed',
            message: error.message,
            type: 'error'
        });
    }
}
// Mobile Menu Functions
function toggleMobileMenu() {
    const navLinks = document.getElementById('navLinks');
    const menuToggle = document.querySelector('.mobile-menu-toggle');
    
    if (navLinks) {
        navLinks.classList.toggle('active');
        
        // Toggle active class on button
        menuToggle?.classList.toggle('active');
        
        // Change icon
        const icon = menuToggle?.querySelector('i');
        if (icon) {
            if (navLinks.classList.contains('active')) {
                icon.className = 'fas fa-bars';
            }
        }
        
        // Prevent body scroll when menu is open
        if (navLinks.classList.contains('active')) {
            document.body.style.overflow = 'hidden';
            
            // Add click listener to close button (::after pseudo-element area)
            setTimeout(() => {
                navLinks.addEventListener('click', handleMenuClick);
            }, 100);
        } else {
            document.body.style.overflow = '';
            navLinks.removeEventListener('click', handleMenuClick);
        }
    }
}

function handleMenuClick(event) {
    const navLinks = document.getElementById('navLinks');
    if (!navLinks) return;
    
    // Get click position
    const rect = navLinks.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const clickY = event.clientY - rect.top;
    
    // Check if click is in the close button area (top-right)
    if (clickX > rect.width - 80 && clickY < 80) {
        closeMobileMenu();
    }
}

function closeMobileMenu() {
    const navLinks = document.getElementById('navLinks');
    const menuToggle = document.querySelector('.mobile-menu-toggle');
    
    if (navLinks && navLinks.classList.contains('active')) {
        navLinks.classList.remove('active');
        menuToggle?.classList.remove('active');
        
        // Change icon back
        const icon = menuToggle?.querySelector('i');
        if (icon) {
            icon.className = 'fas fa-bars';
        }
        
        // Restore body scroll
        document.body.style.overflow = '';
        
        // Remove click listener
        navLinks.removeEventListener('click', handleMenuClick);
    }
}

// Close mobile menu when clicking outside
document.addEventListener('click', function(event) {
    const navLinks = document.getElementById('navLinks');
    const menuToggle = document.querySelector('.mobile-menu-toggle');
    const navBrand = document.querySelector('.nav-brand');
    
    if (navLinks && navLinks.classList.contains('active')) {
        // Check if click is outside menu and toggle button
        if (!navLinks.contains(event.target) && 
            !menuToggle?.contains(event.target) &&
            !navBrand?.contains(event.target)) {
            closeMobileMenu();
        }
    }
});

// Close mobile menu on window resize
let resizeTimer;
window.addEventListener('resize', function() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function() {
        if (window.innerWidth > 768) {
            closeMobileMenu();
        }
    }, 250);
});

// Smooth scroll for anchor links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        const href = this.getAttribute('href');
        if (href !== '#' && href.length > 1) {
            e.preventDefault();
            const target = document.querySelector(href);
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
                closeMobileMenu();
            }
        }
    });
});

// Dashboard Sidebar Toggle for Mobile
function toggleDashboardSidebar() {
    const sidebar = document.querySelector('.sidebar');
    if (sidebar) {
        sidebar.classList.toggle('open');
        
        // Prevent body scroll when sidebar is open on mobile
        if (window.innerWidth <= 768) {
            if (sidebar.classList.contains('open')) {
                document.body.style.overflow = 'hidden';
            } else {
                document.body.style.overflow = '';
            }
        }
    }
}

// Add mobile menu button to dashboard if needed
function initializeDashboardMobile() {
    const dashboardHeader = document.querySelector('.dashboard-header');
    const sidebar = document.querySelector('.sidebar');
    
    if (dashboardHeader && sidebar && window.innerWidth <= 768) {
        // Check if menu button already exists
        if (!dashboardHeader.querySelector('.dashboard-menu-toggle')) {
            const menuButton = document.createElement('button');
            menuButton.className = 'dashboard-menu-toggle';
            menuButton.innerHTML = '<i class="fas fa-bars"></i>';
            menuButton.onclick = toggleDashboardSidebar;
            
            const headerLeft = dashboardHeader.querySelector('.header-left');
            if (headerLeft) {
                headerLeft.insertBefore(menuButton, headerLeft.firstChild);
            }
        }
    }
}

// Initialize dashboard mobile features
if (window.location.pathname.includes('dashboard')) {
    document.addEventListener('DOMContentLoaded', initializeDashboardMobile);
    window.addEventListener('resize', initializeDashboardMobile);
}

// Add touch swipe support for mobile menu
let touchStartX = 0;
let touchEndX = 0;

document.addEventListener('touchstart', function(event) {
    touchStartX = event.changedTouches[0].screenX;
}, false);

document.addEventListener('touchend', function(event) {
    touchEndX = event.changedTouches[0].screenX;
    handleSwipe();
}, false);

function handleSwipe() {
    const navLinks = document.getElementById('navLinks');
    const sidebar = document.querySelector('.sidebar');
    
    // Swipe from right to left (close menu)
    if (touchEndX < touchStartX - 50) {
        if (navLinks && navLinks.classList.contains('active')) {
            closeMobileMenu();
        }
        if (sidebar && sidebar.classList.contains('open')) {
            toggleDashboardSidebar();
        }
    }
    
    // Swipe from left to right (open sidebar on dashboard)
    if (touchEndX > touchStartX + 50 && touchStartX < 50) {
        if (sidebar && !sidebar.classList.contains('open') && window.innerWidth <= 768) {
            toggleDashboardSidebar();
        }
    }
}