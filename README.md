# File Upload Service - FastAPI

Hệ thống upload file lớn (lên tới 500MB) với FastAPI, hỗ trợ chunked upload.

## 🚀 Cài đặt

### 1. Cài đặt Poetry (nếu chưa có)
```bash
curl -sSL https://install.python-poetry.org | python3 -
```

### 2. Clone project và cài đặt dependencies
```bash
# Di chuyển vào thư mục project
cd migii-jopt-uploads

# Cài đặt dependencies
poetry install

# Hoặc dùng pip (nếu không dùng Poetry)
pip install fastapi uvicorn python-multipart aiofiles pydantic pydantic-settings
```

## 📂 Cấu trúc thư mục
```
migii-jopt-uploads/
├── pyproject.toml
├── README.md
├── test_upload_client.py
├── static/
│   └── upload.html
├── app/
│   ├── __init__.py
│   ├── main.py
│   ├── config.py
│   ├── routers/
│   │   ├── __init__.py
│   │   └── upload.py
│   └── services/
│       ├── __init__.py
│       └── file_service.py
└── uploads/
    ├── temp/
    └── complete/
```

## 🏃 Chạy server

### Với Poetry:
```bash
poetry run python -m app.main
```

### Với Python trực tiếp:
```bash
python -m app.main
```

### Với Uvicorn:
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Server sẽ chạy tại: `http://localhost:8000`

## 📝 API Endpoints

### 1. Simple Upload (file nhỏ < 50MB)
```bash
POST /upload/simple
Content-Type: multipart/form-data

Fields:
- file: File to upload
- description: (Optional) File description
```

### 2. Chunked Upload (file lớn)

**Step 1: Initialize**
```bash
POST /upload/chunk/init
Content-Type: application/x-www-form-urlencoded

Fields:
- filename: Original filename
- total_size: Total file size in bytes
- total_chunks: Number of chunks
```

**Step 2: Upload chunks**
```bash
POST /upload/chunk/upload
Content-Type: multipart/form-data

Fields:
- upload_id: ID from init step
- chunk_number: Current chunk number (0-indexed)
- total_chunks: Total number of chunks
- chunk: Chunk data
```

**Step 3: Complete upload**
```bash
POST /upload/chunk/complete
Content-Type: application/x-www-form-urlencoded

Fields:
- upload_id: Upload session ID
- filename: Original filename
- total_chunks: Total chunks
```

### 3. Check upload status
```bash
GET /upload/status/{upload_id}
```

## 🧪 Test với Python Client
```bash
# Tạo file test
echo "Hello World" > small_test.txt

# Chạy test client
python test_upload_client.py
```

## 🌐 Test với Web Interface

1. Mở file `static/upload.html` trong trình duyệt
2. Hoặc serve qua HTTP server:
```bash
cd static
python -m http.server 8080
```

Sau đó truy cập: `http://localhost:8080/upload.html`

## ⚙️ Cấu hình

Chỉnh sửa trong `app/config.py`:
```python
MAX_FILE_SIZE = 500 * 1024 * 1024  # 500MB
CHUNK_SIZE = 1024 * 1024  # 1MB
ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png", ".mp4", ".zip"}
```

## 🔧 Troubleshooting

### Lỗi "Module not found"
```bash
poetry install
# hoặc
pip install -r requirements.txt
```

### Lỗi CORS
Kiểm tra trong `app/main.py`, đảm bảo CORS đã được cấu hình đúng.

### File quá lớn
Tăng timeout cho Nginx/Apache nếu deploy production:
```nginx
client_max_body_size 500M;
proxy_read_timeout 300s;
```

## 📊 Performance

- **Simple upload**: Tốt cho file < 50MB
- **Chunked upload**: Tối ưu cho file lớn, có thể resume
- **Chunk size**: 1MB (có thể tùy chỉnh)
- **Max file size**: 500MB (có thể tăng)

## 🔒 Security Tips

1. Validate file extensions
2. Scan virus cho file upload
3. Giới hạn rate limiting
4. Authentication/Authorization
5. Không lưu file với tên gốc

## 📄 License

MIT License