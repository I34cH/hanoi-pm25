# Hanoi PM2.5 Forecast

Bụi mịn PM2.5 đo được hôm nay ở Hà Nội và dự báo cho 3 ngày tới, từ số đo của trạm (OpenAQ) và dự báo thời tiết
(Open-Meteo), rồi công khai dự báo cạnh số đo thật.

**Xem trang: https://hanoi-pm25.netlify.app**

Tài liệu:
- [docs/prd](docs/prd/01-tong-quan.md): làm gì, cho ai, phân quyền
- [docs/spec](docs/spec/01-kien-truc.md): làm thế nào, gồm [bảo mật](docs/spec/10-bao-mat.md)
- [CONTRIBUTING](CONTRIBUTING.md): nhánh và Pull Request

## Luồng dữ liệu

```text
GitHub Actions (hằng ngày): OpenAQ + Open-Meteo ─> ingest ─> forecast ─> PostgreSQL
Người xem: Next.js ─> FastAPI ─> PostgreSQL
```

## Cấu trúc thư mục

```text
hanoi-pm25/
├── .env.example          # mẫu; .env thật không commit
├── compose.yaml          # PostgreSQL chạy local
├── backend/
│   ├── app/              # ingest, forecast, api, accounts, admin
│   └── tests/
├── database/             # schema, quyền bằng SQL thuần
├── frontend/src/         # giao diện Next.js
├── notebooks/            # khám phá dữ liệu; không chứa code chạy thật
└── docs/                 # prd (làm gì), spec (làm thế nào)
```

## Công nghệ

| Phần | Công nghệ |
| --- | --- |
| Ngôn ngữ | Python 3.13, Node.js >= 22.18 |
| Dữ liệu, mô hình | pandas, requests, scikit-learn |
| Database | PostgreSQL 16 (Docker Compose), psycopg 3, SQL thuần |
| Backend, frontend | FastAPI, Uvicorn; Next.js, TypeScript, Tailwind CSS |
| Đăng nhập (R2) | Supabase Auth, chỉ Google |
| Chạy tự động, kiểm thử | GitHub Actions, pytest |
| Deploy | Netlify (web), Render (API), Supabase (database, đăng nhập) |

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
4. Tạo bảng và quyền (một lần):
   ```sh
   docker compose exec db sh -c 'for f in /database/local/auth_stub.sql /database/migrations/*.sql /database/roles.sql; do
     psql -U $POSTGRES_USER -d $POSTGRES_DB -v ON_ERROR_STOP=1 -f $f || exit 1; done'
   ```
5. Nạp lịch sử và chạy test:
   ```sh
   cd backend
   ../.venv/Scripts/python -m app.ingest --backfill
   ../.venv/Scripts/python -m pytest -q
   ```
6. Chạy web (cần Node.js 22.18 trở lên). `fake-api.mjs` trả số liệu bịa để làm giao diện; muốn xem số thật thì chạy
   `uvicorn app.main:app` trong `backend/` và đổi `API_URL` sang cổng 8000:
   ```sh
   cd frontend && npm ci
   node fake-api.mjs &
   API_URL=http://127.0.0.1:8001 npm run dev
   ```
