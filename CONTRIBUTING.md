# Quy trình làm việc trên GitHub

```text
main ──────────────────●──────────> bản đã phát hành (nhánh mặc định)
                      /
dev  ──●────●────●───●────────────> nơi gộp các task
        \  /      \ /
       d1-dac-trung  b2-open-meteo   mỗi task một nhánh, xong thì xóa
```

## Mỗi task

1. Tạo nhánh từ `dev`, đặt tên theo mã task: `d1-dac-trung`, `g3-trang-chu`.
2. Commit nhỏ, nói rõ làm gì: `feat(forecast): thêm đặc trưng gió`. Loại: `feat`, `fix`, `test`, `docs`, `chore`.
3. Mở Pull Request vào `dev`: ghi mã task, đã làm gì, đã thử gì. Thay đổi giao diện thì kèm ảnh.
4. CI xanh và đã đọc lại diff thì gộp bằng **Squash and merge**. Xóa nhánh.

## Phát hành

Khi một tính năng đã ổn trên `dev`, mở Pull Request `dev` vào `main`. Gộp bằng **merge commit**, không squash, để
hai nhánh không lệch nhau. Sau đó gắn tag ở `main`: `v1.0` cho R1, `v2.0` cho R2, `v3.0` cho R3.

## Hotfix

1. Tạo nhánh từ `main`.
2. Mở Pull Request vào `main`.
3. Gộp xong thì đưa `main` về `dev` bằng Pull Request, dùng merge commit.

## Luật của `main` và `dev`

Bật trong phần cài đặt của repo: bắt buộc qua Pull Request, CI phải xanh, cấm force push. Không bắt buộc người khác
duyệt, vì chỉ có một người làm. Cho phép cả squash và merge commit.

## Job theo lịch

Lịch của GitHub Actions chỉ chạy ở nhánh mặc định. Vì vậy `main` là nhánh mặc định và job hằng ngày chạy code đã
phát hành.

Thay đổi job trên `dev` thì thử bằng nút chạy tay, chọn nhánh `dev`. Nút này chỉ hiện khi file workflow đã có ở
`main`. Lần chạy thử **không được ghi vào `forecast-log`**: bước ghi chỉ chạy trên `main`.

`forecast-log` và `web-data` là nhánh dữ liệu do job tự ghi. Không gộp vào `main` hay `dev`, không sửa tay.

## Làm song song

Làm song song nhiều việc trên phần code chồng nhau thì mỗi việc một worktree:

```sh
git worktree add ../project_1-d1 -b d1-dac-trung dev
git worktree remove ../project_1-d1      # sau khi đã gộp
```

Worktree mới không có `.env` và `.venv`. Người dùng tự chép `.env`. Chỉ chạy `docker compose` ở thư mục chính.
