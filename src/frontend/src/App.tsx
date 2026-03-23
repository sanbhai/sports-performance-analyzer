import { Toaster } from "@/components/ui/sonner";
import { useEffect, useState } from "react";
import { BottomNav } from "./components/BottomNav";
import { AppStateProvider } from "./hooks/useAppState";
import { History } from "./pages/History";
import { Home } from "./pages/Home";
import { Leaderboard } from "./pages/Leaderboard";
import { Measure } from "./pages/Measure";
import { Profile } from "./pages/Profile";
import type { EventType } from "./types";

export type Page = "home" | "measure" | "leaderboard" | "history" | "profile";
export type { EventType };

interface NavState {
  page: Page;
  eventType?: EventType;
}

function AppContent() {
  const [navState, setNavState] = useState<NavState>({ page: "home" });
  const [visible, setVisible] = useState(true);
  const [displayState, setDisplayState] = useState<NavState>({ page: "home" });

  const navigate = (page: Page, extra?: { eventType?: EventType }) => {
    if (page === navState.page) return;
    setVisible(false);
    setTimeout(() => {
      setNavState({ page, ...extra });
      setDisplayState({ page, ...extra });
      setVisible(true);
    }, 150);
  };

  useEffect(() => {
    setDisplayState(navState);
  }, [navState]);

  const renderPage = () => {
    switch (displayState.page) {
      case "home":
        return <Home onNavigate={navigate} />;
      case "measure":
        return <Measure initialEvent={displayState.eventType} />;
      case "leaderboard":
        return <Leaderboard />;
      case "history":
        return <History />;
      case "profile":
        return <Profile />;
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <main
        className="flex-1 overflow-y-auto"
        style={{
          paddingBottom: "calc(64px + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <div
          key={displayState.page}
          className="max-w-lg mx-auto"
          style={{
            opacity: visible ? 1 : 0,
            transform: visible ? "translateY(0)" : "translateY(6px)",
            transition: "opacity 0.18s ease, transform 0.18s ease",
          }}
        >
          {renderPage()}
        </div>
      </main>

      <BottomNav current={navState.page} onChange={(page) => navigate(page)} />

      <Toaster position="top-center" richColors />
    </div>
  );
}

export default function App() {
  return (
    <AppStateProvider>
      <AppContent />
    </AppStateProvider>
  );
}
