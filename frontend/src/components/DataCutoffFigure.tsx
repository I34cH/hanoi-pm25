/** Hình minh họa duy nhất trên trang Phương pháp: mô hình được nhìn thấy gì lúc 06:17 sáng. */
export function DataCutoffFigure() {
  return (
    <figure className="m-0 border-t-[3px] border-accent bg-panel p-4 md:p-5">
      <figcaption className="mb-3 text-base font-bold text-ink">
        Lúc 06:17 sáng, mô hình được thấy gì?
      </figcaption>

      <svg
        viewBox="0 0 420 215"
        role="img"
        aria-label="Sơ đồ ranh giới thời gian lúc 06:17 sáng: bên trái mốc phát hành chỉ có số đo thật tới hết hôm qua; bên phải mốc phát hành cho hôm nay, ngày mai và ngày kia chỉ có dự báo thời tiết."
        className="block h-auto w-full"
      >
        {/* Vùng quá khứ */}
        <rect x="4" y="34" width="194" height="148" rx="4" fill="#1b2835" />
        <text x="16" y="56" fontSize="14" fontWeight="700" fill="#ffffff">
          Đã qua (tới hết hôm qua)
        </text>

        <rect x="16" y="70" width="170" height="32" rx="3" fill="#2d3e4f" stroke="rgba(255,255,255,0.22)" />
        <text x="26" y="91" fontSize="14" fill="#e2ecf5">
          Số đo PM2.5 thật
        </text>

        <rect x="16" y="110" width="170" height="58" rx="3" fill="#2d3e4f" stroke="rgba(255,255,255,0.22)" />
        <text x="26" y="131" fontSize="14" fill="#e2ecf5">
          Hôm qua, hôm kia,
        </text>
        <text x="26" y="151" fontSize="14" fill="#e2ecf5">
          tối qua và TB 7 ngày
        </text>

        {/* Vùng tương lai */}
        <rect x="218" y="34" width="198" height="148" rx="4" fill="#1b2835" />
        <text x="230" y="56" fontSize="14" fontWeight="700" fill="#b8dc3c">
          Hôm nay · Mai · Kia
        </text>

        <rect x="230" y="70" width="174" height="52" rx="3" fill="#2d3e4f" stroke="rgba(184,220,60,0.45)" />
        <text x="240" y="91" fontSize="14" fill="#ffffff">
          Chỉ có dự báo thời tiết
        </text>
        <text x="240" y="111" fontSize="14" fill="#c3d2e0">
          nhiệt, ẩm, gió, mưa, áp
        </text>

        <rect x="230" y="132" width="174" height="36" rx="3" fill="rgba(184,220,60,0.16)" stroke="#b8dc3c" />
        <text x="240" y="155" fontSize="14" fontWeight="700" fill="#ffffff">
          Ra 3 mốc dự báo PM2.5
        </text>

        {/* Đường ranh giới phát hành 06:17 */}
        <line
          x1="208"
          y1="24"
          x2="208"
          y2="192"
          stroke="#b8dc3c"
          strokeWidth="2.5"
          strokeDasharray="5 4"
        />
        <text x="208" y="16" textAnchor="middle" fontSize="14" fontWeight="700" fill="#b8dc3c">
          Mốc 06:17 sáng
        </text>
        <text x="208" y="209" textAnchor="middle" fontSize="14" fill="#c3d2e0">
          Không dùng số đo sau mốc này
        </text>
      </svg>

      <p className="mt-3 mb-0 text-sm leading-relaxed text-ink-3">
        Khi thử trên dữ liệu quá khứ cũng áp đúng ranh giới này: mỗi tháng chỉ học lại từ dữ liệu
        trước tháng đó.
      </p>
    </figure>
  );
}
