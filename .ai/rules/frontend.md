# Luật frontend

- Nhìn theo giao diện mẫu trong [docs/ui](../../docs/ui/index.html), xem thêm [NOTES.md](../../docs/ui/NOTES.md).
- Phải làm đủ các trạng thái và yêu cầu truy cập (bàn phím, 360 px, tương phản, bảng số đi kèm biểu đồ) ở
  [spec 07](../../docs/spec/07-giao-dien.md).
- Chữ trên trang là tiếng Việt đời thường.
- Không để bí mật trong biến `NEXT_PUBLIC_*`.
- Trang công khai dựng sẵn, không gọi API lúc khách mở.
- Trình duyệt gọi `/api/...` cùng tên miền, Next.js chuyển tiếp. Không bật CORS.
- Không dùng `dangerouslySetInnerHTML`.
