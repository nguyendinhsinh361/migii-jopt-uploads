from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from app.routers import upload
from app.config import settings
from pathlib import Path

app = FastAPI(
    title="File Upload Service",
    description="FastAPI service for handling large file uploads with chunking support",
    version="1.0.0"
)

# CORS middleware - tự động theo environment
cors_origins = settings.CORS_ORIGINS

# Nếu development, cho phép tất cả
if settings.ENVIRONMENT == "development":
    cors_origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files
frontend_path = Path(__file__).parent.parent / "frontend"
if frontend_path.exists():
    app.mount("/static", StaticFiles(directory=str(frontend_path)), name="static")

# Include routers
app.include_router(upload.router)


@app.get("/")
async def root():
    """Serve frontend homepage"""
    frontend_file = frontend_path / "index.html"
    if frontend_file.exists():
        return FileResponse(frontend_file)
    
    return {
        "message": "File Upload Service API",
        "version": "1.0.0",
        "environment": settings.ENVIRONMENT,
        "docs": "/docs"
    }


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "environment": settings.ENVIRONMENT
    }


@app.get("/api/config")
async def get_client_config():
    """
    Endpoint để frontend lấy config động (optional)
    """
    return {
        "environment": settings.ENVIRONMENT,
        "maxFileSize": settings.MAX_FILE_SIZE,
        "chunkSize": settings.CHUNK_SIZE,
        "allowedExtensions": list(settings.ALLOWED_EXTENSIONS)
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.ENVIRONMENT == "development"
    )