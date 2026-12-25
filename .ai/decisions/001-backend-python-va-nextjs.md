# 001: Một backend Python chia theo nghiệp vụ, web bằng Next.js

## Bối cảnh

Cần lấy dữ liệu, chạy mô hình, mở API và làm web. Dự án muốn thể hiện cả khoa học dữ liệu lẫn web.

## Chọn

Một ứng dụng Python chia thư mục theo nghiệp vụ (`ingest`, `forecast`, `api`), PostgreSQL, FastAPI, và Next.js.

## Đã cân nhắc

Next.js đọc thẳng Postgres; Streamlit. Lý do bỏ ở [spec 01](../../docs/spec/01-kien-truc.md).

## Hệ quả

Các phần Python dùng chung cấu hình và kết nối DB. Phải deploy web và API riêng.
