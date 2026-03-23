import { useState } from "react";
import type { EventType } from "../App";
import { useAppState } from "../hooks/useAppState";
import { EVENT_CONFIG } from "../types";

const RANK_STYLES: Record<number, string> = {
  1: "text-yellow-600 font-bold",
  2: "text-gray-500 font-bold",
  3: "text-amber-700 font-bold",
};

export function Leaderboard() {
  const [activeTab, setActiveTab] = useState<EventType>("high-jump");
  const { leaderboard, records, profile } = useAppState();

  const eventTypes: EventType[] = [
    "high-jump",
    "sprint",
    "reaction",
    "broad-jump",
  ];

  const getLeaderboardForEvent = (et: EventType) => {
    const higherIsBetter = et === "high-jump" || et === "broad-jump";
    const entries = [...leaderboard.filter((e) => e.eventType === et)];

    if (profile?.name) {
      const userRecords = records.filter((r) => r.eventType === et);
      if (userRecords.length > 0) {
        const pb = userRecords.reduce((best, cur) =>
          higherIsBetter
            ? cur.value > best.value
              ? cur
              : best
            : cur.value < best.value
              ? cur
              : best,
        );
        entries.push({
          id: "user-pb",
          name: `${profile.name} (You)`,
          eventType: et,
          value: pb.value,
          unit: pb.unit,
          timestamp: pb.timestamp,
          isCurrentUser: true,
        });
      }
    }

    return entries.sort((a, b) =>
      higherIsBetter ? b.value - a.value : a.value - b.value,
    );
  };

  const entries = getLeaderboardForEvent(activeTab);
  const cfg = EVENT_CONFIG[activeTab];
  const MEDALS = ["\uD83E\uDD47", "\uD83E\uDD48", "\uD83E\uDD49"];

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 pt-6 pb-3">
        <h1 className="text-2xl font-bold">Rankings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Top performers by event
        </p>
      </div>

      <div
        className="px-4 flex gap-1.5 overflow-x-auto pb-3"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {eventTypes.map((et) => (
          <button
            type="button"
            key={et}
            data-ocid={`leaderboard.${et}.tab`}
            onClick={() => setActiveTab(et)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors active:scale-95 ${
              activeTab === et
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground hover:bg-muted"
            }`}
          >
            {EVENT_CONFIG[et].icon} {EVENT_CONFIG[et].label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {entries.length === 0 ? (
          <div
            data-ocid="leaderboard.empty_state"
            className="text-center py-16 text-sm text-muted-foreground"
          >
            No entries yet
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {entries.map((entry, i) => {
              const rank = i + 1;
              return (
                <div
                  key={entry.id}
                  data-ocid={`leaderboard.item.${rank}`}
                  className={`flex items-center gap-4 p-4 rounded-xl border ${
                    entry.isCurrentUser
                      ? "border-primary/40 bg-accent/40"
                      : "border-border bg-card"
                  }`}
                >
                  <span
                    className={`w-6 text-sm text-center tabular-nums ${RANK_STYLES[rank] ?? "text-muted-foreground"}`}
                  >
                    {rank <= 3 ? MEDALS[rank - 1] : rank}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-medium truncate ${entry.isCurrentUser ? "text-primary" : ""}`}
                    >
                      {entry.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(entry.timestamp).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className="text-base font-bold tabular-nums">
                      {cfg.unit === "s" ? entry.value.toFixed(2) : entry.value}
                    </span>
                    <span className="text-xs text-muted-foreground ml-1">
                      {cfg.unit}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
