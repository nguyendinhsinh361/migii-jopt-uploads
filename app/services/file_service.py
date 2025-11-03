import os
import hashlib
import aiofiles
from pathlib import Path
from typing import Optional
from fastapi import UploadFile, HTTPException
from app.config import settings


class FileService:
    @staticmethod
    def validate_file_extension(filename: str) -> bool:
        """Kiểm tra extension của file"""
        ext = Path(filename).suffix.lower()
        return ext in settings.ALLOWED_EXTENSIONS
    
    @staticmethod
    def generate_file_hash(file_id: str) -> str:
        """Tạo hash cho file để tránh trùng lặp"""
        return hashlib.md5(file_id.encode()).hexdigest()
    
    @staticmethod
    async def save_chunk(
        file_id: str,
        chunk_number: int,
        chunk_data: bytes
    ) -> Path:
        """Lưu chunk vào thư mục tạm"""
        chunk_dir = settings.TEMP_DIR / file_id
        chunk_dir.mkdir(parents=True, exist_ok=True)
        
        chunk_path = chunk_dir / f"chunk_{chunk_number}"
        
        async with aiofiles.open(chunk_path, 'wb') as f:
            await f.write(chunk_data)
        
        return chunk_path
    
    @staticmethod
    async def merge_chunks(
        file_id: str,
        total_chunks: int,
        original_filename: str
    ) -> Path:
        """Ghép các chunks thành file hoàn chỉnh"""
        chunk_dir = settings.TEMP_DIR / file_id
        
        # Tạo tên file an toàn
        safe_filename = FileService._sanitize_filename(original_filename)
        final_path = settings.UPLOAD_DIR / f"{file_id}_{safe_filename}"
        
        async with aiofiles.open(final_path, 'wb') as final_file:
            for i in range(total_chunks):
                chunk_path = chunk_dir / f"chunk_{i}"
                
                if not chunk_path.exists():
                    raise HTTPException(
                        status_code=400,
                        detail=f"Missing chunk {i}"
                    )
                
                async with aiofiles.open(chunk_path, 'rb') as chunk_file:
                    chunk_data = await chunk_file.read()
                    await final_file.write(chunk_data)
        
        # Xóa thư mục chunks tạm
        await FileService._cleanup_chunks(chunk_dir)
        
        return final_path
    
    @staticmethod
    async def save_complete_file(
        file: UploadFile,
        custom_filename: Optional[str] = None
    ) -> Path:
        """Lưu file trực tiếp (cho file nhỏ)"""
        filename = custom_filename or file.filename
        
        if not FileService.validate_file_extension(filename):
            raise HTTPException(
                status_code=400,
                detail=f"File extension not allowed. Allowed: {settings.ALLOWED_EXTENSIONS}"
            )
        
        file_path = settings.UPLOAD_DIR / FileService._sanitize_filename(filename)
        
        async with aiofiles.open(file_path, 'wb') as f:
            while chunk := await file.read(settings.CHUNK_SIZE):
                await f.write(chunk)
        
        return file_path
    
    @staticmethod
    def _sanitize_filename(filename: str) -> str:
        """Làm sạch tên file để tránh lỗi bảo mật"""
        # Lấy tên và extension
        name = Path(filename).stem
        ext = Path(filename).suffix
        
        # Loại bỏ ký tự đặc biệt
        safe_name = "".join(c for c in name if c.isalnum() or c in (' ', '-', '_'))
        safe_name = safe_name.strip()
        
        return f"{safe_name}{ext}"
    
    @staticmethod
    async def _cleanup_chunks(chunk_dir: Path):
        """Xóa các chunks tạm"""
        import shutil
        if chunk_dir.exists():
            shutil.rmtree(chunk_dir)