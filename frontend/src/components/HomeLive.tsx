"use client";

import { useSyncExternalStore } from "react";
import type { HistoryDay, Latest } from "@/lib/api";
import { addDays, hanoiMinute, homeView, yesterdayLine } from "@/lib/forecast";
import { HeroOpening } from "@/components/HeroOpening";
import { ThreeDayPanel } from "@/components/ThreeDayPanel";
import { HistoryChart } from "@/components/HistoryChart";

export type HomeLiveProps = {
  latest: Latest | null;
  history: HistoryDay[];
};

function subscribeClock(onStoreChange: () => void): () => void {
  const interval = window.setInterval(onStoreChange, 60_000);
  function onVisibility() {
    if (document.visibilityState === "visible") onStoreChange();
  }
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    window.clearInterval(interval);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

function getClientMinute(): string {
  return hanoiMinute(new Date());
}

export function HomeLive({ latest, history }: HomeLiveProps) {
  // Lúc dựng trang thì coi như đúng ngày phát hành, hoặc ngày ngay sau số đo cuối cùng.
  const lastMeasured = history.at(-1)?.date ?? "2026-01-01";
  const serverMinute = `${latest?.issued_on ?? addDays(lastMeasured, 1)}T12:00`;
  const minute = useSyncExternalStore(
    subscribeClock,
    getClientMinute,
    () => serverMinute,
  );

  const view = latest ? homeView(latest, history, minute) : null;
  const slots = view ? view.slots : [];
  const today = view ? view.today : minute.slice(0, 10);
  const yesterday = yesterdayLine(history, today);

  return (
    <>
      <HeroOpening
        notice={view?.notice ?? null}
        todayDay={slots[0]?.day ?? null}
        hasLatest={latest !== null}
        hasSlots={slots.length > 0}
        station={latest?.station ?? null}
        createdAt={latest?.created_at ?? null}
      />

      <div className="mx-auto flex max-w-[90rem] flex-col gap-4 px-3 pb-4 md:gap-5 md:px-6 md:pb-5 xl:gap-[22px] xl:px-8">
        {slots.length > 0 && <ThreeDayPanel slots={slots} />}

        <div className={slots.length === 0 ? "pt-4 md:pt-5" : undefined}>
          <HistoryChart
            history={history}
            slots={slots}
            yesterdayText={yesterday}
          />
        </div>
      </div>
    </>
  );
}
