from pydantic_settings import BaseSettings
from pathlib import Path
from typing import List


class Settings(BaseSettings):
    # Cấu hình upload
    UPLOAD_DIR: Path = Path("uploads/complete")
    TEMP_DIR: Path = Path("uploads/temp")
    MAX_FILE_SIZE: int = 500 * 1024 * 1024  # 500MB
    CHUNK_SIZE: int = 1024 * 1024  # 1MB
    ALLOWED_EXTENSIONS: set = {".pdf", ".jpg", ".jpeg", ".png", ".mp4", ".zip", ".doc", ".docx"}
    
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