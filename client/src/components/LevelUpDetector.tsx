import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useLevelUp } from "@/contexts/LevelUpContext";

const TITLE_ORDER = [
  "Seeker","Listener","Disciple","Builder","Shepherd","Steward","Elder","Overcomer",
] as const;

const TITLE_COLOR_MAP: Record<string, string> = {
  Seeker:    "text-slate-400",
  Listener:  "text-blue-400",
  Disciple:  "text-green-400",
  Builder:   "text-teal-400",
  Shepherd:  "text-amber-400",
  Steward:   "text-cyan-400",
  Elder:     "text-purple-400",
  Overcomer: "text-primary",
};

interface JourneyData {
  currentTitle?: string;
}

export function LevelUpDetector() {
  const { isAuthenticated } = useAuth();
  const { checkLevelMilestone } = useLevelUp();

  const { data: journey } = useQuery<JourneyData>({
    queryKey: ['/api/progress/journey'],
    enabled: isAuthenticated,
    refetchInterval: 60000,
  });

  useEffect(() => {
    if (!journey) return;

    if (typeof journey.currentTitle === 'string' && TITLE_ORDER.includes(journey.currentTitle as typeof TITLE_ORDER[number])) {
      const title = journey.currentTitle;
      const color = TITLE_COLOR_MAP[title] ?? "text-primary";
      checkLevelMilestone(title, title, color);
    }
  }, [journey, checkLevelMilestone]);

  return null;
}
