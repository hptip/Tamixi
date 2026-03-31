# 🚀 Hướng dẫn Deploy TaMixi lên Render (Free Plan)

## 📋 Yêu cầu
- Tài khoản GitHub
- Tài khoản Render (đăng ký miễn phí tại https://render.com)

---

## Bước 1: Push code lên GitHub

```bash
# Khởi tạo git repository
git init

# Thêm tất cả files
git add .

# Commit
git commit -m "Initial commit - TaMixi Driver Management System"

# Tạo repository trên GitHub, sau đó:
git remote add origin https://github.com/YOUR_USERNAME/tamixi.git
git branch -M main
git push -u origin main
```

---

## Bước 2: Tạo PostgreSQL Database trên Render

1. Đăng nhập vào https://dashboard.render.com

2. Click nút **"New +"** ở góc trên bên phải

3. Chọn **"PostgreSQL"**

4. Điền thông tin:
   | Trường | Giá trị |
   |--------|---------|
   | Name | `tamixi-db` |
   | Database | `tamixi` |
   | User | `tamixi_user` |
   | Region | **Singapore (Southeast Asia)** |
   | PostgreSQL Version | `16` |
   | Plan | **Free** |

5. Click **"Create Database"**

6. Đợi status chuyển sang **"Available"** (khoảng 1-2 phút)

7. Sau khi tạo xong, vào tab **"Info"** và copy **"Internal Database URL"**
   - URL có dạng: `postgres://tamixi_user:xxx@dpg-xxx-a.singapore-postgres.render.com/tamixi`

⚠️ **Lưu ý**: Database Free Plan sẽ hết hạn sau 90 ngày. Render sẽ gửi email nhắc nhở trước khi hết hạn.

---

## Bước 3: Tạo Web Service

1. Click **"New +"** → **"Web Service"**

2. Chọn **"Build and deploy from a Git repository"** → **"Next"**

3. Connect với GitHub repository của bạn

4. Điền thông tin:

   | Trường | Giá trị |
   |--------|---------|
   | Name | `tamixi` |
   | Region | **Singapore (Southeast Asia)** ⚠️ PHẢI CÙNG VỚI DATABASE |
   | Branch | `main` |
   | Root Directory | _(để trống)_ |
   | Runtime | **Node** |
   | Build Command | `npm install && npm run build && cd server && npm install` |
   | Start Command | `cd server && npm start` |
   | Plan | **Free** |

5. Mở phần **"Environment Variables"** và thêm:

   | Key | Value |
   |-----|-------|
   | `NODE_ENV` | `production` |
   | `JWT_SECRET` | `tamixi-secret-key-2024` (hoặc chuỗi bất kỳ) |
   | `DATABASE_URL` | _(paste Internal Database URL từ Bước 2)_ |

6. Click **"Create Web Service"**

7. Đợi deploy hoàn tất (lần đầu khoảng 3-5 phút)

---

## Bước 4: Truy cập và sử dụng

1. Sau khi deploy thành công, bạn sẽ thấy URL như:
   ```
   https://tamixi.onrender.com
   ```

2. Đăng nhập với:
   - **Username**: `admin`
   - **Password**: `admin123`

3. Bắt đầu sử dụng:
   - Thêm tài xế mới
   - Tạo chuyến đi
   - Xem báo cáo tài chính

---

## ⚠️ Lưu ý quan trọng với Free Plan

### Spin Down sau 15 phút không hoạt động
- Free web service sẽ "ngủ" sau 15 phút không có request
- Lần truy cập đầu tiên sau khi "ngủ" sẽ mất 30-60 giây để khởi động lại
- Dữ liệu trong PostgreSQL vẫn được bảo toàn

### Giới hạn Free Plan
| Tài nguyên | Giới hạn |
|------------|----------|
| Web Service | 750 giờ/tháng |
| PostgreSQL Storage | 256MB |
| PostgreSQL Expiry | 90 ngày |
| Bandwidth | 100GB/tháng |

### Để giữ service luôn active (tùy chọn)
Bạn có thể sử dụng UptimeRobot (miễn phí) để ping service mỗi 14 phút:
1. Đăng ký tại https://uptimerobot.com
2. Tạo monitor mới với URL: `https://tamixi.onrender.com/api/health`
3. Interval: 5 phút

---

## 🔧 Xử lý lỗi thường gặp

### Lỗi "Build failed"
```
sh: 1: vite: not found
```
**Nguyên nhân**: Vite chưa được cài đặt
**Giải pháp**: Đảm bảo package.json có vite trong dependencies (không phải devDependencies)

### Lỗi "Database connection failed"
**Kiểm tra**:
1. DATABASE_URL đã được set đúng chưa
2. Web Service và Database có cùng region không
3. Database status là "Available" chưa

### Lỗi "502 Bad Gateway"
**Nguyên nhân**: Server chưa khởi động xong
**Giải pháp**: Đợi 1-2 phút và refresh lại

### Lỗi "Invalid token"
**Giải pháp**: Xóa localStorage và đăng nhập lại
```javascript
// Mở Console (F12) và chạy:
localStorage.clear()
location.reload()
```

---

## 📊 Kiểm tra logs

1. Vào Render Dashboard
2. Chọn service `tamixi`
3. Click tab **"Logs"**
4. Xem logs realtime để debug

---

## 🔄 Cập nhật code

Mỗi khi push code mới lên GitHub, Render sẽ tự động rebuild và deploy:

```bash
git add .
git commit -m "Update feature XYZ"
git push origin main
```

Hoặc vào Dashboard → Manual Deploy → "Deploy latest commit"

---

## 📱 Tính năng hệ thống

### Đăng nhập
- JWT Authentication
- Session lưu trong localStorage

### Quản lý Tài xế
- Thêm/Sửa/Xóa tài xế
- Trạng thái: Sẵn sàng, Đang chạy, Nghỉ
- Tìm kiếm và lọc

### Quản lý Chuyến đi
- Tạo/Sửa/Xóa chuyến
- Tính giá cước tự động: 12,000 VND × km
- Link Google Maps cho điểm đón/trả
- Xem chỉ đường trên Google Maps

### Báo cáo Tài chính
- Biểu đồ doanh thu theo ngày
- Phân bố trạng thái chuyến
- Doanh thu theo tài xế
- Xuất CSV

### Validation Rules
| Mã | Mô tả |
|---|---|
| CR1 | Không trùng/chồng lấn thời gian chuyến |
| CR2 | Tối thiểu 15 phút nghỉ giữa 2 chuyến |
| CR4 | Không tính chuyến hoàn thành khi kiểm tra xung đột |
| CR5 | Không phân công cho tài xế đang nghỉ |
| CR7 | Không tạo chuyến nếu không có tài xế sẵn sàng |
| CR8 | Không tạo/sửa chuyến có thời gian trong quá khứ |
| CR9 | Thời gian kết thúc > thời gian bắt đầu |
| CR10 | Điểm đón ≠ điểm trả |
| CR12 | Không để trống các thông tin bắt buộc |
| CR13 | Không xóa tài xế nếu có chuyến liên quan |
| CR15 | Không xóa chuyến đang trong thời gian hoạt động |
| CR16 | Kiểm tra xung đột có buffer 15 phút |

---

## ✅ Hoàn tất!

Chúc mừng bạn đã deploy thành công TaMixi lên Render! 🎉

Nếu cần hỗ trợ, vui lòng tạo issue trên GitHub repository.
