# Giai đoạn G: Web (R1)

Giao diện: [SPEC 07](../spec/07-giao-dien.md) và mẫu trong [docs/ui](../ui/). Trang công khai dựng sẵn, không gọi API lúc khách mở. Không dùng `dangerouslySetInnerHTML`.

### G1. Dựng Next.js
- **Mục tiêu:** Có project Next.js build được và chuyển tiếp `/api` sang FastAPI.
- **File:** `frontend/package.json`, `frontend/next.config.ts`, `frontend/src/app/page.tsx`, `frontend/src/lib/api.ts`, `.github/workflows/ci.yml`
- **Làm gì:**
  1. Kiểm tra hướng dẫn cài Next.js, TypeScript, Tailwind của phiên bản hiện hành trước khi cài.
  2. Dựng project trong `frontend/`, commit file khóa của npm, thêm `npm audit` vào CI.
  3. Cấu hình `rewrites` để `/api/...` đi tới `API_URL`.
  4. `api.ts` lấy dữ liệu phía máy chủ; API lỗi thì ném lỗi, không trả dữ liệu rỗng.
- **Xong khi:**
  - Build qua.
  - `/api/forecast/latest` mở trên cổng web trả dữ liệu từ FastAPI.
  - Thiếu `API_URL` thì build báo rõ.
- **Yêu cầu:** FR15, FR45, FR50
- **Phụ thuộc:** F3, E5, E6

### G2. Bố cục chung và token giao diện
- **Mục tiêu:** Mọi trang dùng chung thanh trên, màu và chữ theo `docs/ui`.
- **File:** `frontend/src/app/layout.tsx`, `frontend/src/app/globals.css`, `frontend/src/components/TopBar.tsx`
- **Làm gì:**
  1. Đọc [docs/ui](../ui/) (token ở `style.css`, mẫu ở `trang-chu.html`, `du-lieu.html`, `phuong-phap.html`), lấy màu, chữ, khoảng cách từ đó.
  2. Xem tài liệu hiện hành của Tailwind về cách khai báo token.
  3. Thanh trên có liên kết `/`, `/du-lieu`, `/phuong-phap`. Trang đặt ngôn ngữ tiếng Việt.
  4. Màu của mức chỉ dùng trong ô màu, không làm màu chữ.
- **Xong khi:**
  - Dùng được ở 360 px, không cuộn ngang.
  - Đi hết thanh trên bằng bàn phím, thấy rõ đang ở đâu.
  - Chữ đạt tương phản WCAG AA.
- **Yêu cầu:** FR19, FR39
- **Phụ thuộc:** G1

### G3. Trang chủ: thẻ dự báo và các trạng thái
- **Mục tiêu:** Người dân thấy ngay dự báo 3 ngày và biết khi dữ liệu cũ.
- **File:** `frontend/src/app/page.tsx`, `frontend/src/components/ForecastCard.tsx`, `frontend/src/components/StaleBanner.tsx`
- **Làm gì:**
  1. Tên trạm, giờ phát hành, rồi 3 thẻ, hôm nay to nhất.
  2. Mỗi thẻ: ngày, µg/m³, mức bằng chữ kèm ô màu, khoảng dự báo, "Có thể lên mức Kém" khi cận trên vượt 50, một câu sức khỏe đúng bảng trong SPEC 04. "Vượt 50" lấy từ `may_exceed_50`.
  3. Ghi "AQI tính riêng theo PM2.5".
  4. So `issued_on` với hôm nay (giờ Hà Nội) ngay trên trình duyệt; khác thì hiện dải thông báo và không gọi ngày cũ là "hôm nay".
  5. API trả 404 thì giải thích và ghi giờ phát hành kế tiếp. Mốc không có trong `latest` thì thẻ ghi "Chưa có dự báo cho ngày này".
- **Xong khi:**
  - Đúng tiêu chí US1.
  - Thử đổi giờ máy sang ngày sau: có dải báo dữ liệu cũ.
  - Thử thiếu mốc ngày mai: thẻ đó ghi "Chưa có dự báo cho ngày này".
  - Thử DB trống: trang không lỗi, có giải thích.
  - Xem được ở 360 px, đi hết trang bằng bàn phím.
- **Yêu cầu:** FR15, FR17, FR19, FR39, US1
- **Phụ thuộc:** G2

### G4. Biểu đồ 30 ngày kèm bảng số [P]
- **Mục tiêu:** Người xem so được dự báo cũ với số đo thật.
- **File:** `frontend/src/components/HistoryChart.tsx`, `frontend/src/components/HistoryTable.tsx`, `frontend/src/app/page.tsx`
- **Làm gì:**
  1. Chọn thư viện biểu đồ, xem tài liệu hiện hành trước khi cài.
  2. Vẽ số đo và dự báo báo trước một ngày (`horizon` 2) trong 30 ngày, ghi mốc này lên trang.
  3. Ngày mất dữ liệu để đứt đoạn; bảng ghi "không có số đo".
  4. Thêm dòng "Hôm qua: báo trước một ngày là X, đo được Y", cùng mốc `horizon` 2.
- **Xong khi:**
  - Đúng tiêu chí US2.
  - Thử dữ liệu có một ngày trống: không nối, không có số giả.
  - Số X khớp `ridge` mốc 2 của ngày hôm qua trong `/api/history`.
  - Thử hôm qua không có số đo: dòng so sánh không bịa số.
  - Xem được ở 360 px; bảng số đọc được bằng bàn phím và trình đọc màn hình.
- **Yêu cầu:** FR15, FR19, US2
- **Phụ thuộc:** G3

### G5. Sai số rút gọn và trang `/du-lieu` [P]
- **Mục tiêu:** Người xem dữ liệu thấy sai số so với cách đoán đơn giản và tải được CSV.
- **File:** `frontend/src/app/du-lieu/page.tsx`, `frontend/src/components/ScoreTable.tsx`, `frontend/src/app/page.tsx`
- **Làm gì:**
  1. Bảng sai số theo mốc ngày, chạy thật và backtest tách riêng, ghi số ngày, giải thích MAE ở lần đầu.
  2. Số ngày ô nhiễm bắt được, bỏ sót, báo thừa.
  3. Biểu đồ chọn mốc ngày và khoảng thời gian, kèm bảng.
  4. Liên kết tải CSV, số giờ đo bị loại và lý do (từ `excluded`).
  5. Trang chủ thêm sai số rút gọn kèm liên kết sang đây, và phần nguồn.
- **Xong khi:**
  - Đúng tiêu chí US3 và US5.
  - Chạy thật dưới 14 ngày thì ghi "Mới có N ngày, chưa đủ dữ liệu để kết luận"; thử 0, 13, 14 ngày.
  - Trang được dựng sẵn.
  - Số giờ bị loại và lý do khớp `/api/scores`.
  - Xem được ở 360 px, đi hết trang bằng bàn phím.
- **Yêu cầu:** FR38, FR19, FR13, US3, US5
- **Phụ thuộc:** G4, F4, F5

### G6. Trang `/phuong-phap` [P]
- **Mục tiêu:** Người đọc hiểu cách làm và hạn chế trong một trang.
- **File:** `frontend/src/app/phuong-phap/page.tsx`
- **Làm gì:**
  1. Bài một cột: nguồn, mô hình, cách tránh lộ tương lai, cách chấm, hạn chế.
  2. Ghi nguồn OpenAQ, Open-Meteo và CAMS. CAMS gọi là mô hình, không gọi là số đo.
  3. Ghi rõ đây không phải nguồn cảnh báo sức khỏe chính thức, dùng phi thương mại.
  4. Nêu số ngày ô nhiễm mô hình bỏ sót. Không viết "không thể sửa" dự báo; chỉ tới nhánh `forecast-log` để người ngoài đối chiếu.
- **Xong khi:**
  - Đúng tiêu chí US4.
  - Số liệu lấy từ backtest đã chạy ở D2, không chép số thử sơ bộ trong PRD.
  - Xem được ở 360 px, đi hết trang bằng bàn phím.
- **Yêu cầu:** FR16, FR19, FR53, US4
- **Phụ thuộc:** G2, D2

### G7. Revalidate
- **Mục tiêu:** Trang công khai chỉ dựng lại khi có đúng mã bí mật.
- **File:** `frontend/src/app/revalidate/route.ts`
- **Làm gì:**
  1. Xem tài liệu hiện hành của `revalidatePath` và Route Handler.
  2. Chỉ nhận `POST /revalidate`, so mã với `REVALIDATE_SECRET` bằng hàm thời gian không đổi.
  3. Đúng mã thì dựng lại `/`, `/du-lieu`, `/phuong-phap`.
- **Xong khi:**
  - Sai mã trả 401; không gửi mã trả 401; chưa đặt `REVALIDATE_SECRET` cũng trả 401.
  - GET và phương thức khác bị từ chối.
  - Đúng mã thì trang có số mới.
  - Tắt API rồi mở trang, và gọi revalidate: trang vẫn hiện bản gần nhất (SC4).
- **Yêu cầu:** FR18, FR48, SC4
- **Phụ thuộc:** G3, G5, G6

### G8. Header bảo mật [P]
- **Mục tiêu:** Mọi trang gửi đủ header bảo vệ.
- **File:** `frontend/next.config.ts`
- **Làm gì:**
  1. Xem tài liệu CSP hiện hành của Next.js.
  2. Thêm `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.
  3. CSP có `frame-ancestors 'none'`, `connect-src` chỉ web (Supabase thêm ở I6). Cho `'unsafe-inline'` với script để giữ trang dựng sẵn, ghi là rủi ro chấp nhận.
- **Xong khi:**
  - Cả 3 trang có đủ 5 header trên `next start`.
  - Console không có lỗi CSP, biểu đồ vẫn chạy.
  - Nhúng trang vào iframe bị chặn.
- **Yêu cầu:** FR43
- **Phụ thuộc:** G5, G6
