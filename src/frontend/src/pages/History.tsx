import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { EventType } from "../App";
import { useAppState } from "../hooks/useAppState";
import { EVENT_CONFIG } from "../types";

export function History() {
  const [activeTab, setActiveTab] = useState<EventType>("high-jump");
  const { records, deleteRecord } = useAppState();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const eventTypes: EventType[] = [
    "high-jump",
    "sprint",
    "reaction",
    "broad-jump",
  ];
  const eventRecords = records
    .filter((r) => r.eventType === activeTab)
    .sort(
      (a, b) =>
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    );

  const cfg = EVENT_CONFIG[activeTab];

  const chartData = eventRecords.map((r, i) => ({
    index: i + 1,
    value: r.value,
    date: new Date(r.timestamp).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }),
  }));

  const handleDelete = (id: string) => {
    setDeletingId(id);
    setTimeout(() => {
      deleteRecord(id);
      setDeletingId(null);
    }, 300);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 pt-6 pb-3">
        <h1 className="text-2xl font-bold">History</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Your performance over time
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
            data-ocid={`history.${et}.tab`}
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
        {chartData.length >= 2 ? (
          <div className="bg-card border border-border rounded-xl p-4 mb-4">
            <p className="text-xs font-medium text-muted-foreground mb-3">
              Progress — {cfg.label} ({cfg.unit})
            </p>
            <div className="overflow-x-auto">
              <div style={{ minWidth: Math.max(240, chartData.length * 50) }}>
                <ResponsiveContainer width="100%" height={160}>
                  <LineChart
                    data={chartData}
                    margin={{ top: 4, right: 8, bottom: 4, left: -10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        fontSize: 11,
                        border: "1px solid #e5e7eb",
                        borderRadius: 6,
                        background: "white",
                      }}
                      formatter={(val: number) => [
                        `${cfg.unit === "s" ? val.toFixed(2) : val} ${cfg.unit}`,
                        cfg.label,
                      ]}
                    />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="#3b6fd4"
                      strokeWidth={2}
                      dot={{ fill: "#3b6fd4", r: 3 }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        ) : null}

        {eventRecords.length === 0 ? (
          <div
            data-ocid="history.empty_state"
            className="text-center py-16 text-sm text-muted-foreground"
          >
            No {cfg.label} sessions yet.
            <br />
            <span className="text-xs">
              Start measuring to track your progress.
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {[...eventRecords].reverse().map((rec, i) => (
              <div
                key={rec.id}
                data-ocid={`history.item.${i + 1}`}
                className={`flex items-center justify-between p-4 bg-card border border-border rounded-xl transition-opacity ${
                  deletingId === rec.id ? "opacity-0" : "opacity-100"
                }`}
              >
                <div>
                  <p className="text-sm font-semibold tabular-nums">
                    {cfg.unit === "s" ? rec.value.toFixed(2) : rec.value}{" "}
                    {cfg.unit}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(rec.timestamp).toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                  {rec.notes && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {rec.notes}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  data-ocid={`history.delete_button.${i + 1}`}
                  onClick={() => handleDelete(rec.id)}
                  className="text-muted-foreground hover:text-destructive transition-colors active:scale-95 p-1"
                  aria-label="Delete record"
                >
                  <svg
                    aria-hidden="true"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <path d="M10 11v6M14 11v6" />
                    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
