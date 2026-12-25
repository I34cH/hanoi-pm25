# Hanoi PM2.5 Forecast

Mỗi sáng dự báo bụi mịn PM2.5 ở Hà Nội cho 3 ngày, từ số đo của trạm (OpenAQ) và dự báo thời tiết
(Open-Meteo), rồi công khai dự báo cạnh số đo thật.

> Trạng thái: đang xây R1, chưa deploy. Xem [tiến độ](docs/tasks/TIEN-DO.md).

Tài liệu:
- [docs/prd](docs/prd/01-tong-quan.md): làm gì, cho ai, phân quyền
- [docs/spec](docs/spec/01-kien-truc.md): làm thế nào, gồm [bảo mật](docs/spec/10-bao-mat.md)
- [docs/tasks](docs/tasks/README.md): việc cần làm, theo thứ tự
- [docs/ui](docs/ui/index.html): giao diện mẫu
- [CONTRIBUTING](CONTRIBUTING.md): nhánh và Pull Request
- [AGENTS.md](AGENTS.md): hướng dẫn cho AI agent

## Luồng dữ liệu

```text
GitHub Actions (hằng ngày): OpenAQ + Open-Meteo ─> ingest ─> forecast ─> PostgreSQL
Người xem: Next.js ─> FastAPI ─> PostgreSQL
```

## Cấu trúc thư mục

```text
project_1/
├── .ai/                  # luật và quy trình cho agent
├── .env.example          # mẫu; .env thật không commit
├── compose.yaml          # PostgreSQL chạy local
├── backend/
│   ├── app/              # ingest, forecast, api
│   └── tests/
├── database/migrations/  # schema bằng SQL thuần
├── frontend/src/         # giao diện Next.js
├── notebooks/            # khám phá dữ liệu; không chứa code chạy thật
└── docs/                 # prd, spec, tasks, ui
```

## Công nghệ

| Phần | Công nghệ |
| --- | --- |
| Ngôn ngữ | Python 3.13, Node.js >= 20.9 |
| Dữ liệu, mô hình | pandas, requests, scikit-learn |
| Database | PostgreSQL 16 (Docker Compose), psycopg 3, SQL thuần |
| Backend, frontend | FastAPI, Uvicorn; Next.js, TypeScript, Tailwind CSS |
| Đăng nhập (R2) | Supabase Auth, chỉ Google |
| Chạy tự động, kiểm thử | GitHub Actions, pytest |
| Deploy (dự kiến) | Vercel, Supabase |

## Cài đặt

Lệnh viết cho Git Bash trên Windows, chạy ở gốc dự án.

1. Copy `.env.example` thành `.env`, điền `OPENAQ_API_KEY`, đặt `POSTGRES_PASSWORD` và sửa mật khẩu trong
   `DATABASE_URL` cho trùng.
2. Bật DB: `docker compose up -d --wait`
3. Tạo venv và cài thư viện:
   ```sh
   python -m venv .venv
   .venv/Scripts/python -m pip install -r backend/requirements-pipeline.txt
   ```
4. Chạy migration (một lần), bằng lệnh ở đầu [001_init.sql](database/migrations/001_init.sql).
5. Nạp lịch sử và chạy test:
   ```sh
   cd backend
   ../.venv/Scripts/python -m app.ingest --backfill
   ../.venv/Scripts/python -m pytest -q
   ```
