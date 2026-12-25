# Luật backend

- Mọi phép tính đọc số đo qua `db.usable_measurements`, không tự truy vấn `app.measurements`.
- Lưu và truyền thời gian theo UTC. "Ngày" là ngày theo `config.HANOI`; 17:00 UTC đã sang ngày hôm sau.
- So ngưỡng bằng `aqi.exceeds` (`app/api/aqi.py`), không so trực tiếp µg/m³.
- SQL luôn truyền tham số. Không ghép chuỗi; tên bảng, tên DB thì dùng `psycopg.sql`.
- Đọc cấu hình qua `config.env`, kết nối DB qua `db.connect`.
- Gọi nguồn ngoài qua `ingest/http.py`. Lỗi và log không chứa khóa hay chuỗi kết nối.
- Lấy đủ dữ liệu từ mọi nguồn rồi mới ghi, trong một transaction.
- Ghi `forecasts` chỉ bằng `ON CONFLICT DO NOTHING`.
- Backtest và chạy thật dùng cùng một hàm tạo đặc trưng.
- API không dùng pandas, scikit-learn: `requirements.txt` không có hai thư viện này.
