# SPEC 09: Nguồn tham khảo và điều chưa xác minh

**Dữ liệu và quy định**
- Open-Meteo: [Previous Runs](https://open-meteo.com/en/docs/previous-runs-api), [Air Quality](https://open-meteo.com/en/docs/air-quality-api), [điều khoản](https://open-meteo.com/en/terms)
- OpenAQ: [giới hạn số lần gọi](https://docs.openaq.org/using-the-api/rate-limits)
- [Quyết định 1459/QĐ-TCMT](https://cem.gov.vn/storage/news_file_attach/QD%201459%20TCMT%20ngay%2012.11.2019%20AQI.pdf) về VN_AQI

**Dự báo**
- Hyndman & Athanasopoulos: [phương pháp cơ sở](https://otexts.com/fpp3/simple-methods.html), [đánh giá theo thời gian](https://otexts.com/fpp3/tscv.html)
- [Đánh giá CAMS PM2.5 ở Trung Quốc và Mỹ](https://www.mdpi.com/2072-4292/12/22/3813) (Remote Sensing, 2020): hiệu chỉnh bằng trạm mặt đất giảm đáng kể độ lệch
- [Bản thảo 2026 về dự báo PM2.5](https://bi2air.github.io/pages/research/manuscript-draft-2026.html), chưa bình duyệt: ở mốc 24 giờ, XGBoost có RMSE 19,20 so với 29,01 của cách đoán "giữ nguyên"

**Project và cách viết tài liệu**
- [jimdowling/air_quality](https://github.com/jimdowling/air_quality): dự báo PM2.5 với feature store, GitHub Actions và Streamlit
- [GitHub Spec Kit](https://github.com/github/spec-kit): cách chia yêu cầu, user story và task

**Vận hành**
- [Next.js revalidatePath](https://github.com/vercel/next.js/blob/canary/docs/01-app/03-api-reference/04-functions/revalidatePath.mdx), [lịch GitHub Actions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows), [Render](https://render.com/docs/free)

**Đăng nhập và bảo mật**
- Supabase: [giá](https://supabase.com/pricing), [tạm dừng dự án](https://supabase.com/docs/guides/platform/free-project-pausing), [kết nối](https://supabase.com/docs/guides/database/connecting-to-postgres), [Data API](https://supabase.com/docs/guides/database/hardening-data-api), [phiên](https://supabase.com/docs/guides/auth/sessions), [kiểm thử bảo mật](https://supabase.com/docs/guides/security/security-testing.md)
- Vercel: [mục đích sử dụng hợp lệ](https://vercel.com/docs/limits/fair-use-guidelines), [giới hạn số lần gọi](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting), [log](https://vercel.com/docs/logs/runtime)
- [CSP trong Next.js](https://github.com/vercel/next.js/blob/canary/docs/01-app/02-guides/content-security-policy.mdx), [bảo mật GitHub Actions](https://docs.github.com/en/actions/reference/security/secure-use), [OWASP Top 10:2025](https://top10.owasp.org/2025)

## Chưa xác minh

- Quyết định 1459 còn hiệu lực ở thời điểm hiện tại hay đã có văn bản thay thế.
- Giấy phép dữ liệu trạm: OpenAQ để trống.
- Hai trang Vercel đã đọc không ghi điều kiện phi thương mại hay yêu cầu thẻ cho Hobby. Đọc điều khoản lúc đăng ký.
- FastAPI trên gói Vercel Hobby có giới hạn riêng không.
- Hàm `app.delete_account` có xóa được `auth.users` trên Supabase không.
- Luật giới hạn của Vercel thấy IP thật hay IP trung gian khi web chuyển tiếp sang API.
- Commit vào nhánh `forecast-log` có được tính là hoạt động để lịch GitHub không tự tắt không.
