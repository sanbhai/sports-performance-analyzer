import { useState } from "react";
import { toast } from "sonner";
import type { EventType } from "../App";
import { MeasureEvent } from "../components/MeasureEvent";
import { useAppState } from "../hooks/useAppState";
import { EVENT_CONFIG } from "../types";

interface Props {
  initialEvent?: EventType;
}

export function Measure({ initialEvent }: Props) {
  const [activeEvent, setActiveEvent] = useState<EventType | null>(
    initialEvent ?? null,
  );
  const { addRecord, profile } = useAppState();
  const eventTypes: EventType[] = [
    "high-jump",
    "sprint",
    "reaction",
    "broad-jump",
  ];

  const handleSave = (value: number, unit: string) => {
    if (!activeEvent) return;
    addRecord({
      eventType: activeEvent,
      value,
      unit,
      timestamp: new Date().toISOString(),
    });
    toast.success("Result saved!");
  };

  if (activeEvent) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-card">
          <button
            type="button"
            data-ocid="measure.back_button"
            onClick={() => setActiveEvent(null)}
            className="text-muted-foreground active:scale-95 transition-transform"
          >
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <h1 className="text-base font-semibold">
            {EVENT_CONFIG[activeEvent].label}
          </h1>
        </div>
        <div className="flex-1 overflow-hidden">
          <MeasureEvent
            eventType={activeEvent}
            onSave={handleSave}
            onClose={() => setActiveEvent(null)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 pt-6 pb-6">
      <h1 className="text-2xl font-bold mb-1">Measure</h1>
      <p className="text-sm text-muted-foreground mb-6">
        {profile?.name
          ? `Ready, ${profile.name.split(" ")[0]}?`
          : "Choose an event to begin"}
      </p>

      <div className="flex flex-col gap-3">
        {eventTypes.map((et) => {
          const cfg = EVENT_CONFIG[et];
          return (
            <button
              type="button"
              key={et}
              data-ocid={`measure.${et}.button`}
              onClick={() => setActiveEvent(et)}
              className="flex items-center gap-4 bg-card border border-border rounded-xl p-4 text-left active:scale-95 transition-transform hover:border-primary/30"
            >
              <div className="w-12 h-12 rounded-lg bg-accent flex items-center justify-center text-2xl flex-shrink-0">
                {cfg.icon}
              </div>
              <div className="flex-1">
                <p className="font-semibold text-sm">{cfg.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {cfg.description}
                </p>
              </div>
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="text-muted-foreground flex-shrink-0"
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          );
        })}
      </div>

      <div className="mt-6 p-4 bg-accent/50 rounded-xl">
        <p className="text-xs font-semibold text-accent-foreground mb-1">
          How it works
        </p>
        <p className="text-xs text-muted-foreground">
          Point your camera at the athlete. Our AI uses pose detection to
          measure performance. Make sure the full body is visible in frame.
        </p>
      </div>
    </div>
  );
}
