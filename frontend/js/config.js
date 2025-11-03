/**
 * Configuration Management
 * Tự động detect và cấu hình API URL
 */

class Config {
    constructor() {
        this.apiUrl = this.detectApiUrl();
        this.environment = this.detectEnvironment();
    }

    /**
     * Tự động detect API URL dựa trên môi trường
     */
    detectApiUrl() {
        const hostname = window.location.hostname;
        const protocol = window.location.protocol;
        const port = window.location.port;

        // Nếu đang chạy trên localhost
        if (hostname === 'localhost' || hostname === '127.0.0.1') {
            // Nếu frontend chạy trên port khác với backend
            // Giả sử backend luôn chạy trên port 8000
            return `${protocol}//${hostname}:8000`;
        }

        // Production - sử dụng cùng domain với frontend
        // API và frontend đều serve từ cùng server
        return `${protocol}//${hostname}${port ? ':' + port : ''}`;
    }

    /**
     * Detect môi trường hiện tại
     */
    detectEnvironment() {
        const hostname = window.location.hostname;
        
        if (hostname === 'localhost' || hostname === '127.0.0.1') {
            return 'development';
        } else if (hostname.includes('staging') || hostname.includes('dev')) {
            return 'staging';
        } else {
            return 'production';
        }
    }

    /**
     * Get API URL
     */
    getApiUrl() {
        return this.apiUrl;
    }

    /**
     * Get environment
     */
    getEnvironment() {
        return this.environment;
    }

    /**
     * Check if development
     */
    isDevelopment() {
        return this.environment === 'development';
    }

    /**
     * Check if production
     */
    isProduction() {
        return this.environment === 'production';
    }

    /**
     * Get full endpoint URL
     */
    getEndpoint(path) {
        // Remove leading slash if exists
        path = path.replace(/^\/+/, '');
        return `${this.apiUrl}/${path}`;
    }

    /**
     * Log configuration (for debugging)
     */
    log() {
        console.log('🔧 Configuration:', {
            apiUrl: this.apiUrl,
            environment: this.environment,
            hostname: window.location.hostname,
            protocol: window.location.protocol
        });
    }
}

// Export singleton instance
const config = new Config();

// Log config in development
if (config.isDevelopment()) {
    config.log();
}

window.AppConfig = config;