# Task: Dự báo PM2.5 Hà Nội

Yêu cầu: [docs/prd](../prd/). Cách làm: [docs/spec](../spec/). Đang tới đâu: [TIEN-DO.md](TIEN-DO.md).

## Cách dùng

1. Làm theo phụ thuộc của từng task. Trước mỗi task, xem "Phụ thuộc" đã xong chưa.
2. **[Bạn]** là việc cần tài khoản của bạn. **[P]** là việc làm song song được với việc khác cùng đã đủ phụ thuộc.
3. Một task xong khi mọi dòng "Xong khi" đúng và test qua.
4. Giao cho AI agent: đưa đúng một task, kèm file SPEC mà giai đoạn đó trỏ tới. Tự chạy lại test trước khi nhận.
5. Gặp chỗ PRD/SPEC chưa nói thì tự quyết, ghi vào SPEC, rồi mới làm.
6. Trước khi cài hay cấu hình thư viện, dịch vụ: xem tài liệu chính thức hiện hành.

Thứ tự không theo chữ cái: làm F1 trước D2 (backtest dùng hàm so ngưỡng). Làm M1-M7 trước H1 (kiểm thử bảo mật trước khi công khai).

## Luật không được nới

- Test chứng minh dữ liệu tương lai không lọt vào đặc trưng.
- Dự báo đã phát hành không bao giờ bị sửa.
- Mọi endpoint cần quyền có test từ chối khách; endpoint quản trị có thêm test từ chối thành viên.
- Không pentest hay thử tải trên Vercel. Mục chưa thử không ghi "đạt".

## Job hằng ngày phải chạy trước web

**Làm giai đoạn E trước giai đoạn G.** Lịch sử dự báo thật chỉ tích lũy từ ngày job bắt đầu chạy và không thể làm bù.
Vì vậy sao lưu `forecast-log` (E5) cũng làm ngay ở giai đoạn này. Job không cần nơi deploy.

## Deploy để sau

R1 làm và thử trọn vẹn trên máy trước. Đến H0 mới chọn nơi deploy. Quy trình nhánh: [CONTRIBUTING](../../CONTRIBUTING.md).

## Các giai đoạn

| Mã | File | Đợt | Phụ thuộc | Kết quả |
| --- | --- | --- | --- | --- |
| A | [A-nen.md](A-nen.md) | R1 | Không | Repo, Postgres, bảng, khung test |
| B | [B-du-lieu.md](B-du-lieu.md) | R1 | A | Dữ liệu sạch trong DB |
| C | [C-kham-pha.md](C-kham-pha.md) | R1 | B | Notebook và nhận xét |
| D | [D-mo-hinh.md](D-mo-hinh.md) | R1 | B, F (chỉ F1) | Backtest và lệnh phát hành |
| E | [E-tu-dong.md](E-tu-dong.md) | R1 | A, B, D | Job hằng ngày với DB tạm, sao lưu dự báo, CI |
| F | [F-api.md](F-api.md) | R1 | A, D | API công khai |
| G | [G-web.md](G-web.md) | R1 | D, E, F | Trang công khai trên máy |
| M | [M-bao-mat.md](M-bao-mat.md) | R1, R3 | E, G, K | Báo cáo bảo mật, hai lượt |
| H | [H-phat-hanh.md](H-phat-hanh.md) | R1 | E, M | Link chạy thật |
| I | [I-tai-khoan.md](I-tai-khoan.md) | R2 | H | Đăng nhập Google, trang tài khoản |
| J | [J-canh-bao.md](J-canh-bao.md) | R2 | I | Cảnh báo ngưỡng trên web |
| K | [K-quan-tri.md](K-quan-tri.md) | R3 | D, F, I, J | Trang quản trị |
| L | [L-hoi-dap-ai.md](L-hoi-dap-ai.md) | R4 | H | Spec cho hỏi đáp AI |

## Mốc

| Mốc | Xong khi |
| --- | --- |
| 1. Có dữ liệu | B4 xong |
| 2. Một lệnh ra dự báo 3 ngày | D3 xong |
| 3. Bắt đầu đếm 30 ngày của SC2 | E4 và E5 xong |
| 4. Kiểm thử bảo mật lượt 1 | M7 xong |
| 5. **Xong R1, nộp CV được** | H4 xong |
| 6. Tổng kết số thật | H5 xong |
| 7. Xong R2 | J3 và J4 xong |
| 8. Xong R3 | K1 đến K11 xong, rồi M16 |
| 9. R4 | L1 được duyệt |
