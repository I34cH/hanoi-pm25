/** Hình minh họa duy nhất trên trang Phương pháp: mô hình được nhìn thấy gì lúc 06:17 sáng. */
export function DataCutoffFigure() {
  return (
    <figure className="m-0 border border-line border-t-[3px] border-t-accent bg-panel p-4 md:p-5">
      <figcaption className="mb-3 text-base font-bold text-ink">
        Lúc 06:17 sáng, mô hình được thấy gì?
      </figcaption>

      <svg
        viewBox="0 0 436 220"
        role="img"
        aria-label="Sơ đồ ranh giới thời gian lúc 06:17 sáng: bên trái mốc phát hành chỉ có số đo thật tới 4 giờ sáng ngày phát hành; bên phải mốc phát hành cho hôm nay và 3 ngày tới chỉ có dự báo thời tiết."
        className="block h-auto w-full"
      >
        {/* Vùng quá khứ */}
        <rect
          x="4"
          y="34"
          width="198"
          height="152"
          rx="4"
          fill="var(--color-panel-2)"
          stroke="var(--color-line)"
        />
        <text x="16" y="56" fontSize="14" fontWeight="700" fill="var(--color-ink)">
          Đã qua (tới 4 giờ sáng)
        </text>

        <rect
          x="16"
          y="70"
          width="174"
          height="32"
          rx="3"
          fill="var(--color-panel)"
          stroke="var(--color-line-strong)"
        />
        <text x="26" y="91" fontSize="14" fill="var(--color-ink-2)">
          Số đo PM2.5 thật
        </text>

        <rect
          x="16"
          y="110"
          width="174"
          height="62"
          rx="3"
          fill="var(--color-panel)"
          stroke="var(--color-line-strong)"
        />
        <text x="26" y="132" fontSize="14" fill="var(--color-ink-2)">
          Hôm qua, hôm kia,
        </text>
        <text x="26" y="152" fontSize="14" fill="var(--color-ink-2)">
          sáng sớm và TB 7 ngày
        </text>

        {/* Vùng tương lai */}
        <rect
          x="226"
          y="34"
          width="206"
          height="152"
          rx="4"
          fill="var(--color-accent-soft)"
          stroke="var(--color-accent)"
        />
        <text x="238" y="56" fontSize="14" fontWeight="700" fill="var(--color-accent-strong)">
          Hôm nay và 3 ngày tới
        </text>

        <rect
          x="238"
          y="70"
          width="182"
          height="54"
          rx="3"
          fill="var(--color-panel)"
          stroke="var(--color-accent)"
        />
        <text x="248" y="92" fontSize="14" fill="var(--color-ink)">
          Chỉ có dự báo thời tiết
        </text>
        <text x="248" y="112" fontSize="14" fill="var(--color-ink-3)">
          nhiệt, ẩm, gió, mưa, áp
        </text>

        <rect
          x="238"
          y="134"
          width="182"
          height="38"
          rx="3"
          fill="var(--color-accent)"
        />
        <text x="248" y="158" fontSize="14" fontWeight="700" fill="var(--color-photo-ink)">
          Ra 4 mốc dự báo PM2.5
        </text>

        {/* Đường ranh giới phát hành 06:17 */}
        <line
          x1="214"
          y1="24"
          x2="214"
          y2="196"
          stroke="var(--color-accent-strong)"
          strokeWidth="2.5"
          strokeDasharray="5 4"
        />
        <text x="214" y="16" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--color-accent-strong)">
          Mốc 06:17 sáng
        </text>
        <text x="214" y="213" textAnchor="middle" fontSize="14" fill="var(--color-ink-3)">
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
