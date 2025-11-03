/**
 * File Upload Handler
 * Upload đơn giản, backend tự xử lý chunking
 */

class FileUploader {
    constructor() {
        this.apiUrl = window.AppConfig.getApiUrl();
        this.stats = {
            totalUploads: 0,
            successUploads: 0,
            totalSize: 0,
            speeds: []
        };

        console.log('📡 FileUploader initialized with API URL:', this.apiUrl);
    }

    /**
     * Upload single file
     */
    async uploadSingle(file, onProgress) {
        const formData = new FormData();
        formData.append('file', file);

        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            const startTime = Date.now();

            xhr.upload.addEventListener('progress', (e) => {
                if (e.lengthComputable) {
                    const percent = Math.round((e.loaded / e.total) * 100);
                    const elapsed = (Date.now() - startTime) / 1000;
                    const speed = e.loaded / elapsed;
                    const remaining = e.total - e.loaded;
                    const eta = remaining / speed;

                    onProgress({
                        percent,
                        loaded: e.loaded,
                        total: e.total,
                        speed,
                        eta
                    });
                }
            });

            xhr.addEventListener('load', () => {
                if (xhr.status === 200) {
                    try {
                        const response = JSON.parse(xhr.responseText);
                        if (response.success) {
                            resolve(response);
                        } else {
                            reject(new Error(response.message || 'Upload failed'));
                        }
                    } catch (e) {
                        reject(new Error('Invalid response format'));
                    }
                } else {
                    try {
                        const error = JSON.parse(xhr.responseText);
                        reject(new Error(error.detail || `Upload failed: ${xhr.statusText}`));
                    } catch (e) {
                        reject(new Error(`Upload failed: ${xhr.statusText}`));
                    }
                }
            });

            xhr.addEventListener('error', () => {
                reject(new Error('Network error occurred'));
            });

            xhr.open('POST', window.AppConfig.getEndpoint('upload/single'));
            xhr.send(formData);
        });
    }

    /**
     * Upload multiple files
     */
    async uploadMultiple(files, onProgress) {
        const formData = new FormData();
        
        // Thêm tất cả files vào FormData
        files.forEach(file => {
            formData.append('files', file);
        });

        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            const startTime = Date.now();
            let totalSize = files.reduce((sum, file) => sum + file.size, 0);

            xhr.upload.addEventListener('progress', (e) => {
                if (e.lengthComputable) {
                    const percent = Math.round((e.loaded / e.total) * 100);
                    const elapsed = (Date.now() - startTime) / 1000;
                    const speed = e.loaded / elapsed;
                    const remaining = e.total - e.loaded;
                    const eta = remaining / speed;

                    onProgress({
                        percent,
                        loaded: e.loaded,
                        total: e.total,
                        speed,
                        eta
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
                    try {
                        const error = JSON.parse(xhr.responseText);
                        reject(new Error(error.detail || `Upload failed: ${xhr.statusText}`));
                    } catch (e) {
                        reject(new Error(`Upload failed: ${xhr.statusText}`));
                    }
                }
            });

            xhr.addEventListener('error', () => {
                reject(new Error('Network error occurred'));
            });

            xhr.open('POST', window.AppConfig.getEndpoint('upload/multiple'));
            xhr.send(formData);
        });
    }

    /**
     * Main upload method
     */
    async upload(files, onProgress) {
        if (!Array.isArray(files)) {
            files = [files];
        }

        if (files.length === 1) {
            return await this.uploadSingle(files[0], onProgress);
        } else {
            return await this.uploadMultiple(files, onProgress);
        }
    }

    /**
     * Format bytes to human readable
     */
    formatBytes(bytes, decimals = 2) {
        if (bytes === 0) return '0 Bytes';

        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];

        const i = Math.floor(Math.log(bytes) / Math.log(k));

        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
    }

    /**
     * Format speed
     */
    formatSpeed(bytesPerSecond) {
        return this.formatBytes(bytesPerSecond) + '/s';
    }

    /**
     * Format time
     */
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

    /**
     * Update statistics
     */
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

    /**
     * Get average speed
     */
    getAverageSpeed() {
        if (this.stats.speeds.length === 0) return 0;
        const sum = this.stats.speeds.reduce((a, b) => a + b, 0);
        return sum / this.stats.speeds.length;
    }

    /**
     * Get statistics
     */
    getStats() {
        return {
            totalUploads: this.stats.totalUploads,
            successUploads: this.stats.successUploads,
            failedUploads: this.stats.totalUploads - this.stats.successUploads,
            totalSize: this.stats.totalSize,
            avgSpeed: this.getAverageSpeed()
        };
    }

    /**
     * Validate file
     */
    validateFile(file, maxSize = 500 * 1024 * 1024) {
        const allowedExtensions = [
            ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
            ".odt", ".ods", ".odp", ".rtf", ".tex", ".txt", ".md",
            
            ".jpg", ".jpeg", ".png", ".gif", ".bmp", ".svg", ".webp",
            ".ico", ".tiff", ".tif", ".psd", ".ai", ".eps",
            
            ".mp4", ".avi", ".mov", ".wmv", ".flv", ".mkv", ".webm",
            ".m4v", ".mpg", ".mpeg", ".3gp", ".f4v",
            
            ".mp3", ".wav", ".flac", ".aac", ".ogg", ".wma", ".m4a",
            ".opus", ".ape", ".alac",
            
            ".zip", ".rar", ".7z", ".tar", ".gz", ".bz2", ".xz",
            ".iso", ".dmg",
            
            ".json", ".xml", ".yaml", ".yml", ".csv", ".sql",
            ".html", ".htm", ".css", ".js", ".ts", ".jsx", ".tsx",
            ".py", ".java", ".cpp", ".c", ".h", ".go", ".rs", ".rb",
            ".php", ".swift", ".kt", ".scala", ".r", ".m", ".sh",
            
            ".apk", ".ipa", ".deb", ".rpm",
            ".torrent",
            ".stl", ".obj", ".fbx",
            ".ttf", ".otf", ".woff", ".woff2"
        ];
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