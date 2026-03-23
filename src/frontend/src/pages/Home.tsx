import type { EventType, Page } from "../App";
import { useAppState } from "../hooks/useAppState";
import { EVENT_CONFIG } from "../types";

interface Props {
  onNavigate: (page: Page, extra?: { eventType?: EventType }) => void;
}

function StatCard({
  label,
  value,
  sub,
}: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="flex-1 bg-card border border-border rounded-lg p-4">
      <p className="text-xs text-muted-foreground font-medium mb-1">{label}</p>
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  );
}

export function Home({ onNavigate }: Props) {
  const { profile, records, getPersonalBest } = useAppState();

  const totalSessions = records.length;
  const eventTypes: EventType[] = [
    "high-jump",
    "sprint",
    "reaction",
    "broad-jump",
  ];

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  };

  return (
    <div className="px-4 pt-6 pb-6 flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted-foreground">{greeting()}</p>
        <h1 className="text-2xl font-bold mt-0.5">
          {profile?.name ? profile.name : "Athlete"}
        </h1>
        {profile?.sportCategory && (
          <p className="text-sm text-muted-foreground mt-0.5">
            {profile.sportCategory}
          </p>
        )}
      </div>

      <div className="flex gap-3">
        <StatCard label="Sessions" value={totalSessions} sub="total recorded" />
        <StatCard
          label="Best Jump"
          value={getPersonalBest("high-jump")?.value ?? "—"}
          sub={getPersonalBest("high-jump") ? "cm" : "no data"}
        />
      </div>

      <div>
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Measure Now
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {eventTypes.map((et) => {
            const cfg = EVENT_CONFIG[et];
            const pb = getPersonalBest(et);
            return (
              <button
                type="button"
                key={et}
                data-ocid={`home.${et}.button`}
                onClick={() => onNavigate("measure", { eventType: et })}
                className="bg-card border border-border rounded-xl p-4 text-left active:scale-95 transition-transform hover:border-primary/40 hover:bg-accent/30"
              >
                <span className="text-2xl block mb-2">{cfg.icon}</span>
                <p className="text-sm font-semibold">{cfg.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {cfg.description}
                </p>
                {pb && (
                  <p className="text-xs font-medium text-primary mt-2">
                    PB: {cfg.unit === "s" ? pb.value.toFixed(2) : pb.value}{" "}
                    {cfg.unit}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Recent
          </h2>
          <button
            type="button"
            data-ocid="home.history.link"
            onClick={() => onNavigate("history")}
            className="text-xs text-primary font-medium active:scale-95 transition-transform"
          >
            View all
          </button>
        </div>
        {records.length === 0 ? (
          <div
            data-ocid="home.empty_state"
            className="text-center py-8 text-sm text-muted-foreground"
          >
            No sessions yet. Start measuring!
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {[...records]
              .reverse()
              .slice(0, 4)
              .map((rec, i) => {
                const cfg = EVENT_CONFIG[rec.eventType];
                return (
                  <div
                    key={rec.id}
                    data-ocid={`home.record.item.${i + 1}`}
                    className="flex items-center justify-between py-3 border-b border-border last:border-0"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-lg w-7 text-center">
                        {cfg.icon}
                      </span>
                      <div>
                        <p className="text-sm font-medium">{cfg.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(rec.timestamp).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">
                      {cfg.unit === "s" ? rec.value.toFixed(2) : rec.value}{" "}
                      {cfg.unit}
                    </span>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      <footer className="pt-4 border-t border-border">
        <p className="text-xs text-muted-foreground text-center">
          © {new Date().getFullYear()}. Built with{" "}
          <span aria-label="love">♥</span> using{" "}
          <a
            href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-foreground transition-colors"
          >
            caffeine.ai
          </a>
        </p>
      </footer>
    </div>
  );
}
