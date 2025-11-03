from pydantic_settings import BaseSettings
from pathlib import Path
from typing import List


class Settings(BaseSettings):
    # Cấu hình upload
    UPLOAD_DIR: Path = Path("uploads/complete")
    LOGS_DIR: Path = Path("logs")
    TEMP_DIR: Path = Path("uploads/temp")
    MAX_FILE_SIZE: int = 500 * 1024 * 1024  # 500MB
    CHUNK_SIZE: int = 1024 * 1024  # 1MB
    ALLOWED_EXTENSIONS: set = {
        # Documents
        ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
        ".odt", ".ods", ".odp", ".rtf", ".tex", ".txt", ".md",
        
        # Images
        ".jpg", ".jpeg", ".png", ".gif", ".bmp", ".svg", ".webp",
        ".ico", ".tiff", ".tif", ".psd", ".ai", ".eps",
        
        # Videos
        ".mp4", ".avi", ".mov", ".wmv", ".flv", ".mkv", ".webm",
        ".m4v", ".mpg", ".mpeg", ".3gp", ".f4v",
        
        # Audio
        ".mp3", ".wav", ".flac", ".aac", ".ogg", ".wma", ".m4a",
        ".opus", ".ape", ".alac",
        
        # Archives
        ".zip", ".rar", ".7z", ".tar", ".gz", ".bz2", ".xz",
        ".iso", ".dmg",
        
        # Code & Data
        ".json", ".xml", ".yaml", ".yml", ".csv", ".sql",
        ".html", ".htm", ".css", ".js", ".ts", ".jsx", ".tsx",
        ".py", ".java", ".cpp", ".c", ".h", ".go", ".rs", ".rb",
        ".php", ".swift", ".kt", ".scala", ".r", ".m", ".sh",
        
        # Others
        ".apk", ".ipa", ".deb", ".rpm",  # Mobile/Linux packages
        ".torrent",  # Torrent files
        ".stl", ".obj", ".fbx",  # 3D models
        ".ttf", ".otf", ".woff", ".woff2",  # Fonts
    }
    
    # Server config
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    
    # CORS - cho phép tất cả origins trong development, restrict trong production
    CORS_ORIGINS: List[str] = ["*"]  # Sẽ override bằng environment variable
    
    # Environment
    ENVIRONMENT: str = "development"  # development, staging, production
    
    class Config:
        env_file = ".env"


settings = Settings()

# Tạo thư mục nếu chưa tồn tại
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
settings.TEMP_DIR.mkdir(parents=True, exist_ok=True)