# Phát hành: từ dev sang main

Quy tắc nhánh: [CONTRIBUTING](../../CONTRIBUTING.md).

1. Kiểm tra tính năng đã ổn trên `dev`: CI xanh, đã tự dùng thử.
2. Nếu job hằng ngày có đổi, chạy tay trên `dev` trước.
3. Xin người dùng đồng ý phát hành.
4. Mở Pull Request `dev` vào `main`, ghi các task đi kèm và phần chưa kiểm tra.
5. Gộp bằng **merge commit**.
6. Gắn tag trên `main`.
7. Cập nhật [TIEN-DO.md](../../docs/tasks/TIEN-DO.md) trên một nhánh từ `dev`.
