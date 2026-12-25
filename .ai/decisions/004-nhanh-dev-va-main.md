# 004: Nhánh dev và main

## Bối cảnh

Nhiều agent làm song song. Người dùng muốn `main` chỉ chứa bản đã phát hành.

## Chọn

Nhánh task gộp vào `dev`, tính năng ổn thì gộp `dev` vào `main`. Cách làm ở [CONTRIBUTING](../../CONTRIBUTING.md).

## Đã cân nhắc

Chỉ có `main` và nhánh task.

## Hệ quả

Thêm một lần gộp. `main` vẫn là nhánh mặc định, nên job theo lịch chạy code đã phát hành.
