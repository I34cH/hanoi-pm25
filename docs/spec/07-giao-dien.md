# SPEC 07: Giao diện

Người dùng: [PRD 02](../prd/02-nguoi-dung.md). Quyền: [PRD 03](../prd/03-phan-quyen.md).

## Học gì từ các trang khác

Khảo sát ngày 2026-12-25 bằng cách đọc nội dung chữ của trang, **chưa đánh giá màu sắc và bố cục nhìn thấy**.

| Thấy ở đâu | Áp dụng |
| --- | --- |
| [Cổng Hà Nội](https://moitruongthudo.vn/): một thẻ có số, chữ, icon và khuyến cáo | Thẻ dự báo trả lời ngay, không cần giải thích thang đo trước |
| [London Air](https://www.londonair.org.uk/LondonAir/Forecast/): ghi đơn vị và giờ phát hành dự báo | Giờ phát hành và tên trạm nằm cạnh dự báo |
| [aqicn](https://aqicn.org/forecast/hanoi/): so dự báo với số đo 30 ngày | Đặt ngay trang chủ, thêm sai số bằng µg/m³ |
| [EnviroFlash](https://www.enviroflash.info/signup.cfm): cho chọn ngưỡng | Trang tài khoản |
| [Open-Meteo](https://open-meteo.com/en/docs/air-quality-api): xem và tải dữ liệu, ghi nguồn | Trang dữ liệu |
| [GitHub Status](https://www.githubstatus.com/): trạng thái bằng chữ theo từng thành phần | Trang quản trị |

| Tránh | Vì |
| --- | --- |
| Quảng cáo, banner đứng trước số đo ([IQAir](https://www.iqair.com/vietnam/hanoi)) | Người dùng điện thoại phải cuộn mới thấy câu trả lời |
| Dự báo chỉ là ảnh ([aqicn](https://aqicn.org/city/hanoi/)) | Trình đọc màn hình không đọc được |
| Trộn US AQI với VN_AQI | Cùng nồng độ ra hai mức khác nhau. Trang này chỉ dùng µg/m³ và VN_AQI |
| Mở ra thấy "không có dữ liệu" ([AirNow](https://www.airnow.gov/?city=Hanoi&country=VNM)) | Phải hiện bản gần nhất kèm ngày |

Không trang nào trong số đã đọc cho thấy khoảng bất định của dự báo. Đây là điểm trang này làm khác.

## Sơ đồ trang

```text
Khách        /  ·  /du-lieu  ·  /phuong-phap                              R1
Thành viên   + /tai-khoan                                                 R2
Quản trị     + /quan-tri  ·  /quan-tri/du-lieu  ·  /quan-tri/nguoi-dung
               ·  /quan-tri/nhat-ky                                       R3
```

## Cùng một sản phẩm, bốn cách trình bày

| | Người dân `/` | Người xem dữ liệu `/du-lieu` | Thành viên `/tai-khoan` | Quản trị `/quan-tri` |
| --- | --- | --- | --- | --- |
| Thiết bị chính | Điện thoại | Máy tính | Điện thoại | Máy tính |
| Mật độ | Thưa, chữ to | Dày vừa | Một form ngắn | Dày, bảng |
| Thứ đầu tiên thấy | Dự báo hôm nay | Sai số so với cách đoán đơn giản | Đang đặt ngưỡng nào | Sáng nay có phát hành chưa |
| Điều hướng | Thanh trên | Thanh trên | Thanh trên | Thanh bên |
| Ngôn ngữ | Đời thường | Có MAE, giải thích lần đầu | Đời thường | Kỹ thuật |
| Hành động chính | Không có, chỉ đọc | Tải CSV | Lưu ngưỡng | Loại số đo lỗi |

Trang chủ của thành viên **giống hệt** khách, thêm một dòng dưới dự báo: "Ngưỡng của bạn là 50. Ngày mai dự
báo vượt." Quản trị thấy thêm liên kết "Quản trị" trên thanh trên.

## Từng trang

**`/`** theo thứ tự: số **đo được** của hôm nay cùng ảnh Hà Nội (mức, µg/m³, AQI, tính tới mấy giờ, dự kiến cả ngày, câu sức khỏe lấy từ
[SPEC 04](04-mo-hinh.md), trạm và giờ phát hành) → 3 ngày tới, không gồm hôm nay, mỗi ngày một hàng với thanh dao động trên cùng thang đo → "Hôm qua: báo trước
một ngày là X, đo được Y" → biểu đồ 30 ngày, cùng mốc báo trước một ngày → sai số rút gọn kèm liên kết sang `/du-lieu` → nguồn.
"Có thể lên mức Kém" hiện khi cận trên vượt 50.

Hướng hình ảnh (cập nhật 2026-12-26): nền sáng trung tính hơi lạnh (`#f2f5f8` / `#ffffff`), chữ gần đen, một màu nhấn xanh trời ban ngày (`#0369a1`), ảnh Hồ Tây – Hà Nội ban ngày đặt cạnh số đo thật hôm nay, thanh dao động 3 ngày tới trên cùng thang đo, chữ Public Sans.

**`/du-lieu`**: bảng sai số theo mốc ngày (chạy thật và backtest tách riêng, ghi số ngày) → số ngày ô nhiễm bắt
được, bỏ sót, báo thừa → biểu đồ chọn mốc ngày và khoảng thời gian → bảng → tải CSV → số giờ đo bị loại và lý do.

**`/phuong-phap`**: bài đọc một cột: nguồn, mô hình, cách tránh lộ tương lai, cách chấm, hạn chế.

**`/tai-khoan`**: email → 3 ngưỡng hoặc không đặt → báo sớm (nói rõ báo thừa nhiều hơn) → Lưu → những ngày vượt ngưỡng
trong 30 ngày qua → vùng riêng cuối trang: đăng xuất, xóa tài khoản. Ghi rõ cảnh báo chỉ hiện khi mở web.

**`/quan-tri`**: một câu kết luận ("Đã phát hành lúc 06:21" hoặc "CHƯA phát hành hôm nay: thiếu dữ liệu hôm
qua") → các bước của lần chạy gần nhất → dữ liệu trạm mới nhất cách đây bao lâu → 14 lần chạy gần nhất.

**`/quan-tri/du-lieu`**: biểu đồ theo giờ, chọn khoảng, nhập lý do (nhắc rằng lý do hiện công khai, không ghi thông tin cá nhân), xem trước
ảnh hưởng, xác nhận. Danh sách
khoảng đã loại kèm nút khôi phục.

**`/quan-tri/nguoi-dung`**: tìm, bảng (email, quyền, trạng thái, ngày tạo), khóa, đổi quyền. Nút bị vô hiệu ở quản
trị viên cuối cùng kèm giải thích.

**`/quan-tri/nhat-ky`**: bảng chỉ đọc, gồm thao tác quản trị và những lần bị từ chối quyền.

## Trạng thái phải thiết kế

| Trạng thái | Hiện gì |
| --- | --- |
| Dự báo cũ | Dải thông báo phía trên, ghi ngày phát hành và lý do nếu biết. Bỏ ngày đã qua, câu trả lời chính là dự báo cho **hôm nay** trong bản cũ. Trước 09:00 chỉ báo "thường có sau 06:17", chưa coi là sự cố |
| Chưa có số đo hôm nay | Số lớn là dự báo cả ngày, ghi rõ là dự báo |
| Bản gần nhất đã quá 4 ngày | Nói rõ không còn dùng được, không hiện số dự báo |
| Thiếu một mốc | Ngày đó ghi "Chưa có dự báo cho ngày này" |
| Chưa từng có dự báo | Giải thích và giờ phát hành kế tiếp |
| Trạm mất dữ liệu | Đường biểu đồ đứt đoạn, bảng ghi "không có số đo" |
| Chạy thật dưới 14 ngày | "Mới có N ngày, chưa đủ dữ liệu để kết luận" |
| API đang thức (trang cần đăng nhập) | "Đang khởi động, có thể mất khoảng 1 phút", tự thử lại |
| Chưa đăng nhập vào `/tai-khoan` | Giải thích lợi ích và nút đăng nhập Google |
| Không đủ quyền vào `/quan-tri` | "Bạn không có quyền xem trang này" và đường về trang chủ |
| Tài khoản bị khóa | "Tài khoản này đã bị khóa." Vẫn xem được mọi trang công khai |
| Hết phiên khi đang lưu | Giữ nguyên lựa chọn, mời đăng nhập lại |

## Yêu cầu

- **FR15** Trang `/` theo mô tả trên, dựng sẵn.
- **FR16** Trang `/phuong-phap`, có ghi nguồn OpenAQ, Open-Meteo và CAMS.
- **FR17** Báo dữ liệu cũ khi `issued_on` khác hôm nay. So sánh ngay trên trình duyệt, vì trang được dựng sẵn.
- **FR18** Trang công khai chỉ dựng lại khi `POST /revalidate` nhận đúng mã bí mật; sai mã trả 401.
- **FR19** Dùng được bằng bàn phím và trên màn hình rộng 360 px. Biểu đồ có bảng số đi kèm.
- **FR38** Trang `/du-lieu` theo mô tả trên, dựng sẵn.
- **FR39** Không dùng màu của mức làm màu chữ: vàng 255,255,0 trên nền trắng không đọc được. Màu nằm trong ô
  riêng, luôn đi cùng chữ. Tương phản chữ đạt WCAG AA.
- **FR40** Trang chủ của thành viên thêm dòng so với ngưỡng, tải sau, không làm xê dịch bố cục.
- **FR41** Thao tác khó đảo ngược (xóa tài khoản, loại số đo, khóa, đổi quyền) có bước xác nhận nói rõ hậu quả.
- **FR42** Bố cục quản trị tách riêng. Vào thẳng đường dẫn khi không đủ quyền thì thấy trang từ chối.
