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
        <div className="mx-auto flex max-w-[90rem] flex-col gap-4 px-3 pb-10 md:gap-5 md:px-6 md:pb-12 xl:gap-[22px] xl:px-8 xl:pb-14">
          <SixLevelKey />
          <SiteFooter accuracyText={accuracyLine(scores.live)} />
        </div>
      </main>
    </>
  );
}
