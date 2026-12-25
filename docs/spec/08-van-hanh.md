# SPEC 08: Vận hành

> **Nơi deploy là phương án dự kiến, chưa chốt.** Chốt ở H0, khi R1 đã chạy trọn vẹn trên máy. Trước đó job hằng ngày dùng
> PostgreSQL tạm trong GitHub Actions: mỗi sáng nạp lại lịch sử từ nguồn và lấy dự báo cũ từ nhánh `forecast-log`.
> Chỉ lần chạy trên `main` mới được ghi vào `forecast-log`; chạy thử trên `dev` thì không.

| Phần | Nơi chạy | Miễn phí đến đâu (đọc ngày 2026-12-25) |
| --- | --- | --- |
| Lịch chạy và train | GitHub Actions, cron `17 23 * * *` (UTC) | Miễn phí cho repo công khai. Có thể trễ. Repo không hoạt động 60 ngày thì lịch tự tắt |
| DB và đăng nhập | **Supabase**, vùng Singapore | 500 MB, 50.000 người dùng/tháng, 2 dự án. Tạm dừng khi ít hoạt động trong 7 ngày, dữ liệu vẫn giữ |
| Web | Vercel Hobby | 100 GB băng thông |
| API | **Vercel**, project thứ hai từ cùng repo | Hỗ trợ FastAPI, gói tối đa 500 MB. Tài liệu không ghi rõ giới hạn riêng cho Hobby |
| API, phương án dự phòng | Render | 750 giờ/tháng, ngủ sau 15 phút, thức dậy mất khoảng 1 phút |

**Vì sao đặt API trên Vercel:** bớt một nơi phải quản lý và tránh khoảng chờ 1 phút khi đăng nhập. Ở việc H2 deploy thử
trước, không được thì chuyển sang Render, code không phải đổi. Next.js chuyển tiếp tối đa 120 giây nên vẫn đủ cho Render.

**Vì sao Supabase thay cho Neon:** cùng là PostgreSQL nhưng có sẵn đăng nhập Google, nên không phải tự viết phần dễ sai nhất
về bảo mật. Đổi lại dung lượng nhỏ hơn (500 MB so với 1 GB), vẫn thừa cho vài chục nghìn dòng mỗi năm.

**Kết nối Supabase trên gói miễn phí:** kết nối trực tiếp chỉ có IPv6. GitHub Actions dùng *session pooler* (cổng 5432), API trên
Vercel dùng *transaction pooler* (cổng 6543) và phải tắt prepared statement trong psycopg. Tên đăng nhập có dạng
`pipeline.<mã dự án>`.

**Tổng chi phí:** 0 đồng cho cả R1, R2, R3, vì hệ thống không gửi email.

- Vì API và DB có thể ngủ, trang không gọi API lúc khách mở. Cuối job hằng ngày: gọi `/health` đến khi API thức, gọi
  `/revalidate` (`Authorization: Bearer <REVALIDATE_SECRET>`), rồi mở từng trang công khai một lần để dựng lại.
  Lần mở đó vẫn nhận bản cũ. API hỏng thì khách tiếp tục thấy bản gần nhất, không thấy trang lỗi.
- Khóa bí mật đặt trong GitHub Secrets và biến môi trường của nơi deploy, không nằm trong code hay log.
- Quyền của từng tài khoản DB: [SPEC 03](03-database.md).
- Biến môi trường thêm:
  - R1: `API_URL`, `WEB_URL`, `REVALIDATE_SECRET`
  - R2: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (được phép công khai). Khóa Google nhập trong trang quản trị Supabase
- Open-Meteo miễn phí cho mục đích phi thương mại và yêu cầu ghi nguồn Open-Meteo và CAMS.

## Khi có sự cố

| Hiện tượng | Xem ở đâu | Xử lý |
| --- | --- | --- |
| Trang báo dữ liệu cũ | GitHub Actions, trang Supabase | Lịch bị tắt thì bật lại; Supabase tạm dừng thì khôi phục; lỗi mạng thì chạy tay trong buổi sáng |
| Không phát hành vì thiếu dữ liệu hôm qua | Log bước `forecast` | Chờ trạm. Mất nhiều ngày thì cân nhắc đổi trạm dự phòng |
| Số đo bất thường | `/quan-tri/du-lieu` (từ R3) | Loại khoảng giờ, ghi lý do |
| Lộ khóa | | Thu hồi ở nơi cấp, tạo khóa mới, cập nhật Secrets |

## Thứ tự và lỗi trong job hằng ngày

`ingest` → `forecast` → ghi `forecast-log` → `refresh`.
- `ingest` lỗi thì dừng, job báo đỏ.
- `forecast` thoát mã 3 thì job báo đỏ để GitHub gửi thư cho bạn, nhưng `refresh` vẫn chạy.
- Ghi `forecast-log` lỗi thì báo đỏ, không chặn `refresh`. Lần sau ghi bù những dòng còn thiếu.
