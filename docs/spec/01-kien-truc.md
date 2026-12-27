# SPEC 01: Kiến trúc

## Các hướng đã cân nhắc

| Hướng | Vì sao chọn hoặc bỏ |
| --- | --- |
| **Python + Postgres + FastAPI + Next.js** | **Bạn đã chọn.** Thể hiện cả DS lẫn Web, chừa chỗ cho phần AI |
| Next.js đọc thẳng Postgres, bỏ FastAPI | Ít thứ phải deploy hơn, nhưng phần AI bằng Python sau này phải thêm lại |
| Streamlit | Nhanh nhất, nhưng mất phần Web |

**Thay đổi so với ý tưởng đầu.** Ban đầu định "dùng số đo trạm để sửa sai số của CAMS". Không làm được
trong v1: Open-Meteo không trả về dự báo PM2.5 cũ theo thời điểm phát hành, nên huấn luyện trên đó có thể
vô tình dùng thông tin tương lai. Thay vào đó, mô hình dùng **số đo trạm và dự báo thời tiết**. CAMS được
lưu từ ngày chạy đầu tiên để so sánh, sau vài tháng có thể thử làm đầu vào.

## Sơ đồ

```text
GitHub Actions, 06:17 giờ Hà Nội mỗi ngày
  1. ingest   : OpenAQ + Open-Meteo ──> PostgreSQL
  2. forecast : huấn luyện, dự báo  ──> PostgreSQL
  3. log      : ghi dự báo vào nhánh forecast-log trên GitHub
  4. refresh  : ghi dữ liệu 3 trang vào nhánh web-data, báo Next.js dựng lại trang

Trình duyệt ──> Next.js (trang dựng sẵn) ──> file ở nhánh web-data
            └─> tải CSV, tài khoản ──> FastAPI ──> PostgreSQL
```

Mô hình huấn luyện lại mỗi lần chạy nên không cần nơi lưu mô hình.

## Trang công khai và trang cần đăng nhập đi hai đường khác nhau

| | Trang công khai | Trang thành viên, quản trị |
| --- | --- | --- |
| Lấy dữ liệu | Dựng sẵn mỗi sáng, không gọi API lúc khách mở | Trình duyệt gọi `/api/...`, Next.js chuyển tiếp sang FastAPI |
| Khi API ngủ | Không ảnh hưởng | Hiện "đang khởi động, có thể mất khoảng 1 phút" |
| Vì sao | Khách phải thấy ngay | Dữ liệu riêng từng người, không dựng sẵn được |

Chuyển tiếp qua Next.js (`rewrites`) để web và API cùng tên miền, không phải mở CORS. Góc "Đăng nhập /
Tài khoản" trên trang công khai tải sau, lỗi thì hiện "Đăng nhập", không chặn trang.

## Cấu trúc code

```text
backend/app/
├── ingest/     lấy và lọc dữ liệu
├── forecast/   đặc trưng, backtest, phát hành
├── api/        endpoint công khai, tính AQI
├── accounts/   kiểm tra token, quyền, ngưỡng cảnh báo       (R2)
└── admin/      tình trạng, loại số đo, tài khoản, nhật ký   (R3)
frontend/src/app/
├── page.tsx  du-lieu/  phuong-phap/      (R1)
├── tai-khoan/  auth/callback/route.ts    (R2)
├── quan-tri/                             (R3)
└── revalidate/route.ts                   (R1)
```

File chính, ngoài các thư mục trên:

| File | Việc |
| --- | --- |
| `backend/app/main.py`, `config.py`, `db.py` | Khởi tạo API, đọc cấu hình, kết nối DB |
| `backend/tests/` | Toàn bộ test Python |
| `backend/requirements.txt` | Thư viện cho API, **không có** pandas, scikit-learn, để deploy nhẹ |
| `backend/requirements-pipeline.txt` | Gồm file trên cộng pandas, scikit-learn, pytest |
| `database/migrations/`, `database/roles.sql` | Bảng và quyền của tài khoản DB |
| `frontend/src/components/`, `frontend/src/lib/` | Thành phần giao diện, hàm gọi API |
| `database/local/auth_stub.sql` | Giả lập bảng `auth.users` của Supabase khi test trên máy |
| `backend/app/forecast/log.py` | Ghi `forecasts.csv` cho nhánh `forecast-log` |
