import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useMilestone } from "@/contexts/MilestoneContext";
import { getLevel } from "@/lib/levels";

interface JourneyData {
  journeyDaysCompleted: number;
  bibleCompletions: number;
  booksCompletedCurrentCycle: number;
  currentRunNumber: number;
  encouragementsSent: number;
  acceptedFriendsCount: number;
  journeyScore?: number;
}

interface ProgressData {
  totalScriptureTime: number;
}

export function MilestoneDetector() {
  const { isAuthenticated } = useAuth();
  const { checkJourneyMilestones, notifyBibleCompleted, checkBookMilestones, checkActionMilestones, checkLevelMilestone } = useMilestone();

  const { data: journey } = useQuery<JourneyData>({
    queryKey: ['/api/progress/journey'],
    enabled: isAuthenticated,
    refetchInterval: 60000,
  });

  const { data: progress } = useQuery<ProgressData>({
    queryKey: ['/api/progress'],
    enabled: isAuthenticated,
    refetchInterval: 60000,
  });

  useEffect(() => {
    if (!journey || !progress) return;

    checkJourneyMilestones(
      journey.journeyDaysCompleted,
      progress.totalScriptureTime,
    );

    if (typeof journey.bibleCompletions === 'number') {
      const lastSeen = parseInt(localStorage.getItem('milestone_last_bible_completions_v1') || '0', 10);
      if (journey.bibleCompletions > lastSeen) {
        notifyBibleCompleted(journey.bibleCompletions);
      }
    }

    if (typeof journey.booksCompletedCurrentCycle === 'number' && typeof journey.currentRunNumber === 'number') {
      checkBookMilestones(journey.booksCompletedCurrentCycle, journey.currentRunNumber);
    }

    if (typeof journey.encouragementsSent === 'number' && typeof journey.acceptedFriendsCount === 'number') {
      checkActionMilestones(journey.encouragementsSent, journey.acceptedFriendsCount);
    }

    if (typeof journey.journeyScore === 'number') {
      const level = getLevel(journey.journeyScore);
      checkLevelMilestone(level.key, level.name, level.color);
    }
  }, [journey, progress, checkJourneyMilestones, notifyBibleCompleted, checkBookMilestones, checkActionMilestones, checkLevelMilestone]);

  return null;
}
