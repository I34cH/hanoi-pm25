# Giai đoạn H: Đưa lên mạng (R1)

Chỉ đưa lên mạng sau khi kiểm thử bảo mật lượt 1 xong (M7). Xong H4 là xong R1: **nộp CV được**. Không cần đợi đủ 30 ngày.

### H0. Chốt nơi deploy [Bạn]
- **Mục tiêu:** Chọn nơi chạy web, API và DB khi R1 đã chạy trọn vẹn trên máy.
- **File:** `docs/spec/08-van-hanh.md`
- **Làm gì:**
  1. Đọc lại bảng dự kiến trong SPEC 08, kiểm tra giá và điều khoản hiện hành.
  2. Chọn, ghi lý do vào SPEC 08. Chọn khác dự kiến thì sửa các task H bên dưới trước khi làm.
- **Xong khi:**
  - SPEC 08 ghi rõ lựa chọn và ngày chốt, không còn chữ "dự kiến".
- **Yêu cầu:** Không có (quyết định).
- **Phụ thuộc:** M7

### H6. DB trên Supabase và khóa Data API [Bạn]
- **Mục tiêu:** Có DB trên mạng chứa đủ lịch sử, không ai đọc được qua Data API.
- **File:** `database/roles.sql`, dùng `database/migrations/001_init.sql`
- **Làm gì:**
  1. Xem tài liệu, giới hạn gói miễn phí và cách kết nối hiện hành của Supabase.
  2. Tạo dự án ở vùng Singapore.
  3. Tắt Data API. Thu hồi mọi quyền của `anon` và `authenticated` trên schema `app` (viết trong `roles.sql`).
  4. Chạy migration 001 và `roles.sql`, nạp lịch sử, `restore` dự báo cũ, kết nối có TLS.
  5. Đặt `DATABASE_URL` (tài khoản `pipeline`, session pooler) vào GitHub Secrets, đổi job từ DB tạm sang DB này.
- **Xong khi:**
  - 4 bảng nằm trong schema `app`, không bảng nào ở `public`.
  - Gọi REST của Supabase bằng khóa công khai bị từ chối.
  - Kết nối không TLS bị từ chối. Đăng nhập được bằng cả hai tài khoản qua pooler.
  - Số dòng `forecasts` khớp với `forecasts.csv`. Sáng hôm sau job ghi vào DB mới.
  - Chạy nạp lần hai số dòng không đổi. Chuỗi kết nối không nằm trong file được commit.
- **Yêu cầu:** FR1, FR51, FR52
- **Phụ thuộc:** H0, E5

### H1. API trên Vercel (dự phòng Render) [Bạn]
- **Mục tiêu:** API chạy trên mạng, bằng tài khoản chỉ đọc.
- **File:** `backend/app/db.py`, `.env.example`
- **Làm gì:**
  1. Xem tài liệu và giới hạn hiện hành của Vercel cho FastAPI.
  2. Tạo project Vercel thứ hai từ cùng repo, cài từ `backend/requirements.txt`.
  3. `DATABASE_URL` là tài khoản `api`, transaction pooler cổng 6543, có TLS; tắt prepared statement trong psycopg.
  4. Thêm luật tường lửa giới hạn số lần gọi `/api/*` theo IP.
  5. Deploy thử. Không được thì chuyển sang Render, không đổi code.
- **Xong khi:**
  - `/health` trên mạng trả 200; `/api/forecast/latest` trả dự báo mới nhất.
  - Gọi nhiều lần liên tiếp như người dùng bấm lại không lỗi prepared statement.
  - `/docs`, `/redoc`, `/openapi.json` trả 404.
  - Log không lộ chuỗi kết nối. `.env.example` ghi nơi đã chọn.
- **Yêu cầu:** FR10, FR11, FR44, FR45, FR52
- **Phụ thuộc:** M7, H6

### H2. Web trên Vercel [Bạn]
- **Mục tiêu:** Trang công khai có link chạy thật.
- **File:** `.env.example`
- **Làm gì:**
  1. Đọc điều khoản hiện hành của Vercel Hobby, xem dự án này có hợp lệ không.
  2. Tạo project Vercel cho web, đặt `API_URL`, `WEB_URL`, `REVALIDATE_SECRET`.
  3. Thêm luật giới hạn `/api/*` theo IP. Ghi lại luật nhìn thấy IP thật hay IP trung gian.
  4. Chỉ xem header, chứng chỉ và thử như người dùng thường; không pentest, không thử tải trên Vercel.
- **Xong khi:**
  - Mở link thấy dự báo; `/du-lieu`, `/phuong-phap` mở được; tải được CSV.
  - Có đủ 5 header và chứng chỉ hợp lệ.
  - `POST /revalidate` sai mã trả 401.
  - API đang ngủ thì trang vẫn hiện ngay.
- **Yêu cầu:** FR15, FR16, FR18, FR38, FR43, FR44, SC4
- **Phụ thuộc:** H1

### H3. Làm mới trang trong job hằng ngày
- **Mục tiêu:** Sáng nào trang cũng tự có số mới.
- **File:** `.github/workflows/daily.yml`
- **Làm gì:**
  1. Thêm `API_URL`, `WEB_URL`, `REVALIDATE_SECRET` vào Secrets.
  2. Bước `refresh`: gọi `/health` đến khi API thức, có giới hạn số lần.
  3. Gọi `/revalidate`, rồi mở trang một lần để dựng lại.
  4. `refresh` vẫn chạy khi `forecast` thoát mã 3 hoặc ghi `forecast-log` lỗi, không chạy khi `ingest` lỗi.
- **Xong khi:**
  - Sáng hôm sau trang tự có số mới mà không ai bấm gì.
  - API không thức thì bước báo đỏ, không lặp vô hạn.
  - Thử `forecast` mã 3: trang vẫn được làm mới, job báo đỏ.
  - Sai mã thì bước báo đỏ. Log không lộ mã.
- **Yêu cầu:** FR18
- **Phụ thuộc:** H2, E5

### H4. README và thử 5 giây [Bạn]
- **Mục tiêu:** Người lạ hiểu dự án và đọc được trang.
- **File:** `README.md`
- **Làm gì:**
  1. Viết link, ảnh chụp, kết quả backtest, cách chạy, hạn chế.
  2. Ghi nguồn, việc chỉ dùng phi thương mại, và nhánh `forecast-log`.
  3. Kiểm tra Quyết định 1459 còn hiệu lực không.
  4. Cho 3 người xem trang 5 giây rồi hỏi mức không khí ngày mai.
- **Xong khi:**
  - Làm theo README trên máy sạch thì chạy được.
  - Cả 3 người trả lời đúng (SC5). Ai sai thì sửa trang rồi thử người khác.
  - Chỉ ghi số đã đo được.
- **Yêu cầu:** SC5
- **Phụ thuộc:** H3

### H5. Tổng kết 30 ngày chạy thật
- **Mục tiêu:** Điền số thật vào câu CV.
- **File:** `README.md`
- **Làm gì:**
  1. Đếm số ngày phát hành trong 30 ngày chạy thật đầu tiên.
  2. Đếm tỉ lệ số đo thật nằm trong khoảng 80%, gộp cả ba mốc. Không tính trên backtest.
  3. Lấy MAE chạy thật từ `/api/scores`, điền câu CV trong PRD 01.
- **Xong khi:**
  - SC2: ít nhất 27/30 ngày. Không đạt thì ghi lý do.
  - SC3: tỉ lệ trong 70-90%. Không đạt thì ghi đúng số đo được.
- **Yêu cầu:** SC2, SC3
- **Phụ thuộc:** H3
