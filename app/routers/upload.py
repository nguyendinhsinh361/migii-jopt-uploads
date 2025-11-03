from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Request
from fastapi.responses import JSONResponse
from typing import List, Optional
import time
from app.services.file_service import FileService
from app.services.history_service import history_service
from app.config import settings

router = APIRouter(prefix="/upload", tags=["upload"])


@router.post("/single")
async def upload_single_file(
    request: Request,
    file: UploadFile = File(...),
    description: Optional[str] = Form(None)
):
    """
    Upload một file duy nhất
    Tự động xử lý chunked upload nếu file lớn (>50MB)
    Lưu lịch sử vào file JSON
    """
    upload_start = time.time()
    
    try:
        # Validate file size
        file.file.seek(0, 2)
        file_size = file.file.tell()
        file.file.seek(0)
        
        if file_size > settings.MAX_FILE_SIZE:
            # Lưu lịch sử failed
            await history_service.add_upload(
                filename=file.filename,
                original_filename=file.filename,
                file_size=file_size,
                file_path="",
                status="failed",
                error=f"File too large. Maximum: {settings.MAX_FILE_SIZE / (1024*1024)}MB",
                description=description,
                ip_address=request.client.host if request.client else None
            )
            
            raise HTTPException(
                status_code=413,
                detail=f"File too large. Maximum size: {settings.MAX_FILE_SIZE / (1024*1024)}MB"
            )
        
        # Validate extension
        if not FileService.validate_file_extension(file.filename):
            # Lưu lịch sử failed
            await history_service.add_upload(
                filename=file.filename,
                original_filename=file.filename,
                file_size=file_size,
                file_path="",
                status="failed",
                error="File extension not allowed",
                description=description,
                ip_address=request.client.host if request.client else None
            )
            
            raise HTTPException(
                status_code=400,
                detail=f"File extension not allowed"
            )
        
        # Lưu file (tự động xử lý chunked nếu cần)
        file_path = await FileService.save_complete_file(file)
        
        # Tính thời gian upload
        upload_time = time.time() - upload_start
        
        # Lưu lịch sử success
        history_record = await history_service.add_upload(
            filename=file_path.name,
            original_filename=file.filename,
            file_size=file_size,
            file_path=str(file_path),
            status="success",
            description=description,
            upload_time=upload_time,
            ip_address=request.client.host if request.client else None
        )
        
        return JSONResponse(
            status_code=200,
            content={
                "success": True,
                "message": "File uploaded successfully",
                "filename": file.filename,
                "size": file_size,
                "size_mb": round(file_size / (1024 * 1024), 2),
                "path": str(file_path),
                "description": description,
                "upload_time": round(upload_time, 2),
                "history_id": history_record["id"]
            }
        )
    
    except HTTPException:
        raise
    except Exception as e:
        # Lưu lịch sử failed
        await history_service.add_upload(
            filename=file.filename,
            original_filename=file.filename,
            file_size=file_size if 'file_size' in locals() else 0,
            file_path="",
            status="failed",
            error=str(e),
            description=description,
            ip_address=request.client.host if request.client else None
        )
        
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/multiple")
async def upload_multiple_files(
    request: Request,
    files: List[UploadFile] = File(...)
):
    """
    Upload nhiều files cùng lúc
    Tự động xử lý chunked upload cho từng file nếu cần
    Lưu lịch sử vào file JSON
    """
    upload_start = time.time()
    
    try:
        if not files:
            raise HTTPException(
                status_code=400,
                detail="No files provided"
            )
        
        results = []
        history_records = []
        total_size = 0
        
        for file in files:
            file_upload_start = time.time()
            
            try:
                # Validate file size
                file.file.seek(0, 2)
                file_size = file.file.tell()
                file.file.seek(0)
                
                if file_size > settings.MAX_FILE_SIZE:
                    error_msg = f"File too large. Maximum: {settings.MAX_FILE_SIZE / (1024*1024)}MB"
                    
                    results.append({
                        "filename": file.filename,
                        "success": False,
                        "error": error_msg
                    })
                    
                    # Lưu lịch sử failed
                    history_records.append({
                        "filename": file.filename,
                        "original_filename": file.filename,
                        "file_size": file_size,
                        "file_path": "",
                        "status": "failed",
                        "error": error_msg,
                        "ip_address": request.client.host if request.client else None
                    })
                    
                    continue
                
                # Validate extension
                if not FileService.validate_file_extension(file.filename):
                    error_msg = "File extension not allowed"
                    
                    results.append({
                        "filename": file.filename,
                        "success": False,
                        "error": error_msg
                    })
                    
                    # Lưu lịch sử failed
                    history_records.append({
                        "filename": file.filename,
                        "original_filename": file.filename,
                        "file_size": file_size,
                        "file_path": "",
                        "status": "failed",
                        "error": error_msg,
                        "ip_address": request.client.host if request.client else None
                    })
                    
                    continue
                
                # Lưu file
                file_path = await FileService.save_complete_file(file)
                file_upload_time = time.time() - file_upload_start
                
                results.append({
                    "filename": file.filename,
                    "success": True,
                    "size": file_size,
                    "size_mb": round(file_size / (1024 * 1024), 2),
                    "path": str(file_path),
                    "upload_time": round(file_upload_time, 2)
                })
                
                # Lưu lịch sử success
                history_records.append({
                    "filename": file_path.name,
                    "original_filename": file.filename,
                    "file_size": file_size,
                    "file_path": str(file_path),
                    "status": "success",
                    "upload_time": file_upload_time,
                    "ip_address": request.client.host if request.client else None
                })
                
                total_size += file_size
                
            except Exception as e:
                error_msg = str(e)
                
                results.append({
                    "filename": file.filename,
                    "success": False,
                    "error": error_msg
                })
                
                # Lưu lịch sử failed
                history_records.append({
                    "filename": file.filename,
                    "original_filename": file.filename,
                    "file_size": file_size if 'file_size' in locals() else 0,
                    "file_path": "",
                    "status": "failed",
                    "error": error_msg,
                    "ip_address": request.client.host if request.client else None
                })
        
        # Lưu tất cả lịch sử cùng lúc
        saved_records = await history_service.add_multiple_uploads(history_records)
        
        # Tính toán thống kê
        total_upload_time = time.time() - upload_start
        success_count = sum(1 for r in results if r.get("success"))
        failed_count = len(results) - success_count
        
        return JSONResponse(
            status_code=200,
            content={
                "message": f"Uploaded {success_count}/{len(results)} files successfully",
                "total_files": len(results),
                "success_count": success_count,
                "failed_count": failed_count,
                "total_size": total_size,
                "total_size_mb": round(total_size / (1024 * 1024), 2),
                "total_upload_time": round(total_upload_time, 2),
                "results": results,
                "history_ids": [r["id"] for r in saved_records]
            }
        )
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/history")
async def get_upload_history(
    limit: Optional[int] = 100,
    status: Optional[str] = None,
    from_date: Optional[str] = None,
    to_date: Optional[str] = None
):
    """
    Lấy lịch sử upload
    
    Query Parameters:
    - limit: Số lượng records (default: 100, max: 1000)
    - status: Filter theo status (success/failed)
    - from_date: Filter từ ngày (ISO format: 2024-01-01T00:00:00)
    - to_date: Filter đến ngày (ISO format: 2024-12-31T23:59:59)
    """
    try:
        # Giới hạn limit
        if limit and limit > 1000:
            limit = 1000
        
        history = await history_service.get_history(
            limit=limit,
            status=status,
            from_date=from_date,
            to_date=to_date
        )
        
        return JSONResponse(
            status_code=200,
            content={
                "total": len(history),
                "history": history
            }
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/stats")
async def get_upload_stats():
    """
    Lấy thống kê upload
    """
    try:
        stats = await history_service.get_stats()
        
        return JSONResponse(
            status_code=200,
            content=stats
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/history")
async def clear_upload_history():
    """
    Xóa toàn bộ lịch sử upload
    """
    try:
        success = await history_service.clear_history()
        
        if success:
            return JSONResponse(
                status_code=200,
                content={
                    "message": "Upload history cleared successfully"
                }
            )
        else:
            raise HTTPException(status_code=500, detail="Failed to clear history")
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/history/{record_id}")
async def delete_history_record(record_id: str):
    """
    Xóa một record lịch sử cụ thể
    """
    try:
        success = await history_service.delete_record(record_id)
        
        if success:
            return JSONResponse(
                status_code=200,
                content={
                    "message": "History record deleted successfully"
                }
            )
        else:
            raise HTTPException(status_code=404, detail="Record not found")
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))