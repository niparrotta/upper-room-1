import { createContext, useContext, useState, useCallback, useRef, type ReactNode } from "react";

interface LevelUpEvent {
  levelKey: string;
  levelName: string;
  levelColor: string;
}

interface LevelUpContextValue {
  currentLevelUp: LevelUpEvent | null;
  dismissCurrent: () => void;
  checkLevelMilestone: (levelKey: string, levelName: string, levelColor: string) => void;
}

const LEVEL_SEEN_KEY = "milestone_last_title_seen_v2";

const LevelUpContext = createContext<LevelUpContextValue | null>(null);

export function LevelUpProvider({ children }: { children: ReactNode }) {
  const [currentLevelUp, setCurrentLevelUp] = useState<LevelUpEvent | null>(null);
  const bootstrappedRef = useRef(false);
  const lastSeenRef = useRef<string>(localStorage.getItem(LEVEL_SEEN_KEY) || '');

  const dismissCurrent = useCallback(() => {
    setCurrentLevelUp(null);
  }, []);

  const checkLevelMilestone = useCallback((levelKey: string, levelName: string, levelColor: string) => {
    const TITLE_ORDER = ["Seeker","Listener","Disciple","Builder","Shepherd","Steward","Elder","Overcomer"];
    const prevIdx = TITLE_ORDER.indexOf(lastSeenRef.current);
    const curIdx = TITLE_ORDER.indexOf(levelKey);

    if (!bootstrappedRef.current) {
      bootstrappedRef.current = true;
      if (prevIdx !== -1 && curIdx > prevIdx) {
        lastSeenRef.current = levelKey;
        try { localStorage.setItem(LEVEL_SEEN_KEY, levelKey); } catch {}
        setCurrentLevelUp({ levelKey, levelName, levelColor });
      } else {
        lastSeenRef.current = levelKey;
        try { localStorage.setItem(LEVEL_SEEN_KEY, levelKey); } catch {}
      }
      return;
    }

    if (levelKey === lastSeenRef.current) return;

    if (curIdx > prevIdx) {
      lastSeenRef.current = levelKey;
      try { localStorage.setItem(LEVEL_SEEN_KEY, levelKey); } catch {}
      setCurrentLevelUp({ levelKey, levelName, levelColor });
    } else {
      lastSeenRef.current = levelKey;
      try { localStorage.setItem(LEVEL_SEEN_KEY, levelKey); } catch {}
    }
  }, []);

  return (
    <LevelUpContext.Provider value={{ currentLevelUp, dismissCurrent, checkLevelMilestone }}>
      {children}
    </LevelUpContext.Provider>
  );
}

export function useLevelUp(): LevelUpContextValue {
  const ctx = useContext(LevelUpContext);
  if (!ctx) throw new Error("useLevelUp must be used within LevelUpProvider");
  return ctx;
}
