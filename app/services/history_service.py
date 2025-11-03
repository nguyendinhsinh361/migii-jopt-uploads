import json
import aiofiles
from pathlib import Path
from typing import List, Dict, Optional
from datetime import datetime
from app.config import settings


class UploadHistoryService:
    """
    Service quản lý lịch sử upload
    Lưu vào file JSON, mỗi upload mới sẽ được thêm vào đầu danh sách
    """
    
    def __init__(self):
        # File lưu lịch sử
        self.history_file = settings.LOGS_DIR / "upload_history.json"
        # Giới hạn số lượng records
        self.max_records = 1000
        
        # Tạo file nếu chưa tồn tại
        self._init_history_file()
    
    def _init_history_file(self):
        """Khởi tạo file history nếu chưa tồn tại"""
        if not self.history_file.exists():
            self._write_history([])
    
    def _write_history(self, history: List[Dict]):
        """Ghi lịch sử vào file (sync)"""
        with open(self.history_file, 'w', encoding='utf-8') as f:
            json.dump(history, f, indent=2, ensure_ascii=False)
    
    async def _write_history_async(self, history: List[Dict]):
        """Ghi lịch sử vào file (async)"""
        async with aiofiles.open(self.history_file, 'w', encoding='utf-8') as f:
            await f.write(json.dumps(history, indent=2, ensure_ascii=False))
    
    def _read_history(self) -> List[Dict]:
        """Đọc lịch sử từ file (sync)"""
        try:
            if not self.history_file.exists():
                return []
            
            with open(self.history_file, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception as e:
            print(f"Error reading history: {e}")
            return []
    
    async def _read_history_async(self) -> List[Dict]:
        """Đọc lịch sử từ file (async)"""
        try:
            if not self.history_file.exists():
                return []
            
            async with aiofiles.open(self.history_file, 'r', encoding='utf-8') as f:
                content = await f.read()
                return json.loads(content)
        except Exception as e:
            print(f"Error reading history: {e}")
            return []
    
    async def add_upload(
        self,
        filename: str,
        original_filename: str,
        file_size: int,
        file_path: str,
        status: str = "success",
        error: Optional[str] = None,
        description: Optional[str] = None,
        upload_time: Optional[float] = None,
        ip_address: Optional[str] = None
    ) -> Dict:
        """
        Thêm một record upload vào lịch sử (ở đầu danh sách)
        
        Args:
            filename: Tên file đã lưu (có thể đã được rename)
            original_filename: Tên file gốc từ client
            file_size: Kích thước file (bytes)
            file_path: Đường dẫn file đã lưu
            status: Trạng thái (success/failed)
            error: Thông báo lỗi nếu có
            description: Mô tả file
            upload_time: Thời gian upload (seconds)
            ip_address: IP của client
        
        Returns:
            Dict: Record vừa được thêm
        """
        # Tạo record mới
        record = {
            "id": datetime.now().strftime("%Y%m%d%H%M%S%f"),
            "filename": filename,
            "original_filename": original_filename,
            "file_size": file_size,
            "file_size_mb": round(file_size / (1024 * 1024), 2),
            "file_path": str(file_path),
            "status": status,
            "timestamp": datetime.now().isoformat(),
            "upload_time": round(upload_time, 2) if upload_time else None,
            "description": description,
            "error": error,
            "ip_address": ip_address
        }
        
        # Đọc lịch sử hiện tại
        history = await self._read_history_async()
        
        # Thêm record mới vào đầu
        history.insert(0, record)
        
        # Giới hạn số lượng records
        if len(history) > self.max_records:
            history = history[:self.max_records]
        
        # Ghi lại file
        await self._write_history_async(history)
        
        return record
    
    async def add_multiple_uploads(
        self,
        uploads: List[Dict]
    ) -> List[Dict]:
        """
        Thêm nhiều records upload cùng lúc
        
        Args:
            uploads: List các upload info
        
        Returns:
            List[Dict]: Danh sách records đã thêm
        """
        # Đọc lịch sử hiện tại
        history = await self._read_history_async()
        
        # Tạo records mới
        new_records = []
        for upload_info in uploads:
            record = {
                "id": datetime.now().strftime("%Y%m%d%H%M%S%f"),
                "filename": upload_info.get("filename"),
                "original_filename": upload_info.get("original_filename"),
                "file_size": upload_info.get("file_size"),
                "file_size_mb": round(upload_info.get("file_size", 0) / (1024 * 1024), 2),
                "file_path": upload_info.get("file_path"),
                "status": upload_info.get("status", "success"),
                "timestamp": datetime.now().isoformat(),
                "upload_time": upload_info.get("upload_time"),
                "description": upload_info.get("description"),
                "error": upload_info.get("error"),
                "ip_address": upload_info.get("ip_address")
            }
            new_records.append(record)
        
        # Thêm tất cả records mới vào đầu
        history = new_records + history
        
        # Giới hạn số lượng records
        if len(history) > self.max_records:
            history = history[:self.max_records]
        
        # Ghi lại file
        await self._write_history_async(history)
        
        return new_records
    
    async def get_history(
        self,
        limit: Optional[int] = None,
        status: Optional[str] = None,
        from_date: Optional[str] = None,
        to_date: Optional[str] = None
    ) -> List[Dict]:
        """
        Lấy lịch sử upload với filter
        
        Args:
            limit: Giới hạn số lượng records
            status: Filter theo status (success/failed)
            from_date: Filter từ ngày (ISO format)
            to_date: Filter đến ngày (ISO format)
        
        Returns:
            List[Dict]: Danh sách records
        """
        history = await self._read_history_async()
        
        # Filter theo status
        if status:
            history = [h for h in history if h.get("status") == status]
        
        # Filter theo date range
        if from_date:
            history = [h for h in history if h.get("timestamp", "") >= from_date]
        
        if to_date:
            history = [h for h in history if h.get("timestamp", "") <= to_date]
        
        # Limit
        if limit:
            history = history[:limit]
        
        return history
    
    async def get_stats(self) -> Dict:
        """
        Lấy thống kê upload
        
        Returns:
            Dict: Thống kê
        """
        history = await self._read_history_async()
        
        total_uploads = len(history)
        success_uploads = len([h for h in history if h.get("status") == "success"])
        failed_uploads = total_uploads - success_uploads
        
        total_size = sum(h.get("file_size", 0) for h in history if h.get("status") == "success")
        total_size_mb = round(total_size / (1024 * 1024), 2)
        
        # Tính average upload time
        upload_times = [h.get("upload_time") for h in history if h.get("upload_time")]
        avg_upload_time = round(sum(upload_times) / len(upload_times), 2) if upload_times else 0
        
        return {
            "total_uploads": total_uploads,
            "success_uploads": success_uploads,
            "failed_uploads": failed_uploads,
            "total_size": total_size,
            "total_size_mb": total_size_mb,
            "avg_upload_time": avg_upload_time
        }
    
    async def clear_history(self) -> bool:
        """
        Xóa toàn bộ lịch sử
        
        Returns:
            bool: True nếu thành công
        """
        try:
            await self._write_history_async([])
            return True
        except Exception as e:
            print(f"Error clearing history: {e}")
            return False
    
    async def delete_record(self, record_id: str) -> bool:
        """
        Xóa một record cụ thể
        
        Args:
            record_id: ID của record cần xóa
        
        Returns:
            bool: True nếu thành công
        """
        try:
            history = await self._read_history_async()
            history = [h for h in history if h.get("id") != record_id]
            await self._write_history_async(history)
            return True
        except Exception as e:
            print(f"Error deleting record: {e}")
            return False


# Singleton instance
history_service = UploadHistoryService()