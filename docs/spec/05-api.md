# SPEC 05: API

Mọi đường dẫn đi qua Next.js dưới `/api`. Lỗi trả `{"detail": "..."}` bằng tiếng Việt.

## Công khai (R1)

- **FR10** `GET /health` trả 200 khi kết nối được DB, 503 khi không.
- **FR11** `GET /api/forecast/latest`; chưa có dự báo nào thì trả 404.
- **FR12** `GET /api/history?days=30`, `days` từ 1 đến 365, ngoài khoảng trả 422.
- **FR13** `GET /api/scores` trả `backtest` và `live` tách riêng. `live` chỉ tính những ngày có đủ cả ba
  loại dự báo và có số đo hợp lệ. Trả kèm số giờ đo bị loại.
- **FR14** `live` chỉ tính dự báo có `created_at` trước 12:00 trưa ngày T.
- **FR20** `GET /api/export.csv?from=&to=` trả số đo theo giờ hoặc dự báo (`kind=measurements|forecasts`),
  tối đa 366 ngày một lần. Số đo bị loại vẫn có, kèm lý do.

`GET /api/forecast/latest` (số minh họa):

```json
{
  "issued_on": "2027-01-10",
  "created_at": "2027-01-09T23:21:04Z",
  "station": "Công viên Nhân Chính - Khuất Duy Tiến",
  "today": {"date": "2027-01-10", "measured": 41.3, "hours": 14, "until": 14, "aqi": 83, "level": "Trung bình"},
  "days": [
    {"date": "2027-01-10", "horizon": 1, "pm25": 46.2, "lo80": 34.0, "hi80": 61.5,
     "aqi": 92, "level": "Trung bình", "may_exceed_50": true}
  ]
}
```

`today` là trung bình những giờ đã đo của hôm nay (giờ Hà Nội), tính tới `until` giờ; `null` khi chưa có giờ nào. AQI ở đây tính từ trung bình
chưa đủ ngày, nên trang phải ghi rõ "tới mấy giờ". `days` có bốn mốc: hôm nay và ba ngày tới.

`GET /api/history?days=30`: mỗi ngày một dòng, đủ bốn mốc, không có thì `null`:

```json
{"days": [{"date": "2027-01-09", "measured": 47.1, "valid_hours": 24, "excluded_hours": 0,
  "forecasts": {"1": {"ridge": 49.0, "lo80": 36.2, "hi80": 65.8, "persistence": 55.3, "cams": 71.4},
                "2": {"ridge": 52.0, "lo80": 36.0, "hi80": 74.9, "persistence": 60.1, "cams": 68.0},
                "3": null, "4": null}}]}
```

`GET /api/scores`: `live` có thêm `cams`, `backtest` không có:

```json
{"live": {"from": "2026-12-30", "horizons": {"1": {"days": 12, "models": {
   "ridge": {"mae": 0, "bias": 0, "over50_hit": 0, "over50_missed": 0, "over50_false": 0}}}}},
 "backtest": {"from": "2026-03-01", "to": "2026-12-24", "horizons": {}},
 "excluded": [{"reason": "Số đo đứng yên", "source": "auto", "hours": 0}]}
```

Chi tiết đã chốt của API công khai:

- `/health` trả `{"status": "ok"}`. Thân yêu cầu trên 10 KB trả 413. Chỉ `APP_ENV=dev` mới mở `/docs`, `/redoc`,
  `/openapi.json`. Tham số lạ trả 422.
- `history` gồm `days` ngày lịch liên tiếp, tăng dần, kết thúc ở hôm qua (giờ Hà Nội).
- `scores.live` chỉ chấm ngày đích trước hôm nay. `from` là ngày đích đầu tiên có đủ ba loại dự báo, `null` nếu chưa
  có; `excluded` đếm từ ngày đó đến hết hôm qua. Mốc chưa có ngày nào thì `days` là 0, `mae` và `bias` là `null`.
- `export.csv`: thiếu `kind` thì là `measurements`; `from`, `to` tính cả hai đầu, theo ngày Hà Nội (với dự báo là
  ngày đích). UTF-8 có BOM, ba dòng `#` ghi đơn vị, múi giờ, nguồn, rồi đến dòng tiêu đề. Giờ ghi kèm `+07:00`.

## Tài khoản (R2)

Đăng nhập và đăng xuất do Supabase xử lý, FastAPI không có endpoint cho việc đó.

| Đường dẫn | Quyền | Việc |
| --- | --- | --- |
| `POST /api/me` | Token hợp lệ | Tạo dòng `users` nếu chưa có. Gọi lại nhiều lần không sao |
| `GET /api/me` | Thành viên | Email và quyền |
| `DELETE /api/me` | Thành viên | Xóa tài khoản |
| `GET, PUT, DELETE /api/me/alert` | Thành viên | Xem, đặt, bỏ ngưỡng |
| `GET /api/me/alert/history` | Thành viên | Ngày vượt ngưỡng trong 30 ngày qua, kèm số đo |

## Quản trị (R3)

| Đường dẫn | Việc |
| --- | --- |
| `GET /api/admin/status` | Lần chạy gần nhất từng bước, độ trễ trạm, 14 lần chạy gần nhất |
| `GET /api/admin/measurements?from=&to=` | Số đo theo giờ kèm trạng thái loại |
| `POST /api/admin/exclusions/preview` | Số giờ và số ngày sẽ bị ảnh hưởng, không ghi gì |
| `POST /api/admin/exclusions` | Loại một khoảng giờ, `reason` bắt buộc |
| `POST /api/admin/exclusions/restore` | Khôi phục một khoảng giờ |
| `GET /api/admin/users?q=&page=1` | Email, quyền, trạng thái, ngày tạo. **Không trả ngưỡng cảnh báo** |
| `PATCH /api/admin/users/{id}` | Khóa, mở khóa, đổi quyền |
| `GET /api/admin/audit?page=1` | Nhật ký, mới nhất trước |

Mã lỗi: chưa đăng nhập **401**, không đủ quyền hoặc tài khoản bị khóa **403**, sai dữ liệu **422**, vi phạm quy tắc "quản trị viên
cuối cùng" **409**.

"Ngày bị ảnh hưởng" trong bản xem trước là ngày có trung bình thay đổi hoặc từ hợp lệ thành không hợp lệ.

`GET /api/forecast/latest` chỉ trả những mốc có `ridge`. Mốc thiếu thì thẻ ghi "Chưa có dự báo cho ngày này".
`excluded` trong `/api/scores` tính trong đúng khoảng thời gian của phần `live`.

`GET /api/me/alert/history` (số minh họa):

```json
{"threshold": 50, "early_warning": false,
 "days": [{"date": "2027-01-09", "forecast": 52.0, "hi80": 74.9, "measured": 47.1, "exceeded": false}]}
```

`measured` và `exceeded` là `null` khi ngày đó không có số đo hợp lệ.

Chi tiết đã chốt của API tài khoản và quản trị:

- Mọi phản hồi thành công có `Cache-Control: no-store`. Chưa đặt `SUPABASE_URL`, hoặc không tải được khóa công khai, thì trả 503.
- Token đúng nhưng chưa có tài khoản (hoặc tài khoản đã xóa) trả 401. `POST /api/me` cập nhật email nếu người dùng đã đổi
  email Google.
- `PUT /api/me/alert` thay cả thiết lập; không gửi `early_warning` nghĩa là tắt. `history` xếp ngày mới nhất trước.
- `users` và `audit` trả `{"total", "items"}`, 50 dòng mỗi trang. `PATCH users/{id}` nhận `role`, `locked`, ít nhất một mục;
  không đổi gì thì không ghi nhật ký.
- Khoảng giờ dạng `{"from", "to"}`: nửa mở `[from, to)`, đúng đầu giờ, có múi giờ, tối đa 366 ngày. `reason` dài 1 đến 200
  ký tự, một dòng.
- `preview` chỉ đếm giờ đang được dùng. `status` tính độ trễ trạm từ giờ đo mới nhất, kể cả giờ đang bị loại.
