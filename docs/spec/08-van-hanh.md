# SPEC 08: Vận hành

> **Nơi deploy (chọn 2026-12-25):** web ở Netlify, API ở Render, DB và đăng nhập ở Supabase. Job hằng ngày trên `main` ghi vào
> Supabase (secret `PIPELINE_DATABASE_URL`) và nhánh `forecast-log`. Chạy thử trên nhánh khác thì dùng PostgreSQL tạm trong
> GitHub Actions, không đụng tới dữ liệu thật.

| Phần | Nơi chạy | Miễn phí đến đâu (đọc ngày 2026-12-25) |
| --- | --- | --- |
| Lịch chạy và train | GitHub Actions, cron `17 23 * * *` (UTC) | Miễn phí cho repo công khai. Có thể trễ. Repo không hoạt động 60 ngày thì lịch tự tắt |
| DB và đăng nhập | **Supabase**, vùng Singapore | 500 MB, 50.000 người dùng/tháng, 2 dự án. Tạm dừng khi ít hoạt động trong 7 ngày, dữ liệu vẫn giữ |
| Web | **Netlify**, chỉ phát hành từ `main` | 300 điểm/tháng: mỗi lần phát hành 15 điểm, mỗi GB băng thông 20 điểm. Hết điểm thì web dừng tới tháng sau |
| API | **Render** | 750 giờ/tháng, ngủ sau 15 phút, thức dậy mất khoảng 1 phút |

**Địa chỉ:** web https://hanoi-pm25.netlify.app, API https://hanoi-pm25-api.onrender.com. Render và Netlify
đều tự phát hành khi `main` đổi. Số liệu mới mỗi sáng không cần phát hành lại, chỉ cần `/revalidate`.

**Vì sao không dùng Vercel:** tài khoản của người dùng không đăng nhập được. Netlify chạy được Next.js kèm làm mới theo nhãn, Render
chạy được FastAPI. API ngủ không ảnh hưởng trang công khai vì trang đã dựng sẵn; nhưng [Netlify chỉ
chờ 26 giây](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/) khi chuyển tiếp, ngắn hơn lúc Render thức dậy. Vì
vậy trang cần đăng nhập phải tự thử lại trong khoảng 1 phút, và chỗ tải CSV phải dặn người dùng tải lại nếu lần đầu báo lỗi.

**Vì sao Supabase thay cho Neon:** cùng là PostgreSQL nhưng có sẵn đăng nhập Google, nên không phải tự viết phần dễ sai nhất
về bảo mật. Đổi lại dung lượng nhỏ hơn (500 MB so với 1 GB), vẫn thừa cho vài chục nghìn dòng mỗi năm.

**Kết nối Supabase trên gói miễn phí:** kết nối trực tiếp chỉ có IPv6. GitHub Actions dùng *session pooler* (cổng 5432), API trên
Render dùng *transaction pooler* (cổng 6543) và phải tắt prepared statement trong psycopg. Tên đăng nhập có dạng
`pipeline.<mã dự án>`.

**Tổng chi phí:** 0 đồng cho cả R1, R2, R3, vì hệ thống không gửi email.

- Trang công khai không phụ thuộc Render: ngày 26 và 27/12/2026 job gọi 15 phút mà API không thức, chưa rõ nguyên nhân. Job hằng
  ngày chạy API ngay trong GitHub Actions, lưu kết quả của `/api/forecast/latest`, `/api/history?days=90`, `/api/scores` thành file
  cùng đường dẫn ở nhánh `web-data` (một commit, ghi đè mỗi lần). Web đọc các file đó qua `DATA_URL`.
- Sau đó job chờ hơn 5 phút (GitHub nhớ file cũ 5 phút), gọi `/revalidate` (`Authorization: Bearer <REVALIDATE_SECRET>`), rồi mở
  từng trang công khai để dựng lại. Lần mở đầu vẫn nhận bản cũ. Đọc file lỗi thì khách tiếp tục thấy bản gần nhất.
- Render còn phục vụ nút tải CSV và phần tài khoản.
- Khóa bí mật đặt trong GitHub Secrets và biến môi trường của nơi deploy, không nằm trong code hay log.
- Quyền của từng tài khoản DB: [SPEC 03](03-database.md).
- Biến môi trường thêm:
  - R1: `API_URL`, `WEB_URL`, `REVALIDATE_SECRET`, `DATA_URL` (chỉ trên Netlify:
    `https://raw.githubusercontent.com/I34cH/hanoi-pm25/web-data`; bỏ trống thì web đọc từ `API_URL`)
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

Lần 06:17 nạp 7 ngày gần nhất và phát hành dự báo. Từ 08:17 đến 22:17, mỗi 2 giờ nạp lại như vậy để trang có số đo của hôm nay.
Chạy tay (`workflow_dispatch`) thì nạp toàn bộ lịch sử, dùng khi job nghỉ quá 7 ngày.
Dự báo đã phát hành không đổi; nếu lần 06:17 bị GitHub trễ hay hỏng thì lần sau phát hành bù trong cùng ngày. Sáng 26/12/2026 lần
06:17 chạy lúc 10:07.

`ingest` → `forecast` → xuất dữ liệu cho web → ghi `forecast-log` và `refresh` (ghi `web-data`, làm mới web).
- `ingest` lỗi thì dừng, job báo đỏ.
- `forecast` thoát mã 3 ở lần 06:17 thì job báo đỏ để GitHub gửi thư cho bạn, nhưng `refresh` vẫn chạy.
- Ghi `forecast-log` lỗi thì báo đỏ, không chặn `refresh`. Lần sau ghi bù những dòng còn thiếu.
