import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type {
  EventType,
  LeaderboardEntry,
  PerformanceRecord,
  UserProfile,
} from "../types";

const PROFILE_KEY = "spa_profile";
const RECORDS_KEY = "spa_records";

const SAMPLE_LEADERBOARD: LeaderboardEntry[] = [
  {
    id: "lb1",
    name: "James K.",
    eventType: "high-jump",
    value: 78,
    unit: "cm",
    timestamp: "2026-03-10T10:00:00Z",
  },
  {
    id: "lb2",
    name: "Sofia M.",
    eventType: "high-jump",
    value: 71,
    unit: "cm",
    timestamp: "2026-03-12T14:30:00Z",
  },
  {
    id: "lb3",
    name: "Carlos R.",
    eventType: "high-jump",
    value: 68,
    unit: "cm",
    timestamp: "2026-03-15T09:00:00Z",
  },
  {
    id: "lb4",
    name: "Yuki T.",
    eventType: "high-jump",
    value: 65,
    unit: "cm",
    timestamp: "2026-03-18T11:00:00Z",
  },
  {
    id: "lb5",
    name: "Elena V.",
    eventType: "high-jump",
    value: 60,
    unit: "cm",
    timestamp: "2026-03-20T16:00:00Z",
  },
  {
    id: "lb6",
    name: "James K.",
    eventType: "sprint",
    value: 10.8,
    unit: "s",
    timestamp: "2026-03-11T10:00:00Z",
  },
  {
    id: "lb7",
    name: "Carlos R.",
    eventType: "sprint",
    value: 11.2,
    unit: "s",
    timestamp: "2026-03-14T09:00:00Z",
  },
  {
    id: "lb8",
    name: "Sofia M.",
    eventType: "sprint",
    value: 11.5,
    unit: "s",
    timestamp: "2026-03-16T14:30:00Z",
  },
  {
    id: "lb9",
    name: "Amara B.",
    eventType: "sprint",
    value: 11.9,
    unit: "s",
    timestamp: "2026-03-17T12:00:00Z",
  },
  {
    id: "lb10",
    name: "Yuki T.",
    eventType: "sprint",
    value: 12.3,
    unit: "s",
    timestamp: "2026-03-19T11:00:00Z",
  },
  {
    id: "lb11",
    name: "Elena V.",
    eventType: "reaction",
    value: 218,
    unit: "ms",
    timestamp: "2026-03-10T15:00:00Z",
  },
  {
    id: "lb12",
    name: "Yuki T.",
    eventType: "reaction",
    value: 235,
    unit: "ms",
    timestamp: "2026-03-13T10:00:00Z",
  },
  {
    id: "lb13",
    name: "Amara B.",
    eventType: "reaction",
    value: 248,
    unit: "ms",
    timestamp: "2026-03-15T11:00:00Z",
  },
  {
    id: "lb14",
    name: "Carlos R.",
    eventType: "reaction",
    value: 260,
    unit: "ms",
    timestamp: "2026-03-17T14:00:00Z",
  },
  {
    id: "lb15",
    name: "James K.",
    eventType: "reaction",
    value: 275,
    unit: "ms",
    timestamp: "2026-03-20T09:00:00Z",
  },
  {
    id: "lb16",
    name: "Carlos R.",
    eventType: "broad-jump",
    value: 228,
    unit: "cm",
    timestamp: "2026-03-10T10:00:00Z",
  },
  {
    id: "lb17",
    name: "James K.",
    eventType: "broad-jump",
    value: 215,
    unit: "cm",
    timestamp: "2026-03-12T14:00:00Z",
  },
  {
    id: "lb18",
    name: "Sofia M.",
    eventType: "broad-jump",
    value: 203,
    unit: "cm",
    timestamp: "2026-03-14T10:00:00Z",
  },
  {
    id: "lb19",
    name: "Amara B.",
    eventType: "broad-jump",
    value: 195,
    unit: "cm",
    timestamp: "2026-03-16T11:00:00Z",
  },
  {
    id: "lb20",
    name: "Elena V.",
    eventType: "broad-jump",
    value: 187,
    unit: "cm",
    timestamp: "2026-03-18T09:00:00Z",
  },
];

const SAMPLE_RECORDS: PerformanceRecord[] = [
  {
    id: "r1",
    eventType: "high-jump",
    value: 42,
    unit: "cm",
    timestamp: "2026-02-10T10:00:00Z",
  },
  {
    id: "r2",
    eventType: "high-jump",
    value: 46,
    unit: "cm",
    timestamp: "2026-02-20T11:00:00Z",
  },
  {
    id: "r3",
    eventType: "high-jump",
    value: 51,
    unit: "cm",
    timestamp: "2026-03-05T09:00:00Z",
  },
  {
    id: "r4",
    eventType: "high-jump",
    value: 55,
    unit: "cm",
    timestamp: "2026-03-18T10:00:00Z",
  },
  {
    id: "r5",
    eventType: "sprint",
    value: 13.4,
    unit: "s",
    timestamp: "2026-02-15T14:00:00Z",
  },
  {
    id: "r6",
    eventType: "sprint",
    value: 12.9,
    unit: "s",
    timestamp: "2026-03-01T10:00:00Z",
  },
  {
    id: "r7",
    eventType: "sprint",
    value: 12.4,
    unit: "s",
    timestamp: "2026-03-15T09:00:00Z",
  },
  {
    id: "r8",
    eventType: "reaction",
    value: 312,
    unit: "ms",
    timestamp: "2026-02-18T15:00:00Z",
  },
  {
    id: "r9",
    eventType: "reaction",
    value: 285,
    unit: "ms",
    timestamp: "2026-03-08T11:00:00Z",
  },
  {
    id: "r10",
    eventType: "reaction",
    value: 261,
    unit: "ms",
    timestamp: "2026-03-20T14:00:00Z",
  },
  {
    id: "r11",
    eventType: "broad-jump",
    value: 175,
    unit: "cm",
    timestamp: "2026-02-22T10:00:00Z",
  },
  {
    id: "r12",
    eventType: "broad-jump",
    value: 188,
    unit: "cm",
    timestamp: "2026-03-10T09:00:00Z",
  },
];

interface AppStateContext {
  profile: UserProfile | null;
  records: PerformanceRecord[];
  leaderboard: LeaderboardEntry[];
  saveProfile: (profile: UserProfile) => void;
  addRecord: (record: Omit<PerformanceRecord, "id">) => void;
  deleteRecord: (id: string) => void;
  getPersonalBest: (eventType: EventType) => PerformanceRecord | null;
}

const AppContext = createContext<AppStateContext | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(() => {
    try {
      const stored = localStorage.getItem(PROFILE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [records, setRecords] = useState<PerformanceRecord[]>(() => {
    try {
      const stored = localStorage.getItem(RECORDS_KEY);
      return stored ? JSON.parse(stored) : SAMPLE_RECORDS;
    } catch {
      return SAMPLE_RECORDS;
    }
  });

  useEffect(() => {
    if (profile) localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  }, [records]);

  const saveProfile = useCallback((p: UserProfile) => setProfile(p), []);

  const addRecord = useCallback((rec: Omit<PerformanceRecord, "id">) => {
    const newRec: PerformanceRecord = { ...rec, id: `r${Date.now()}` };
    setRecords((prev) => [...prev, newRec]);
    return newRec;
  }, []);

  const deleteRecord = useCallback((id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const getPersonalBest = useCallback(
    (eventType: EventType): PerformanceRecord | null => {
      const evtRecords = records.filter((r) => r.eventType === eventType);
      if (!evtRecords.length) return null;
      const higherIsBetter =
        eventType === "high-jump" || eventType === "broad-jump";
      return evtRecords.reduce((best, cur) =>
        higherIsBetter
          ? cur.value > best.value
            ? cur
            : best
          : cur.value < best.value
            ? cur
            : best,
      );
    },
    [records],
  );

  const leaderboard = SAMPLE_LEADERBOARD;

  return (
    <AppContext.Provider
      value={{
        profile,
        records,
        leaderboard,
        saveProfile,
        addRecord,
        deleteRecord,
        getPersonalBest,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppState must be used within AppStateProvider");
  return ctx;
}
