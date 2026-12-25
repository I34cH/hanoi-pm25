# Luật test

- Cần Postgres đang chạy (lệnh ở [AGENTS.md](../../AGENTS.md)).
- Test không gọi mạng thật. Fixture `no_network` chặn `requests.get`; thêm cách gọi mạng mới thì chặn thêm.
- DB test là `<tên DB>_test` trên máy mình, bị xóa và tạo lại mỗi lần chạy. Không nới kiểm tra trong `test_params`.
- Các worktree dùng chung DB test này, nên không chạy test song song.
- Không dùng khóa thật trong test.
- Test đặc trưng phải chứng minh đổi dữ liệu tương lai không làm đổi kết quả.
- Endpoint cần quyền có test từ chối khách; endpoint quản trị thêm test từ chối thành viên.
