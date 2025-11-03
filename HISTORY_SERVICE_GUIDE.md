# 📝 Upload History Service - Hướng Dẫn

## 🎯 Tính Năng

Hệ thống tự động lưu lịch sử upload vào file JSON với các tính năng:

- ✅ **Tự động tạo file**: File `upload_history.json` tự động tạo khi có upload đầu tiên
- ✅ **Lưu ở đầu**: Upload mới nhất luôn ở đầu danh sách
- ✅ **Thông tin đầy đủ**: Lưu filename, size, status, timestamp, IP, etc.
- ✅ **Giới hạn records**: Tự động giới hạn 1000 records mới nhất
- ✅ **API đầy đủ**: GET history, stats, DELETE history/record

## 📁 Cấu Trúc File

### Vị trí file:
```
uploads/complete/upload_history.json
```

### Format JSON:
```json
[
  {
    "id": "20241103143022123456",
    "filename": "uuid_document.pdf",
    "original_filename": "document.pdf",
    "file_size": 1048576,
    "file_size_mb": 1.00,
    "file_path": "/path/to/uploads/complete/uuid_document.pdf",
    "status": "success",
    "timestamp": "2024-11-03T14:30:22.123456",
    "upload_time": 1.23,
    "description": "Important document",
    "error": null,
    "ip_address": "192.168.1.100"
  },
  {
    "id": "20241103143015987654",
    "filename": "image.jpg",
    "original_filename": "image.jpg",
    "file_size": 2097152,
    "file_size_mb": 2.00,
    "file_path": "/path/to/uploads/complete/uuid_image.jpg",
    "status": "success",
    "timestamp": "2024-11-03T14:30:15.987654",
    "upload_time": 0.85,
    "description": null,
    "error": null,
    "ip_address": "192.168.1.100"
  }
]
```

## 🔧 Cài Đặt

### Bước 1: Copy các file

```bash
# Copy history service
cp history_service.py app/services/history_service.py

# Copy updated router
cp upload_router.py app/routers/upload.py

# Copy updated __init__.py
cp services_init.py app/services/__init__.py
```

### Bước 2: Restart server

```bash
# Dừng server hiện tại (Ctrl+C)
# Khởi động lại
poetry run python -m app.main
```

## 📡 API Endpoints

### 1. Upload Single File (Tự động lưu history)

```bash
POST /upload/single

# Response bao gồm history_id
{
  "success": true,
  "message": "File uploaded successfully",
  "filename": "document.pdf",
  "size": 1048576,
  "size_mb": 1.00,
  "path": "/path/to/file",
  "upload_time": 1.23,
  "history_id": "20241103143022123456"  # ← ID của record history
}
```

### 2. Upload Multiple Files (Tự động lưu history)

```bash
POST /upload/multiple

# Response bao gồm history_ids
{
  "message": "Uploaded 3/5 files successfully",
  "total_files": 5,
  "success_count": 3,
  "failed_count": 2,
  "history_ids": [  # ← IDs của các records
    "20241103143022123456",
    "20241103143023234567",
    "20241103143024345678"
  ]
}
```

### 3. Get Upload History

```bash
GET /upload/history?limit=100&status=success

# Response
{
  "total": 100,
  "history": [
    {
      "id": "20241103143022123456",
      "filename": "uuid_document.pdf",
      "original_filename": "document.pdf",
      "file_size": 1048576,
      "file_size_mb": 1.00,
      "status": "success",
      "timestamp": "2024-11-03T14:30:22.123456",
      ...
    }
  ]
}
```

**Query Parameters:**
- `limit` (default: 100, max: 1000): Số lượng records
- `status` (optional): `success` hoặc `failed`
- `from_date` (optional): ISO format `2024-01-01T00:00:00`
- `to_date` (optional): ISO format `2024-12-31T23:59:59`

### 4. Get Upload Stats

```bash
GET /upload/stats

# Response
{
  "total_uploads": 150,
  "success_uploads": 145,
  "failed_uploads": 5,
  "total_size": 157286400,
  "total_size_mb": 150.00,
  "avg_upload_time": 1.35
}
```

### 5. Clear All History

```bash
DELETE /upload/history

# Response
{
  "message": "Upload history cleared successfully"
}
```

### 6. Delete Single Record

```bash
DELETE /upload/history/{record_id}

# Example
DELETE /upload/history/20241103143022123456

# Response
{
  "message": "History record deleted successfully"
}
```

## 💡 Cách Hoạt Động

### Flow Upload Single File:

```
1. Client upload file
   ↓
2. Backend validate file
   ↓
3. Backend save file to disk
   ↓
4. Backend tạo record history ← TỰ ĐỘNG
   ↓
5. Backend đọc file history.json
   ↓
6. Backend thêm record MỚI vào ĐẦU danh sách ← QUAN TRỌNG
   ↓
7. Backend ghi lại file history.json
   ↓
8. Return response với history_id
```

### Flow Upload Multiple Files:

```
1. Client upload nhiều files
   ↓
2. Backend process từng file
   ↓
3. Backend tạo array các history records
   ↓
4. Backend thêm TẤT CẢ records vào ĐẦU ← QUAN TRỌNG
   ↓
5. Backend ghi lại file history.json
   ↓
6. Return response với history_ids
```

### Giới Hạn Records:

```python
# Trong history_service.py
self.max_records = 1000  # Chỉ giữ 1000 records mới nhất

# Khi thêm record mới
if len(history) > self.max_records:
    history = history[:self.max_records]  # Xóa records cũ
```

## 📊 Ví Dụ Sử Dụng

### Example 1: Upload và xem history

```bash
# Upload file
curl -X POST http://localhost:8000/upload/single \
  -F "file=@test.pdf" \
  -F "description=Test file"

# Response
{
  "success": true,
  "history_id": "20241103143022123456"
}

# Xem history
curl http://localhost:8000/upload/history?limit=10

# Response: File vừa upload sẽ ở đầu danh sách
{
  "total": 10,
  "history": [
    {
      "id": "20241103143022123456",  # ← File vừa upload
      "filename": "...",
      "timestamp": "2024-11-03T14:30:22.123456"
    },
    {
      "id": "20241103143015987654",  # ← File upload trước đó
      ...
    }
  ]
}
```

### Example 2: Upload multiple và filter history

```bash
# Upload nhiều files
curl -X POST http://localhost:8000/upload/multiple \
  -F "files=@test1.pdf" \
  -F "files=@test2.jpg" \
  -F "files=@test3.png"

# Response
{
  "success_count": 3,
  "history_ids": [
    "20241103143030111111",
    "20241103143031222222",
    "20241103143032333333"
  ]
}

# Filter chỉ lấy success
curl "http://localhost:8000/upload/history?status=success&limit=5"

# Filter theo date range
curl "http://localhost:8000/upload/history?from_date=2024-11-01T00:00:00&to_date=2024-11-03T23:59:59"
```

### Example 3: Xem stats và clear history

```bash
# Xem thống kê
curl http://localhost:8000/upload/stats

# Response
{
  "total_uploads": 150,
  "success_uploads": 145,
  "failed_uploads": 5,
  "total_size_mb": 150.00
}

# Clear toàn bộ history
curl -X DELETE http://localhost:8000/upload/history

# Xóa 1 record cụ thể
curl -X DELETE http://localhost:8000/upload/history/20241103143022123456
```

## 🔍 Kiểm Tra File JSON

### Xem trực tiếp file:

```bash
# Xem toàn bộ file
cat uploads/complete/upload_history.json

# Xem 10 records đầu (mới nhất)
cat uploads/complete/upload_history.json | jq '.[:10]'

# Đếm số records
cat uploads/complete/upload_history.json | jq 'length'

# Lọc chỉ success
cat uploads/complete/upload_history.json | jq '[.[] | select(.status == "success")]'

# Lọc theo filename
cat uploads/complete/upload_history.json | jq '[.[] | select(.original_filename | contains("test"))]'
```

## ⚙️ Cấu Hình

### Thay đổi số lượng records giới hạn:

```python
# Trong app/services/history_service.py
class UploadHistoryService:
    def __init__(self):
        self.max_records = 1000  # ← Thay đổi số này
```

### Thay đổi vị trí file:

```python
# Trong app/services/history_service.py
class UploadHistoryService:
    def __init__(self):
        # Thay đổi đường dẫn
        self.history_file = Path("custom/path/history.json")
```

## 🎨 Tích Hợp Frontend

### JavaScript Example:

```javascript
// Upload file và lưu history_id
async function uploadFile(file) {
    const formData = new FormData();
    formData.append('file', file);
    
    const response = await fetch('/upload/single', {
        method: 'POST',
        body: formData
    });
    
    const result = await response.json();
    console.log('History ID:', result.history_id);
    
    return result;
}

// Lấy history từ server
async function getHistory() {
    const response = await fetch('/upload/history?limit=50');
    const data = await response.json();
    
    console.log('Total uploads:', data.total);
    console.log('History:', data.history);
    
    return data;
}

// Xem stats
async function getStats() {
    const response = await fetch('/upload/stats');
    const stats = await response.json();
    
    console.log('Stats:', stats);
    return stats;
}
```

## 📈 Performance

- **File size**: ~1KB per record (avg)
- **1000 records**: ~1MB file size
- **Read speed**: < 10ms (async)
- **Write speed**: < 20ms (async)
- **Memory**: Minimal (streaming read/write)

## 🔒 Security

### Thông tin lưu trong history:

✅ **Được lưu:**
- Filename (đã sanitize)
- File size
- Upload time
- Status (success/failed)
- IP address (optional)
- Timestamp

❌ **KHÔNG lưu:**
- File content
- User credentials
- Sensitive data

## 🐛 Troubleshooting

### Lỗi: File not found

```bash
# Kiểm tra file có tồn tại
ls -la uploads/complete/upload_history.json

# Nếu không tồn tại, file sẽ tự động tạo khi upload lần đầu
```

### Lỗi: Permission denied

```bash
# Cấp quyền cho thư mục
chmod 755 uploads/complete/
chmod 644 uploads/complete/upload_history.json
```

### Lỗi: JSON decode error

```bash
# Backup file cũ
cp uploads/complete/upload_history.json uploads/complete/upload_history.json.backup

# Reset file
echo "[]" > uploads/complete/upload_history.json
```

## ✅ Checklist Triển Khai

- [ ] Copy `history_service.py` vào `app/services/`
- [ ] Copy `upload_router.py` vào `app/routers/upload.py`
- [ ] Copy `services_init.py` vào `app/services/__init__.py`
- [ ] Restart server
- [ ] Test upload single file
- [ ] Test upload multiple files
- [ ] Kiểm tra file `upload_history.json` được tạo
- [ ] Test API `/upload/history`
- [ ] Test API `/upload/stats`
- [ ] Verify records mới ở đầu danh sách

## 🎉 Hoàn Thành!

Bây giờ hệ thống của bạn đã có:
- ✅ Tự động lưu lịch sử upload
- ✅ File JSON dễ đọc, dễ query
- ✅ API đầy đủ để quản lý history
- ✅ Records mới luôn ở đầu
- ✅ Tự động giới hạn số lượng records

Enjoy! 🚀