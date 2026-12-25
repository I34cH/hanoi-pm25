# Hướng dẫn cho agent

Trang dự báo PM2.5 Hà Nội: nạp số đo và thời tiết, dự báo 3 ngày, công khai cạnh số đo thật.
Python (ingest, forecast, FastAPI), PostgreSQL, Next.js. Một người làm, có AI agent hỗ trợ.

## Thư mục

| Thư mục | Nội dung |
| --- | --- |
| `backend/app`, `backend/tests` | Code Python và test |
| `database/migrations` | Schema bằng SQL thuần |
| `frontend/src` | Giao diện Next.js |
| `notebooks` | Khám phá dữ liệu |
| `docs/prd`, `docs/spec` | Làm gì và làm thế nào |
| `docs/tasks` | Danh sách task, [tiến độ](docs/tasks/TIEN-DO.md) |
| `docs/ui` | Giao diện mẫu |
| `.ai` | Luật, quy trình, mẫu giao việc, quyết định ([mục lục](.ai/README.md)) |

## Trước khi sửa X, đọc Y

| Việc | Đọc |
| --- | --- |
| Backend | [.ai/rules/backend.md](.ai/rules/backend.md), [spec 01](docs/spec/01-kien-truc.md), spec mà task trỏ tới |
| Database, migration | [.ai/rules/database.md](.ai/rules/database.md), [spec 03](docs/spec/03-database.md) |
| Đặc trưng, mô hình | [.ai/rules/backend.md](.ai/rules/backend.md), [spec 04](docs/spec/04-mo-hinh.md) |
| Giao diện | [.ai/rules/frontend.md](.ai/rules/frontend.md), [spec 07](docs/spec/07-giao-dien.md) |
| Test | [.ai/rules/testing.md](.ai/rules/testing.md) |
| Job, vận hành, bảo mật | [spec 08](docs/spec/08-van-hanh.md), [spec 10](docs/spec/10-bao-mat.md) |
| Task mới | [.ai/workflows/task-moi.md](.ai/workflows/task-moi.md) |
| Sửa lỗi | [.ai/workflows/sua-loi.md](.ai/workflows/sua-loi.md) |
| Phát hành | [.ai/workflows/phat-hanh.md](.ai/workflows/phat-hanh.md) |
| Nhánh, commit, Pull Request | [CONTRIBUTING.md](CONTRIBUTING.md) |

## Lệnh

Chạy trong `backend/`. Venv là `.venv` ở gốc dự án. Bật DB ở gốc: `docker compose up -d --wait`.

| Việc | Lệnh |
| --- | --- |
| Test | `../.venv/Scripts/python -m pytest -q` |
| Nạp dữ liệu (thêm `--backfill` để nạp toàn bộ) | `../.venv/Scripts/python -m app.ingest` |
| Backtest | `../.venv/Scripts/python -m app.forecast.backtest` |
| Phát hành dự báo | `../.venv/Scripts/python -m app.forecast.issue` |

Đổi thư viện: sửa `requirements*.in`, rồi `uv pip compile --universal --generate-hashes X.in -o X.txt`.
Lệnh chạy migration ghi ở đầu [001_init.sql](database/migrations/001_init.sql).

## Luật luôn áp dụng

1. Không đọc, in hay commit `.env` và khóa bí mật.
2. Không sửa dự báo đã phát hành.
3. Đặc trưng không dùng dữ liệu tương lai.
4. Không sửa migration đã chạy ở nơi khác máy mình. Thêm file mới.
5. Chỉ sửa file trong danh sách của task.
6. Không thêm thư viện nếu bản bàn giao không nêu lý do.
7. Không gộp vào `main`, không deploy, không push khi người dùng chưa đồng ý.
8. Không thử tải hay thử bảo mật lên Vercel, OpenAQ, Open-Meteo, Google.
9. Chạy test trước khi báo xong. Nói rõ phần chưa kiểm tra.
10. Spec chưa nói thì chọn cách nhỏ nhất và ghi vào spec.
