# 🔄 Hướng Dẫn Cập Nhật API Upload

## 📝 Tổng Quan Thay Đổi

### API Cũ (5 endpoints):
- ❌ POST `/upload/simple` - Upload file nhỏ
- ❌ POST `/upload/chunk/init` - Khởi tạo chunked upload
- ❌ POST `/upload/chunk/upload` - Upload chunk
- ❌ POST `/upload/chunk/complete` - Hoàn thành chunked upload
- ❌ GET `/upload/status/{upload_id}` - Kiểm tra trạng thái

### API Mới (2 endpoints):
- ✅ POST `/upload/single` - Upload 1 file (tự động xử lý chunking nếu cần)
- ✅ POST `/upload/multiple` - Upload nhiều files (tự động xử lý chunking cho từng file)

## 🚀 Cách Cập Nhật

### Bước 1: Thay thế file backend

Copy file `upload.py` vào thư mục `app/routers/`:
```bash
cp upload.py app/routers/upload.py
```

### Bước 2: Thay thế file frontend

Copy 2 files JavaScript vào thư mục `frontend/js/`:
```bash
cp upload.js frontend/js/upload.js
cp app.js frontend/js/app.js
```

### Bước 3: Khởi động lại server

```bash
curl -sSL https://install.python-poetry.org | python3 -
# Nếu đang chạy server, dừng lại (Ctrl+C)
# Sau đó khởi động lại
poetry run python -m app.main
```

## 📋 Chi Tiết API Mới

### 1. Upload Single File

**Endpoint:** `POST /upload/single`

**Content-Type:** `multipart/form-data`

**Parameters:**
- `file` (File, required): File cần upload
- `description` (String, optional): Mô tả file

**Response Success:**
```json
{
  "success": true,
  "message": "File uploaded successfully",
  "filename": "example.pdf",
  "size": 1024000,
  "size_mb": 0.98,
  "path": "/path/to/file",
  "description": "Optional description"
}
```

**Response Error:**
```json
{
  "detail": "Error message"
}
```

### 2. Upload Multiple Files

**Endpoint:** `POST /upload/multiple`

**Content-Type:** `multipart/form-data`

**Parameters:**
- `files` (File[], required): Array của các files cần upload

**Response Success:**
```json
{
  "message": "Uploaded 3/5 files successfully",
  "total_files": 5,
  "success_count": 3,
  "failed_count": 2,
  "total_size": 5242880,
  "total_size_mb": 5.00,
  "results": [
    {
      "filename": "file1.pdf",
      "success": true,
      "size": 1048576,
      "size_mb": 1.00,
      "path": "/path/to/file1"
    },
    {
      "filename": "file2.pdf",
      "success": false,
      "error": "File too large"
    }
  ]
}
```

## 🎯 Ưu Điểm Của API Mới

### 1. **Đơn Giản Hơn**
- Giảm từ 5 endpoints xuống còn 2
- Client không cần quản lý chunking logic
- Code frontend gọn gàng hơn

### 2. **Tự Động Xử Lý**
- Backend tự động detect file lớn
- Tự động chunking nếu cần
- Client chỉ cần upload như bình thường

### 3. **Dễ Bảo Trì**
- Logic tập trung ở backend
- Dễ dàng thay đổi CHUNK_SIZE
- Dễ dàng thêm features mới

### 4. **Tương Thích Tốt**
- Hoạt động với mọi HTTP client
- Không cần JavaScript đặc biệt
- Support progress tracking

## 🔧 Cấu Hình

Các cấu hình trong `app/config.py` vẫn giữ nguyên:

```python
MAX_FILE_SIZE = 500 * 1024 * 1024  # 500MB
CHUNK_SIZE = 1024 * 1024  # 1MB (chỉ dùng internal)
ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png", ".mp4", ".zip", ".doc", ".docx"}
```

## 📊 Flow Mới

### Single File Upload:
```
Client                           Server
  |                                 |
  |---> POST /upload/single ------->|
  |     (file data)                 |
  |                                 |
  |                          [Auto handle]
  |                          [chunking if needed]
  |                                 |
  |<---- 200 OK (result) -----------|
```

### Multiple Files Upload:
```
Client                           Server
  |                                 |
  |---> POST /upload/multiple ----->|
  |     (files array)               |
  |                                 |
  |                        [Process each file]
  |                        [Auto chunking]
  |                                 |
  |<---- 200 OK (results) ----------|
```

## 🧪 Testing

### Test Single Upload:
```bash
curl -X POST http://localhost:8000/upload/single \
  -F "file=@test.pdf" \
  -F "description=Test file"
```

### Test Multiple Upload:
```bash
curl -X POST http://localhost:8000/upload/multiple \
  -F "files=@test1.pdf" \
  -F "files=@test2.jpg" \
  -F "files=@test3.png"
```

## ⚠️ Breaking Changes

### Client Code Cần Thay Đổi:

**Cũ:**
```javascript
// Phải tự xử lý chunking
await initChunkedUpload();
for (let chunk of chunks) {
  await uploadChunk(chunk);
}
await completeUpload();
```

**Mới:**
```javascript
// Chỉ cần upload đơn giản
await uploader.upload(files, onProgress);
```

## 📚 API Documentation

Sau khi cập nhật, truy cập:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## 🐛 Troubleshooting

### 1. Import Error
```bash
# Chạy lại poetry install
poetry install
```

### 2. File Not Found
```bash
# Kiểm tra cấu trúc thư mục
ls -la app/routers/
ls -la frontend/js/
```

### 3. CORS Error
```bash
# Kiểm tra CORS trong app/main.py
# Đảm bảo CORS được cấu hình đúng
```

## 📞 Support

Nếu gặp vấn đề, kiểm tra:
1. Log server: `tail -f logs/app.log`
2. Browser console: F12 > Console
3. Network tab: F12 > Network

## ✅ Checklist Cập Nhật

- [ ] Backup code cũ
- [ ] Copy file `upload.py` vào `app/routers/`
- [ ] Copy file `upload.js` vào `frontend/js/`
- [ ] Copy file `app.js` vào `frontend/js/`
- [ ] Khởi động lại server
- [ ] Test single upload
- [ ] Test multiple upload
- [ ] Kiểm tra UI hoạt động bình thường
- [ ] Update API documentation nếu cần

## 🎉 Hoàn Thành!

API của bạn đã được cập nhật thành công! Giờ đây việc upload file đơn giản và dễ dàng hơn rất nhiều.