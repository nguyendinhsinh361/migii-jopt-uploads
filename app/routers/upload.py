from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import JSONResponse
from typing import Optional
import uuid
from app.services.file_service import FileService
from app.config import settings

router = APIRouter(prefix="/upload", tags=["upload"])


@router.post("/simple")
async def simple_upload(
    file: UploadFile = File(...),
    description: Optional[str] = Form(None)
):
    """
    Upload file đơn giản - phù hợp cho file nhỏ (< 50MB)
    """
    try:
        # Validate file size
        file.file.seek(0, 2)  # Di chuyển con trỏ đến cuối file
        file_size = file.file.tell()  # Lấy vị trí = kích thước
        file.file.seek(0)  # Reset về đầu file
        
        if file_size > settings.MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail=f"File too large. Maximum size: {settings.MAX_FILE_SIZE / (1024*1024)}MB"
            )
        
        # Validate extension
        if not FileService.validate_file_extension(file.filename):
            raise HTTPException(
                status_code=400,
                detail=f"File extension not allowed"
            )
        
        # Lưu file
        file_path = await FileService.save_complete_file(file)
        
        return JSONResponse(
            status_code=200,
            content={
                "message": "File uploaded successfully",
                "filename": file.filename,
                "size": file_size,
                "path": str(file_path),
                "description": description
            }
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/chunk/init")
async def init_chunked_upload(
    filename: str = Form(...),
    total_size: int = Form(...),
    total_chunks: int = Form(...)
):
    """
    Bước 1: Khởi tạo upload theo chunks
    Client gọi endpoint này trước khi upload
    """
    try:
        # Validate
        if total_size > settings.MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail=f"File too large. Maximum: {settings.MAX_FILE_SIZE / (1024*1024)}MB"
            )
        
        if not FileService.validate_file_extension(filename):
            raise HTTPException(
                status_code=400,
                detail="File extension not allowed"
            )
        
        # Tạo upload_id unique
        upload_id = str(uuid.uuid4())
        
        return JSONResponse(
            status_code=200,
            content={
                "upload_id": upload_id,
                "filename": filename,
                "total_chunks": total_chunks,
                "chunk_size": settings.CHUNK_SIZE,
                "message": "Upload session initialized"
            }
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/chunk/upload")
async def upload_chunk(
    upload_id: str = Form(...),
    chunk_number: int = Form(...),
    total_chunks: int = Form(...),
    chunk: UploadFile = File(...)
):
    """
    Bước 2: Upload từng chunk
    Client gọi endpoint này nhiều lần để upload từng phần
    """
    try:
        # Đọc dữ liệu chunk
        chunk_data = await chunk.read()
        
        # Lưu chunk
        await FileService.save_chunk(upload_id, chunk_number, chunk_data)
        
        return JSONResponse(
            status_code=200,
            content={
                "message": f"Chunk {chunk_number + 1}/{total_chunks} uploaded",
                "upload_id": upload_id,
                "chunk_number": chunk_number,
                "chunk_size": len(chunk_data)
            }
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/chunk/complete")
async def complete_chunked_upload(
    upload_id: str = Form(...),
    filename: str = Form(...),
    total_chunks: int = Form(...)
):
    """
    Bước 3: Hoàn thành upload - ghép các chunks
    Client gọi endpoint này sau khi upload hết các chunks
    """
    try:
        # Ghép các chunks
        final_path = await FileService.merge_chunks(
            upload_id,
            total_chunks,
            filename
        )
        
        # Lấy kích thước file cuối cùng
        file_size = final_path.stat().st_size
        
        return JSONResponse(
            status_code=200,
            content={
                "message": "File uploaded successfully",
                "upload_id": upload_id,
                "filename": filename,
                "final_path": str(final_path),
                "size": file_size,
                "size_mb": round(file_size / (1024 * 1024), 2)
            }
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/status/{upload_id}")
async def get_upload_status(upload_id: str):
    """
    Kiểm tra trạng thái upload
    """
    try:
        chunk_dir = settings.TEMP_DIR / upload_id
        
        if not chunk_dir.exists():
            return JSONResponse(
                status_code=404,
                content={"message": "Upload session not found"}
            )
        
        # Đếm số chunks đã upload
        uploaded_chunks = len(list(chunk_dir.glob("chunk_*")))
        
        return JSONResponse(
            status_code=200,
            content={
                "upload_id": upload_id,
                "uploaded_chunks": uploaded_chunks,
                "status": "in_progress"
            }
        )
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))