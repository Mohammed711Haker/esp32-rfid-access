/**
 * Smart Door Access Control System - Frontend JavaScript
 * ======================================================
 * Handles camera access, face capture, API communication,
 * admin dashboard, and QR session management.
 */

// ============================================================
// CONFIGURATION
// ============================================================
const API_BASE = window.location.origin;
let authToken = localStorage.getItem('adminToken') || null;
let currentStream = null; // MediaStream for camera
let registerStream = null; // MediaStream for registration camera

// ============================================================
// PAGE NAVIGATION
// ============================================================

/**
 * Show a specific page and hide all others.
 */
function showPage(pageId) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const page = document.getElementById(pageId);
    if (page) {
        page.classList.add('active');
    }

    // Load data when switching to admin dashboard tabs
    if (pageId === 'admin-dashboard') {
        loadUsers();
        loadAccessLogs();
        checkDoorStatus();
    }
}

/**
 * Switch between admin dashboard tabs.
 */
function switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));

    const tab = document.getElementById(tabId);
    if (tab) tab.classList.add('active');

    // Highlight the clicked button
    event.target.classList.add('active');

    // Load data for the tab
    if (tabId === 'users-tab') loadUsers();
    if (tabId === 'logs-tab') loadAccessLogs();
    if (tabId === 'status-tab') checkDoorStatus();
    if (tabId === 'qr-tab') generateDoorQR();
}

// ============================================================
// CAMERA HELPERS
// ============================================================

/**
 * Start the device camera and display preview.
 * @param {HTMLVideoElement} videoElement - Video element to display preview
 * @returns {MediaStream} The camera stream
 */
async function startCamera(videoElement) {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: 'user', // Front camera on mobile
                width: { ideal: 640 },
                height: { ideal: 480 }
            },
            audio: false
        });
        videoElement.srcObject = stream;
        await videoElement.play();
        return stream;
    } catch (err) {
        console.error('Camera access error:', err);
        if (err.name === 'NotAllowedError') {
            alert('Camera access denied. Please allow camera access in your browser settings.');
        } else if (err.name === 'NotFoundError') {
            alert('No camera found on this device.');
        } else {
            alert('Could not access camera: ' + err.message);
        }
        throw err;
    }
}

/**
 * Stop a camera stream.
 */
function stopCamera(stream) {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }
}

/**
 * Capture a frame from the video element as a base64 JPEG.
 * @param {HTMLVideoElement} videoElement - Video element showing camera
 * @param {HTMLCanvasElement} canvasElement - Canvas for frame capture
 * @returns {string} Base64-encoded JPEG image (with data URI prefix)
 */
function captureFrame(videoElement, canvasElement) {
    const ctx = canvasElement.getContext('2d');
    canvasElement.width = videoElement.videoWidth;
    canvasElement.height = videoElement.videoHeight;
    
    // Mirror the image to match the preview
    ctx.translate(canvasElement.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(videoElement, 0, 0);
    
    return canvasElement.toDataURL('image/jpeg', 0.9);
}

// ============================================================
// ACCESS PAGE - FACE SCANNING
// ============================================================

/**
 * Start the face scanning process on the access page.
 */
async function startFaceScan() {
    const cameraContainer = document.getElementById('camera-container');
    const videoElement = document.getElementById('camera-preview');
    const btnStart = document.getElementById('btn-start-scan');
    const btnCapture = document.getElementById('btn-capture');
    const btnCancel = document.getElementById('btn-cancel');
    const resultSection = document.getElementById('result-section');

    // Hide result from previous attempt
    resultSection.style.display = 'none';

    try {
        currentStream = await startCamera(videoElement);
        
        // Show camera and capture button
        cameraContainer.style.display = 'block';
        btnStart.style.display = 'none';
        btnCapture.style.display = 'flex';
        btnCancel.style.display = 'flex';
    } catch (err) {
        // Camera access failed - error already shown by startCamera()
    }
}

/**
 * Capture the face and send it for verification.
 */
async function captureFace() {
    const videoElement = document.getElementById('camera-preview');
    const canvasElement = document.getElementById('camera-canvas');
    const scanningIndicator = document.getElementById('scanning-indicator');
    const btnCapture = document.getElementById('btn-capture');

    // Show scanning animation
    scanningIndicator.style.display = 'block';
    btnCapture.disabled = true;
    btnCapture.innerHTML = '<span class="spinner"></span> Verifying...';

    // Capture the frame
    const imageData = captureFrame(videoElement, canvasElement);

    try {
        // Get session token from URL if present
        const urlParams = new URLSearchParams(window.location.search);
        const sessionToken = urlParams.get('session');

        // Send to backend for verification
        const response = await fetch(`${API_BASE}/api/verify-face`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                image: imageData,
                session_token: sessionToken
            })
        });

        const result = await response.json();

        if (response.ok) {
            showAccessResult(result);
        } else {
            showAccessResult({
                access_granted: false,
                message: result.detail || 'Verification failed. Please try again.'
            });
        }
    } catch (err) {
        console.error('Verification error:', err);
        showAccessResult({
            access_granted: false,
            message: 'Network error. Please check your connection and try again.'
        });
    } finally {
        // Stop camera and reset UI
        stopCamera(currentStream);
        currentStream = null;
        scanningIndicator.style.display = 'none';
    }
}

/**
 * Display the access result (granted or denied).
 */
function showAccessResult(result) {
    const scanSection = document.getElementById('scan-section');
    const resultSection = document.getElementById('result-section');
    const resultIcon = document.getElementById('result-icon');
    const resultTitle = document.getElementById('result-title');
    const resultMessage = document.getElementById('result-message');
    const lockIcon = document.getElementById('lock-icon');

    scanSection.style.display = 'none';
    resultSection.style.display = 'block';

    if (result.access_granted) {
        resultSection.className = 'card result-card granted';
        resultIcon.textContent = '✅';
        resultTitle.textContent = 'Access Granted';
        resultMessage.textContent = result.message;
        lockIcon.textContent = '🔓';
        lockIcon.classList.add('unlocked');
    } else {
        resultSection.className = 'card result-card denied';
        resultIcon.textContent = '❌';
        resultTitle.textContent = 'Access Denied';
        resultMessage.textContent = result.message;
        lockIcon.textContent = '🔒';
        lockIcon.classList.remove('unlocked');
    }
}

/**
 * Cancel the face scan and stop the camera.
 */
function cancelScan() {
    stopCamera(currentStream);
    currentStream = null;
    resetAccessPage();
}

/**
 * Reset the access page to its initial state.
 */
function resetAccessPage() {
    document.getElementById('camera-container').style.display = 'none';
    document.getElementById('btn-start-scan').style.display = 'flex';
    document.getElementById('btn-capture').style.display = 'none';
    document.getElementById('btn-capture').disabled = false;
    document.getElementById('btn-capture').innerHTML = '<span class="btn-icon">✓</span> Verify My Face';
    document.getElementById('btn-cancel').style.display = 'none';
    document.getElementById('result-section').style.display = 'none';
    document.getElementById('scan-section').style.display = 'block';
    document.getElementById('lock-icon').textContent = '🔒';
    document.getElementById('lock-icon').classList.remove('unlocked');
}

// ============================================================
// ADMIN AUTHENTICATION
// ============================================================

/**
 * Admin login.
 */
async function adminLogin() {
    const username = document.getElementById('admin-username').value;
    const password = document.getElementById('admin-password').value;
    const errorEl = document.getElementById('login-error');

    if (!username || !password) {
        errorEl.textContent = 'Please enter both username and password.';
        errorEl.style.display = 'block';
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const result = await response.json();

        if (response.ok) {
            authToken = result.access_token;
            localStorage.setItem('adminToken', authToken);
            document.getElementById('admin-welcome').textContent = `Welcome, ${username}`;
            showPage('admin-dashboard');
            errorEl.style.display = 'none';
        } else {
            errorEl.textContent = result.detail || 'Login failed.';
            errorEl.style.display = 'block';
        }
    } catch (err) {
        errorEl.textContent = 'Network error. Please try again.';
        errorEl.style.display = 'block';
    }
}

/**
 * Admin logout.
 */
function adminLogout() {
    authToken = null;
    localStorage.removeItem('adminToken');
    document.getElementById('admin-username').value = '';
    document.getElementById('admin-password').value = '';
    showPage('access-page');
}

/**
 * Make an authenticated API request.
 */
async function apiRequest(url, options = {}) {
    if (!options.headers) options.headers = {};
    options.headers['Authorization'] = `Bearer ${authToken}`;
    
    const response = await fetch(url, options);
    
    if (response.status === 401) {
        adminLogout();
        alert('Session expired. Please login again.');
        throw new Error('Unauthorized');
    }
    
    return response;
}

// ============================================================
// ADMIN - USER REGISTRATION
// ============================================================

/**
 * Start the camera for user registration.
 */
async function startRegisterCamera() {
    const cameraContainer = document.getElementById('register-camera-container');
    const videoElement = document.getElementById('register-camera-preview');
    const btnCamera = document.getElementById('btn-register-camera');
    const btnCapture = document.getElementById('btn-register-capture');
    const resultEl = document.getElementById('register-result');

    resultEl.style.display = 'none';

    try {
        registerStream = await startCamera(videoElement);
        cameraContainer.style.display = 'block';
        btnCamera.style.display = 'none';
        btnCapture.style.display = 'flex';
    } catch (err) {
        // Error shown by startCamera
    }
}

/**
 * Capture a face and register the user.
 */
async function captureAndRegister() {
    const name = document.getElementById('register-name').value.trim();
    const videoElement = document.getElementById('register-camera-preview');
    const canvasElement = document.getElementById('register-camera-canvas');
    const resultEl = document.getElementById('register-result');
    const btnCapture = document.getElementById('btn-register-capture');

    if (!name) {
        resultEl.textContent = 'Please enter the person\'s name first.';
        resultEl.className = 'result-inline error';
        resultEl.style.display = 'block';
        return;
    }

    btnCapture.disabled = true;
    btnCapture.innerHTML = '<span class="spinner"></span> Registering...';

    const imageData = captureFrame(videoElement, canvasElement);

    try {
        const response = await apiRequest(`${API_BASE}/api/register-face`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, image: imageData })
        });

        const result = await response.json();

        if (response.ok) {
            resultEl.textContent = `✓ ${name} registered successfully!`;
            resultEl.className = 'result-inline success';
            document.getElementById('register-name').value = '';
            
            // Stop camera
            stopCamera(registerStream);
            registerStream = null;
            document.getElementById('register-camera-container').style.display = 'none';
            document.getElementById('btn-register-camera').style.display = 'flex';
            document.getElementById('btn-register-capture').style.display = 'none';
            
            loadUsers(); // Refresh user list
        } else {
            resultEl.textContent = result.detail || 'Registration failed.';
            resultEl.className = 'result-inline error';
        }
    } catch (err) {
        if (err.message !== 'Unauthorized') {
            resultEl.textContent = 'Network error. Please try again.';
            resultEl.className = 'result-inline error';
        }
    } finally {
        resultEl.style.display = 'block';
        btnCapture.disabled = false;
        btnCapture.innerHTML = '<span class="btn-icon">✓</span> Capture & Register';
    }
}

// ============================================================
// ADMIN - USER MANAGEMENT
// ============================================================

/**
 * Load and display registered users.
 */
async function loadUsers() {
    const container = document.getElementById('users-list');
    
    try {
        const response = await apiRequest(`${API_BASE}/api/users`);
        const users = await response.json();

        if (users.length === 0) {
            container.innerHTML = '<p class="empty-state">No registered users yet.</p>';
            return;
        }

        container.innerHTML = users.map(user => `
            <div class="list-item">
                <div class="list-item-info">
                    <div class="list-item-name">${escapeHtml(user.name)}</div>
                    <div class="list-item-detail">
                        ID: ${user.id} • 
                        ${user.is_active ? '🟢 Active' : '🔴 Inactive'} • 
                        Added: ${new Date(user.created_at).toLocaleDateString()}
                    </div>
                </div>
                <button class="list-item-action" onclick="deleteUser(${user.id}, '${escapeHtml(user.name)}')">
                    Remove
                </button>
            </div>
        `).join('');
    } catch (err) {
        if (err.message !== 'Unauthorized') {
            container.innerHTML = '<p class="empty-state">Failed to load users.</p>';
        }
    }
}

/**
 * Delete a registered user.
 */
async function deleteUser(userId, userName) {
    if (!confirm(`Remove ${userName} from authorized users?`)) return;

    try {
        const response = await apiRequest(`${API_BASE}/api/users/${userId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            loadUsers(); // Refresh list
        } else {
            alert('Failed to remove user.');
        }
    } catch (err) {
        if (err.message !== 'Unauthorized') {
            alert('Network error. Please try again.');
        }
    }
}

// ============================================================
// ADMIN - ACCESS LOGS
// ============================================================

/**
 * Load and display access logs.
 */
async function loadAccessLogs() {
    const container = document.getElementById('logs-list');

    try {
        const response = await apiRequest(`${API_BASE}/api/access-logs?limit=50`);
        const logs = await response.json();

        if (logs.length === 0) {
            container.innerHTML = '<p class="empty-state">No access logs yet.</p>';
            return;
        }

        container.innerHTML = logs.map(log => {
            const cssClass = log.access_granted ? 'log-granted' : 'log-denied';
            const icon = log.access_granted ? '✅' : '❌';
            const time = new Date(log.timestamp).toLocaleString();
            
            return `
                <div class="list-item ${cssClass}">
                    <div class="list-item-info">
                        <div class="list-item-name">
                            ${icon} ${log.user_name || 'Unknown'}
                        </div>
                        <div class="list-item-detail">
                            ${time} • ${log.method}
                            ${log.confidence ? ` • Confidence: ${(log.confidence * 100).toFixed(1)}%` : ''}
                            ${log.details ? ` • ${escapeHtml(log.details)}` : ''}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    } catch (err) {
        if (err.message !== 'Unauthorized') {
            container.innerHTML = '<p class="empty-state">Failed to load logs.</p>';
        }
    }
}

// ============================================================
// ADMIN - DOOR STATUS & CONTROL
// ============================================================

/**
 * Check and display current door status.
 */
async function checkDoorStatus() {
    const icon = document.getElementById('door-status-icon');
    const text = document.getElementById('door-status-text');

    try {
        const response = await fetch(`${API_BASE}/api/door-status`);
        const data = await response.json();

        if (response.ok) {
            if (data.status === 'locked') {
                icon.textContent = '🔒';
                text.textContent = 'Door is LOCKED';
                text.style.color = 'var(--danger)';
            } else {
                icon.textContent = '🔓';
                text.textContent = 'Door is UNLOCKED';
                text.style.color = 'var(--success)';
            }
        } else {
            icon.textContent = '⚠️';
            text.textContent = data.detail || 'Cannot reach door controller';
            text.style.color = 'var(--warning)';
        }
    } catch (err) {
        icon.textContent = '⚠️';
        text.textContent = 'Connection error';
        text.style.color = 'var(--warning)';
    }
}

/**
 * Send remote door control command.
 */
async function remoteDoorControl(action) {
    try {
        const response = await apiRequest(`${API_BASE}/api/door-status`);
        // For remote control, we call the ESP32 through the backend
        // The admin uses the verify-face endpoint concept but we need a direct control
        // For now, we use the door-status endpoint to check, then would need 
        // a dedicated admin endpoint. Let's use direct ESP32 proxy.
        
        // Actually, remote control should go through Blynk or through
        // a dedicated admin endpoint. For now, alert the user.
        alert(`Remote ${action} command: Use the Blynk app for remote door control, or add a dedicated admin endpoint.`);
        
    } catch (err) {
        alert('Failed to send command.');
    }
}

// ============================================================
// ADMIN - ENTRANCE QR CODE
// ============================================================

/**
 * Generate and display the QR code for door entrance.
 */
async function generateDoorQR() {
    const customUrlInput = document.getElementById('custom-qr-url');
    const qrImg = document.getElementById('qr-image');
    const qrText = document.getElementById('qr-target-text');

    let customUrl = customUrlInput ? customUrlInput.value.trim() : '';
    let apiUrl = `${API_BASE}/api/qr-info`;
    if (customUrl) {
        apiUrl += `?custom_url=${encodeURIComponent(customUrl)}`;
    }

    try {
        const response = await fetch(apiUrl);
        const data = await response.json();

        if (response.ok) {
            qrImg.src = `${API_BASE}${data.qr_image_url}&t=${Date.now()}`;
            qrText.innerHTML = `Encoded Link: <a href="${escapeHtml(data.target_url)}" target="_blank" style="color: var(--primary);">${escapeHtml(data.target_url)}</a>`;
            if (customUrlInput && !customUrlInput.value && data.target_url) {
                customUrlInput.placeholder = data.target_url;
            }
        }
    } catch (err) {
        console.error('Error fetching QR info:', err);
    }
}

/**
 * Open the generated QR code in a new tab for display or printing.
 */
function openQRInNewTab() {
    const qrImg = document.getElementById('qr-image');
    if (qrImg && qrImg.src) {
        window.open(qrImg.src, '_blank');
    }
}

// ============================================================
// UTILITY FUNCTIONS
// ============================================================

/**
 * Escape HTML to prevent XSS.
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ============================================================
// INITIALIZATION
// ============================================================

// Check URL for session token (from QR code)
document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    
    // If there's a session token, we came from a QR code
    if (urlParams.has('session')) {
        console.log('QR session detected');
    }
    
    // If there's an admin token stored, check if it's still valid
    if (authToken) {
        // Optionally auto-redirect to dashboard
        // showPage('admin-dashboard');
    }
});
