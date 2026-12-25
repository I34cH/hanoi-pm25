import { getHistory, getLatest, getScores } from "@/lib/api";
import { accuracyLine, issuedAt } from "@/lib/forecast";

// Khung tạm để thử đường dữ liệu. Giao diện thật thay vào đây.
export default async function Home() {
  const [latest, history, scores] = await Promise.all([getLatest(), getHistory(), getScores()]);
  return (
    <main>
      <h1>Dự báo PM2.5 Hà Nội</h1>
      {latest ? (
        <>
          <p>Phát hành lúc {issuedAt(latest.created_at)}</p>
          <ul>
            {latest.days.map((d) => (
              <li key={d.date}>
                {d.date}: {Math.round(d.pm25)} µg/m³, {d.level}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>Chưa có dự báo.</p>
      )}
      <p>{history.length} ngày số đo.</p>
      <p>{accuracyLine(scores.live)}</p>
    </main>
  );
}
