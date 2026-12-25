# Thư mục .ai

Nội dung chung cho mọi agent. [AGENTS.md](../AGENTS.md) chỉ ra khi nào đọc file nào.

| Thư mục | Nội dung |
| --- | --- |
| [rules](rules/) | Luật riêng theo từng phần code |
| [workflows](workflows/) | Các bước: task mới, sửa lỗi, phát hành |
| [contracts](contracts/) | Mẫu giao việc, bàn giao, lỗi review |
| [decisions](decisions/) | Các quyết định kiến trúc ngắn |

## Phần cố ý không có

| Phần thường gặp | Nội dung nằm ở |
| --- | --- |
| context | [docs/prd](../docs/prd/), [docs/spec](../docs/spec/) |
| tasks | [docs/tasks](../docs/tasks/README.md) |
| skills | Đã cài sẵn trên máy |
| state, reports | [TIEN-DO.md](../docs/tasks/TIEN-DO.md) và Pull Request |

File vai trong `.claude/agents` chỉ mô tả việc và phạm vi. Nó không tự chặn quyền: giới hạn `tools` không ngăn
được lệnh ghi qua Bash. Vẫn phải đọc diff.
