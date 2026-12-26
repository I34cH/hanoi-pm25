import { getHistory, getLatest, getScores } from "@/lib/api";
import { accuracyLine } from "@/lib/forecast";
import { SiteHeader } from "@/components/SiteHeader";
import { HomeLive } from "@/components/HomeLive";
import { SixLevelKey } from "@/components/SixLevelKey";
import { SiteFooter } from "@/components/SiteFooter";

export default async function Home() {
  const [latest, history, scores] = await Promise.all([
    getLatest(),
    getHistory(),
    getScores(),
  ]);

  return (
    <>
      <SiteHeader activePath="/" />
      <main id="noi-dung">
        <HomeLive latest={latest} history={history} />
        <div className="mx-auto flex max-w-[90rem] flex-col gap-4 px-3 pb-4 md:gap-5 md:px-6 md:pb-6 xl:gap-6 xl:px-8">
          <SixLevelKey />
          <SiteFooter accuracyText={accuracyLine(scores.live)} />
        </div>
      </main>
    </>
  );
}
