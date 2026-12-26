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
        measured={view?.measured ?? null}
        todayDay={slots[0]?.day ?? null}
        hasLatest={latest !== null}
        hasSlots={slots.length > 0}
        station={latest?.station ?? null}
        createdAt={latest?.created_at ?? null}
      />

      <div className="mx-auto flex max-w-[90rem] flex-col gap-4 px-3 pb-4 pt-3.5 md:gap-5 md:px-6 md:pb-5 md:pt-6 xl:gap-6 xl:px-8">
        {slots.length > 1 && <ThreeDayPanel slots={slots.slice(1)} />}

        <HistoryChart
          history={history}
          slots={slots}
          yesterdayText={yesterday}
        />
      </div>
    </>
  );
}
