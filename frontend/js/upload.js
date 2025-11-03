/**
 * File Upload Handler
 * Xử lý logic upload file với chunking support
 */

class FileUploader {
    constructor() {
        // Sử dụng config thay vì hardcode URL
        this.apiUrl = window.AppConfig.getApiUrl();
        this.chunkSize = 1024 * 1024; // 1MB
        this.uploadQueue = [];
        this.isUploading = false;
        this.currentUpload = null;
        this.stats = {
            totalUploads: 0,
            successUploads: 0,
            totalSize: 0,
            speeds: []
        };

        console.log('📡 FileUploader initialized with API URL:', this.apiUrl);
    }

    /**
     * Upload file đơn giản (cho file nhỏ)
     */
    async simpleUpload(file, onProgress) {
        const formData = new FormData();
        formData.append('file', file);

        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();

            xhr.upload.addEventListener('progress', (e) => {
                if (e.lengthComputable) {
                    const percent = Math.round((e.loaded / e.total) * 100);
                    const speed = this.calculateSpeed(e.loaded, e.timeStamp);
                    onProgress({
                        percent,
                        loaded: e.loaded,
                        total: e.total,
                        speed
                    });
                }
            });

            xhr.addEventListener('load', () => {
                if (xhr.status === 200) {
                    try {
                        const response = JSON.parse(xhr.responseText);
                        resolve(response);
                    } catch (e) {
                        reject(new Error('Invalid response format'));
                    }
                } else {
                    reject(new Error(`Upload failed: ${xhr.statusText}`));
                }
            });

            xhr.addEventListener('error', () => {
                reject(new Error('Network error occurred'));
            });

            // Sử dụng config để get endpoint
            xhr.open('POST', window.AppConfig.getEndpoint('upload/simple'));
            xhr.send(formData);
        });
    }

    /**
     * Upload file theo chunks (cho file lớn)
     */
    async chunkedUpload(file, onProgress) {
        const fileSize = file.size;
        const totalChunks = Math.ceil(fileSize / this.chunkSize);
        const startTime = Date.now();

        try {
            // Step 1: Initialize upload
            const initResponse = await fetch(window.AppConfig.getEndpoint('upload/chunk/init'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: new URLSearchParams({
                    filename: file.name,
                    total_size: fileSize,
                    total_chunks: totalChunks
                })
            });

            if (!initResponse.ok) {
                throw new Error('Failed to initialize upload');
            }

            const initData = await initResponse.json();
            const uploadId = initData.upload_id;

            // Step 2: Upload chunks
            for (let i = 0; i < totalChunks; i++) {
                const start = i * this.chunkSize;
                const end = Math.min(start + this.chunkSize, fileSize);
                const chunk = file.slice(start, end);

                const formData = new FormData();
                formData.append('upload_id', uploadId);
                formData.append('chunk_number', i);
                formData.append('total_chunks', totalChunks);
                formData.append('chunk', chunk);

                const uploadResponse = await fetch(window.AppConfig.getEndpoint('upload/chunk/upload'), {
                    method: 'POST',
                    body: formData
                });

                if (!uploadResponse.ok) {
                    throw new Error(`Failed to upload chunk ${i + 1}`);
                }

                // Calculate progress
                const percent = Math.round(((i + 1) / totalChunks) * 100);
                const loaded = end;
                const elapsed = (Date.now() - startTime) / 1000; // seconds
                const speed = loaded / elapsed; // bytes per second
                const remaining = fileSize - loaded;
                const eta = remaining / speed; // seconds

                onProgress({
                    percent,
                    loaded,
                    total: fileSize,
                    speed,
                    eta,
                    chunk: i + 1,
                    totalChunks
                });
            }

            // Step 3: Complete upload
            const completeResponse = await fetch(window.AppConfig.getEndpoint('upload/chunk/complete'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: new URLSearchParams({
                    upload_id: uploadId,
                    filename: file.name,
                    total_chunks: totalChunks
                })
            });

            if (!completeResponse.ok) {
                throw new Error('Failed to complete upload');
            }

            const completeData = await completeResponse.json();
            return completeData;

        } catch (error) {
            throw error;
        }
    }

    // ... (các methods còn lại giữ nguyên)
    
    async upload(file, onProgress) {
        const fileSizeMB = file.size / (1024 * 1024);
        
        if (fileSizeMB < 50) {
            return await this.simpleUpload(file, onProgress);
        } else {
            return await this.chunkedUpload(file, onProgress);
        }
    }

    async uploadMultiple(files, onFileProgress, onComplete) {
        const results = [];
        
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            
            try {
                const result = await this.upload(file, (progress) => {
                    onFileProgress(file, i, progress);
                });
                
                results.push({
                    file: file.name,
                    success: true,
                    result
                });
                
                this.updateStats(true, file.size, progress.speed);
                
            } catch (error) {
                results.push({
                    file: file.name,
                    success: false,
                    error: error.message
                });
                
                this.updateStats(false, 0, 0);
            }
        }
        
        onComplete(results);
    }

    calculateSpeed(loaded, timestamp) {
        if (!this.lastLoaded) {
            this.lastLoaded = 0;
            this.lastTimestamp = timestamp;
        }

        const timeDiff = (timestamp - this.lastTimestamp) / 1000;
        const loadedDiff = loaded - this.lastLoaded;

        this.lastLoaded = loaded;
        this.lastTimestamp = timestamp;

        if (timeDiff === 0) return 0;
        return loadedDiff / timeDiff;
    }

    formatBytes(bytes, decimals = 2) {
        if (bytes === 0) return '0 Bytes';

        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];

        const i = Math.floor(Math.log(bytes) / Math.log(k));

        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
    }

    formatSpeed(bytesPerSecond) {
        return this.formatBytes(bytesPerSecond) + '/s';
    }

    formatTime(seconds) {
        if (seconds < 60) {
            return Math.round(seconds) + 's';
        } else if (seconds < 3600) {
            const minutes = Math.floor(seconds / 60);
            const secs = Math.round(seconds % 60);
            return `${minutes}m ${secs}s`;
        } else {
            const hours = Math.floor(seconds / 3600);
            const minutes = Math.floor((seconds % 3600) / 60);
            return `${hours}h ${minutes}m`;
        }
    }

    updateStats(success, fileSize, speed) {
        this.stats.totalUploads++;
        if (success) {
            this.stats.successUploads++;
            this.stats.totalSize += fileSize;
        }
        if (speed > 0) {
            this.stats.speeds.push(speed);
        }
    }

    getAverageSpeed() {
        if (this.stats.speeds.length === 0) return 0;
        const sum = this.stats.speeds.reduce((a, b) => a + b, 0);
        return sum / this.stats.speeds.length;
    }

    getStats() {
        return {
            totalUploads: this.stats.totalUploads,
            successUploads: this.stats.successUploads,
            failedUploads: this.stats.totalUploads - this.stats.successUploads,
            totalSize: this.stats.totalSize,
            avgSpeed: this.getAverageSpeed()
        };
    }

    validateFile(file, maxSize = 500 * 1024 * 1024) {
        const allowedExtensions = ['.pdf', '.jpg', '.jpeg', '.png', '.mp4', '.zip', '.doc', '.docx'];
        const fileName = file.name.toLowerCase();
        const fileExtension = fileName.substring(fileName.lastIndexOf('.'));

        if (!allowedExtensions.includes(fileExtension)) {
            return {
                valid: false,
                error: `File type not allowed. Allowed types: ${allowedExtensions.join(', ')}`
            };
        }

        if (file.size > maxSize) {
            return {
                valid: false,
                error: `File too large. Maximum size: ${this.formatBytes(maxSize)}`
            };
        }

        return { valid: true };
    }
}

window.FileUploader = FileUploader;