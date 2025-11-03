/**
 * Main Application Logic
 * Xử lý UI và tương tác người dùng
 */

// Initialize
const uploader = new FileUploader('http://localhost:8000');
let selectedFiles = [];
let uploadHistory = JSON.parse(localStorage.getItem('uploadHistory') || '[]');
let currentMode = 'single';

// DOM Elements
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const selectFileBtn = document.getElementById('selectFileBtn');
const uploadBtn = document.getElementById('uploadBtn');
const selectedFilesContainer = document.getElementById('selectedFiles');
const progressSection = document.getElementById('progressSection');
const progressFill = document.getElementById('progressFill');
const progressPercent = document.getElementById('progressPercent');
const uploadSpeed = document.getElementById('uploadSpeed');
const uploadETA = document.getElementById('uploadETA');
const statusMessages = document.getElementById('statusMessages');
const historyList = document.getElementById('historyList');

// Mode buttons
const modeBtns = document.querySelectorAll('.mode-btn');

// Stats elements
const totalUploadsEl = document.getElementById('totalUploads');
const successUploadsEl = document.getElementById('successUploads');
const totalSizeEl = document.getElementById('totalSize');
const avgSpeedEl = document.getElementById('avgSpeed');

// ===== EVENT LISTENERS =====

// Mode selector
modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        modeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentMode = btn.dataset.mode;
        fileInput.multiple = currentMode === 'multiple';
        selectedFiles = [];
        updateSelectedFilesUI();
        uploadBtn.disabled = true;
    });
});

// Click to select file
uploadArea.addEventListener('click', () => {
    fileInput.click();
});

selectFileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput.click();
});

// File input change
fileInput.addEventListener('change', (e) => {
    handleFileSelection(Array.from(e.target.files));
});

// Drag and drop
uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    const files = Array.from(e.dataTransfer.files);
    handleFileSelection(files);
});

// Upload button
uploadBtn.addEventListener('click', () => {
    startUpload();
});

// Clear history button
document.getElementById('clearHistoryBtn').addEventListener('click', () => {
    if (confirm('Are you sure you want to clear upload history?')) {
        uploadHistory = [];
        localStorage.setItem('uploadHistory', JSON.stringify(uploadHistory));
        renderHistory();
        updateStats();
        showStatus('info', 'Upload history cleared');
    }
});

// History filters
document.getElementById('statusFilter').addEventListener('change', renderHistory);
document.getElementById('sortFilter').addEventListener('change', renderHistory);

// ===== FUNCTIONS =====

/**
 * Handle file selection
 */
function handleFileSelection(files) {
    if (currentMode === 'single') {
        selectedFiles = files.slice(0, 1);
    } else {
        selectedFiles = [...selectedFiles, ...files];
    }

    // Validate files
    selectedFiles = selectedFiles.filter(file => {
        const validation = uploader.validateFile(file);
        if (!validation.valid) {
            showStatus('error', `${file.name}: ${validation.error}`);
            return false;
        }
        return true;
    });

    updateSelectedFilesUI();
    uploadBtn.disabled = selectedFiles.length === 0;
}

/**
 * Update selected files UI
 */
function updateSelectedFilesUI() {
    if (selectedFiles.length === 0) {
        selectedFilesContainer.innerHTML = '';
        return;
    }

    selectedFilesContainer.innerHTML = selectedFiles.map((file, index) => `
        <div class="file-item fade-in">
            <div class="file-icon">
                <i class="fas ${getFileIcon(file.name)}"></i>
            </div>
            <div class="file-info">
                <div class="file-name">${file.name}</div>
                <div class="file-size">${uploader.formatBytes(file.size)}</div>
            </div>
            <div class="file-actions">
                <button class="btn-remove" onclick="removeFile(${index})">
                    <i class="fas fa-times"></i> Remove
                </button>
            </div>
        </div>
    `).join('');
}

/**
 * Remove file from selection
 */
function removeFile(index) {
    selectedFiles.splice(index, 1);
    updateSelectedFilesUI();
    uploadBtn.disabled = selectedFiles.length === 0;
}

/**
 * Get file icon based on extension
 */
function getFileIcon(filename) {
    const ext = filename.toLowerCase().split('.').pop();
    const icons = {
        'pdf': 'fa-file-pdf',
        'doc': 'fa-file-word',
        'docx': 'fa-file-word',
        'jpg': 'fa-file-image',
        'jpeg': 'fa-file-image',
        'png': 'fa-file-image',
        'mp4': 'fa-file-video',
        'zip': 'fa-file-archive'
    };
    return icons[ext] || 'fa-file';
}

/**
 * Start upload process
 */
async function startUpload() {
    if (selectedFiles.length === 0) return;

    uploadBtn.disabled = true;
    progressSection.style.display = 'block';
    statusMessages.innerHTML = '';

    if (selectedFiles.length === 1) {
        // Single file upload
        await uploadSingleFile(selectedFiles[0]);
    } else {
        // Multiple files upload
        await uploadMultipleFiles(selectedFiles);
    }

    // Reset
    selectedFiles = [];
    updateSelectedFilesUI();
    fileInput.value = '';
    uploadBtn.disabled = true;
}

/**
 * Upload single file
 */
async function uploadSingleFile(file) {
    const uploadStart = Date.now();

    try {
        const result = await uploader.upload(file, (progress) => {
            updateProgress(progress);
        });

        const uploadTime = (Date.now() - uploadStart) / 1000;
        
        // Add to history
        addToHistory({
            filename: file.name,
            size: file.size,
            status: 'success',
            timestamp: Date.now(),
            uploadTime: uploadTime,
            speed: file.size / uploadTime
        });

        showStatus('success', `✅ ${file.name} uploaded successfully!`);
        updateStats();

    } catch (error) {
        addToHistory({
            filename: file.name,
            size: file.size,
            status: 'failed',
            timestamp: Date.now(),
            error: error.message
        });

        showStatus('error', `❌ Failed to upload ${file.name}: ${error.message}`);
        updateStats();
    } finally {
        setTimeout(() => {
            progressSection.style.display = 'none';
            resetProgress();
        }, 2000);
    }
}

/**
 * Upload multiple files
 */
async function uploadMultipleFiles(files) {
    let completed = 0;
    const total = files.length;

    for (const file of files) {
        const uploadStart = Date.now();

        try {
            await uploader.upload(file, (progress) => {
                const overallProgress = {
                    percent: Math.round(((completed + (progress.percent / 100)) / total) * 100),
                    speed: progress.speed,
                    eta: progress.eta
                };
                updateProgress(overallProgress);
            });

            const uploadTime = (Date.now() - uploadStart) / 1000;

            addToHistory({
                filename: file.name,
                size: file.size,
                status: 'success',
                timestamp: Date.now(),
                uploadTime: uploadTime,
                speed: file.size / uploadTime
            });

            showStatus('success', `✅ ${file.name} uploaded (${completed + 1}/${total})`);

        } catch (error) {
            addToHistory({
                filename: file.name,
                size: file.size,
                status: 'failed',
                timestamp: Date.now(),
                error: error.message
            });

            showStatus('error', `❌ Failed: ${file.name}`);
        }

        completed++;
    }

    updateStats();
    
    setTimeout(() => {
        progressSection.style.display = 'none';
        resetProgress();
    }, 2000);
}

/**
 * Update progress UI
 */
function updateProgress(progress) {
    const percent = progress.percent || 0;
    progressFill.style.width = percent + '%';
    progressPercent.textContent = percent + '%';

    if (progress.speed) {
        uploadSpeed.textContent = uploader.formatSpeed(progress.speed);
    }

    if (progress.eta) {
        uploadETA.textContent = 'ETA: ' + uploader.formatTime(progress.eta);
    }
}

/**
 * Reset progress
 */
function resetProgress() {
    progressFill.style.width = '0%';
    progressPercent.textContent = '0%';
    uploadSpeed.textContent = '0 MB/s';
    uploadETA.textContent = 'Calculating...';
}

/**
 * Show status message
 */
function showStatus(type, message) {
    const statusEl = document.createElement('div');
    statusEl.className = `status-message ${type}`;
    statusEl.innerHTML = `
        <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
        <span>${message}</span>
    `;
    statusMessages.appendChild(statusEl);

    // Auto remove after 5 seconds
    setTimeout(() => {
        statusEl.style.opacity = '0';
        setTimeout(() => statusEl.remove(), 300);
    }, 5000);
}

/**
 * Add to upload history
 */
function addToHistory(item) {
    uploadHistory.unshift(item);
    // Keep only last 100 items
    if (uploadHistory.length > 100) {
        uploadHistory = uploadHistory.slice(0, 100);
    }
    localStorage.setItem('uploadHistory', JSON.stringify(uploadHistory));
    renderHistory();
}

/**
 * Render history list
 */
function renderHistory() {
    const statusFilter = document.getElementById('statusFilter').value;
    const sortFilter = document.getElementById('sortFilter').value;

    let filteredHistory = [...uploadHistory];

    // Filter by status
    if (statusFilter !== 'all') {
        filteredHistory = filteredHistory.filter(item => item.status === statusFilter);
    }

    // Sort
    switch (sortFilter) {
        case 'newest':
            filteredHistory.sort((a, b) => b.timestamp - a.timestamp);
            break;
        case 'oldest':
            filteredHistory.sort((a, b) => a.timestamp - b.timestamp);
            break;
        case 'largest':
            filteredHistory.sort((a, b) => b.size - a.size);
            break;
        case 'smallest':
            filteredHistory.sort((a, b) => a.size - b.size);
            break;
    }

    if (filteredHistory.length === 0) {
        historyList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-folder-open"></i>
                <p>No upload history found</p>
            </div>
        `;
        return;
    }

    historyList.innerHTML = filteredHistory.map(item => `
        <div class="history-item fade-in">
            <div class="history-icon ${item.status}">
                <i class="fas ${item.status === 'success' ? 'fa-check' : item.status === 'failed' ? 'fa-times' : 'fa-spinner'}"></i>
            </div>
            <div class="history-info">
                <div class="history-name">${item.filename}</div>
                <div class="history-meta">
                    <span><i class="fas fa-database"></i> ${uploader.formatBytes(item.size)}</span>
                    <span><i class="fas fa-clock"></i> ${formatDate(item.timestamp)}</span>
                    ${item.uploadTime ? `<span><i class="fas fa-tachometer-alt"></i> ${uploader.formatSpeed(item.speed)}</span>` : ''}
                </div>
            </div>
            <div class="history-status ${item.status}">
                ${item.status}
            </div>
        </div>
    `).join('');
}

/**
 * Format date
 */
function formatDate(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;

    // Less than 1 minute
    if (diff < 60000) {
        return 'Just now';
    }
    // Less than 1 hour
    if (diff < 3600000) {
        const minutes = Math.floor(diff / 60000);
        return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    }
    // Less than 1 day
    if (diff < 86400000) {
        const hours = Math.floor(diff / 3600000);
        return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    }
    // More than 1 day
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
}

/**
 * Update statistics
 */
function updateStats() {
    const successCount = uploadHistory.filter(item => item.status === 'success').length;
    const totalSize = uploadHistory
        .filter(item => item.status === 'success')
        .reduce((sum, item) => sum + item.size, 0);
    
    const speeds = uploadHistory
        .filter(item => item.status === 'success' && item.speed)
        .map(item => item.speed);
    
    const avgSpeed = speeds.length > 0 
        ? speeds.reduce((sum, speed) => sum + speed, 0) / speeds.length 
        : 0;

    totalUploadsEl.textContent = uploadHistory.length;
    successUploadsEl.textContent = successCount;
    totalSizeEl.textContent = uploader.formatBytes(totalSize);
    avgSpeedEl.textContent = uploader.formatSpeed(avgSpeed);
}

// ===== INITIALIZE =====
document.addEventListener('DOMContentLoaded', () => {
    renderHistory();
    updateStats();
});

// Make removeFile available globally
window.removeFile = removeFile;