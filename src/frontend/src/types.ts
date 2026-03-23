export type EventType = "high-jump" | "sprint" | "reaction" | "broad-jump";

export interface UserProfile {
  name: string;
  age: string;
  sportCategory: string;
  bio: string;
}

export interface PerformanceRecord {
  id: string;
  eventType: EventType;
  value: number;
  unit: string;
  timestamp: string;
  notes?: string;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  eventType: EventType;
  value: number;
  unit: string;
  timestamp: string;
  isCurrentUser?: boolean;
}

export const EVENT_CONFIG: Record<
  EventType,
  {
    label: string;
    unit: string;
    icon: string;
    higherIsBetter: boolean;
    description: string;
  }
> = {
  "high-jump": {
    label: "High Jump",
    unit: "cm",
    icon: "↑",
    higherIsBetter: true,
    description: "Measure your vertical leap height",
  },
  sprint: {
    label: "Sprint",
    unit: "s",
    icon: "⚡",
    higherIsBetter: false,
    description: "Time your 10m sprint",
  },
  reaction: {
    label: "Reaction Time",
    unit: "ms",
    icon: "◉",
    higherIsBetter: false,
    description: "Test your reaction speed",
  },
  "broad-jump": {
    label: "Broad Jump",
    unit: "cm",
    icon: "→",
    higherIsBetter: true,
    description: "Measure your horizontal jump distance",
  },
};
