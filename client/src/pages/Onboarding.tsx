import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, ChevronLeft, Building2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { BIBLE_BOOKS_IN_ORDER } from "@/lib/bibleOrder";
import { localYMD } from "@/lib/readingPlan";
import { useTranslation } from "react-i18next";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

interface OnboardingProps {
  onComplete?: () => void;
}

type Step = "path" | "personal-setup" | "institution-setup";
type StartingPoint = "beginning" | "choose" | "continue";

interface UserSettings {
  personalPlanCurrentBook: string | null;
  personalPlanCurrentChapter: number | null;
  [key: string]: any;
}

const DAILY_GOALS = [1, 3, 5, 10, 15, 20, 25];

const INSTITUTION_TYPES = [
  { value: "church", label: "Church" },
  { value: "school", label: "School" },
  { value: "ministry", label: "Ministry" },
  { value: "retreat", label: "Retreat" },
  { value: "organization", label: "Organization" },
];

const selectedCardStyle = {
  boxShadow: "0 0 0 1px hsl(var(--primary) / 0.35), 0 8px 32px hsl(var(--primary) / 0.18)",
};

export default function Onboarding({ onComplete }: OnboardingProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [step, setStep] = useState<Step>("path");
  const [planType, setPlanType] = useState<"community" | "personal" | "institution">("community");

  const [startingPoint, setStartingPoint] = useState<StartingPoint>("beginning");
  const [selectedBook, setSelectedBook] = useState("Genesis");
  const [dailyGoal, setDailyGoal] = useState(5);

  const [instName, setInstName] = useState("");
  const [instType, setInstType] = useState("church");
  const [instLocation, setInstLocation] = useState("");

  const { data: settings } = useQuery<UserSettings>({ queryKey: ["/api/user/settings"] });

  const hasHistory = !!(settings?.personalPlanCurrentBook);
  const currentBook = settings?.personalPlanCurrentBook || "Genesis";
  const currentChapter = settings?.personalPlanCurrentChapter || 1;

  const saveSettingsMutation = useMutation({
    mutationFn: async (data: Record<string, any>) =>
      apiRequest("PATCH", "/api/user/settings", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      if (onComplete) {
        onComplete();
      } else {
        setLocation("/");
      }
    },
  });

  const institutionMutation = useMutation({
    mutationFn: async (data: { name: string; type: string; location?: string }) => {
      const res = await apiRequest("POST", "/api/institutions/self-serve", data);
      return res.json() as Promise<{ slug: string; [key: string]: any }>;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/institutions"] });
      if (data?.slug) {
        setLocation(`/institutions/${data.slug}`);
      } else {
        setLocation("/institutions");
      }
    },
    onError: (e: any) => {
      let msg = "Could not create institution. Please try again.";
      const raw = e?.message ?? "";
      const jsonStart = raw.indexOf('{');
      if (jsonStart !== -1) {
        try { msg = JSON.parse(raw.slice(jsonStart)).error ?? msg; } catch {}
      }
      toast({ title: msg, variant: "destructive" });
    },
  });

  const handlePathContinue = () => {
    if (planType === "community") {
      saveSettingsMutation.mutate({ planType: "community", onboardingComplete: true });
    } else if (planType === "personal") {
      setStep("personal-setup");
    } else {
      setStep("institution-setup");
    }
  };

  const handlePersonalContinue = () => {
    let startBook = "Genesis";
    let startChapter = 1;
    let currentBookSave = "Genesis";
    let currentChapterSave = 1;

    if (startingPoint === "choose") {
      startBook = selectedBook;
      startChapter = 1;
      currentBookSave = selectedBook;
      currentChapterSave = 1;
    } else if (startingPoint === "continue") {
      startBook = currentBook;
      startChapter = currentChapter;
      currentBookSave = currentBook;
      currentChapterSave = currentChapter;
    }

    saveSettingsMutation.mutate({
      planType: "personal",
      dailyGoalChapters: dailyGoal,
      personalPlanStartBook: startBook,
      personalPlanStartChapter: startChapter,
      personalPlanCurrentBook: currentBookSave,
      personalPlanCurrentChapter: currentChapterSave,
      onboardingComplete: true,
      localDate: localYMD(),
    } as any);
  };

  const handleInstitutionContinue = () => {
    if (!instName.trim()) {
      toast({ title: t("onboarding.institutionNameLabel", "Institution name") + " is required", variant: "destructive" });
      return;
    }
    institutionMutation.mutate({
      name: instName.trim(),
      type: instType,
      location: instLocation.trim() || undefined,
    });
  };

  if (step === "personal-setup") {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="flex items-center gap-2 px-5 pt-12 pb-2">
          <button
            onClick={() => setStep("path")}
            className="p-2 -ml-2 rounded-xl text-muted-foreground hover:text-foreground transition-colors"
            data-testid="button-back-to-path"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-sm text-muted-foreground">
            {t("onboarding.yourPath", "Your path")}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pt-6 pb-6 space-y-12">
          <div>
            <h2
              className="text-2xl font-display font-bold text-foreground mb-6"
              data-testid="text-starting-point-title"
            >
              {t("onboarding.whereToBegin", "Where would you like to begin?")}
            </h2>
            <div className="space-y-3">
              <button
                className={`w-full text-left px-5 py-4 rounded-2xl border-2 transition-all ${
                  startingPoint === "beginning"
                    ? "border-primary bg-primary/10"
                    : "border-border/50 bg-card/40 hover:border-border"
                }`}
                style={startingPoint === "beginning" ? selectedCardStyle : {}}
                onClick={() => setStartingPoint("beginning")}
                data-testid="card-start-beginning"
              >
                <p className="font-semibold text-foreground">
                  {t("onboarding.startBeginning", "Start from the beginning")}
                </p>
                <p className="text-sm text-muted-foreground mt-0.5">Genesis</p>
              </button>

              <button
                className={`w-full text-left px-5 py-4 rounded-2xl border-2 transition-all ${
                  startingPoint === "choose"
                    ? "border-primary bg-primary/10"
                    : "border-border/50 bg-card/40 hover:border-border"
                }`}
                style={startingPoint === "choose" ? selectedCardStyle : {}}
                onClick={() => setStartingPoint("choose")}
                data-testid="card-start-choose"
              >
                <p className="font-semibold text-foreground">
                  {t("onboarding.chooseBook", "Choose a book")}
                </p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {startingPoint === "choose" ? selectedBook : t("onboarding.selectBook", "Select book")}
                </p>

                {startingPoint === "choose" && (
                  <div
                    className="mt-4"
                    onClick={e => e.stopPropagation()}
                  >
                    <Select
                      value={selectedBook}
                      onValueChange={v => setSelectedBook(v)}
                    >
                      <SelectTrigger
                        className="w-full bg-background/50"
                        data-testid="select-book"
                      >
                        <SelectValue placeholder={t("onboarding.selectBook", "Select book")} />
                      </SelectTrigger>
                      <SelectContent>
                        {BIBLE_BOOKS_IN_ORDER.map(b => (
                          <SelectItem key={b.name} value={b.name}>
                            {b.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </button>

              {hasHistory && (
                <button
                  className={`w-full text-left px-5 py-4 rounded-2xl border-2 transition-all ${
                    startingPoint === "continue"
                      ? "border-primary bg-primary/10"
                      : "border-border/50 bg-card/40 hover:border-border"
                  }`}
                  style={startingPoint === "continue" ? selectedCardStyle : {}}
                  onClick={() => setStartingPoint("continue")}
                  data-testid="card-start-continue"
                >
                  <p className="font-semibold text-foreground">
                    {t("onboarding.continueLeftOff", "Continue where you left off")}
                  </p>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {currentBook} {currentChapter}
                  </p>
                </button>
              )}
            </div>
          </div>

          <div>
            <h2
              className="text-2xl font-display font-bold text-foreground mb-6"
              data-testid="text-daily-rhythm-title"
            >
              {t("onboarding.chaptersPerDay", "How many chapters each day?")}
            </h2>
            <div className="flex flex-wrap gap-2.5">
              {DAILY_GOALS.map(n => (
                <button
                  key={n}
                  onClick={() => setDailyGoal(n)}
                  className={`px-6 py-3 rounded-xl text-sm font-semibold transition-all ${
                    dailyGoal === n
                      ? "bg-primary text-primary-foreground"
                      : "bg-card/60 text-muted-foreground border border-border/50 hover:border-border hover:text-foreground"
                  }`}
                  style={
                    dailyGoal === n
                      ? { boxShadow: "0 0 14px hsl(var(--primary) / 0.45)" }
                      : {}
                  }
                  data-testid={`button-goal-${n}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 pb-10 pt-4 border-t border-border/30">
          <Button
            onClick={handlePersonalContinue}
            className="w-full h-12 text-base font-semibold rounded-2xl"
            disabled={saveSettingsMutation.isPending}
            data-testid="button-continue-personal"
          >
            {saveSettingsMutation.isPending ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              t("onboarding.continue", "Continue")
            )}
          </Button>
        </div>
      </div>
    );
  }

  if (step === "institution-setup") {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="flex items-center gap-2 px-5 pt-12 pb-2">
          <button
            onClick={() => setStep("path")}
            className="p-2 -ml-2 rounded-xl text-muted-foreground hover:text-foreground transition-colors"
            data-testid="button-back-to-path-from-institution"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-sm text-muted-foreground">{t("onboarding.institutionSetupSubtitle", "Institution setup")}</span>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pt-6 pb-6 space-y-8">
          <div className="flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
              style={{ background: "hsl(45 50% 40% / 0.15)", border: "1px solid hsl(45 50% 40% / 0.25)" }}
            >
              <Building2 className="w-6 h-6" style={{ color: "hsl(45 65% 58%)" }} />
            </div>
            <div>
              <h2 className="text-2xl font-display font-bold text-foreground leading-tight">
                {t("onboarding.institutionSetupTitle", "Register your institution")}
              </h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                {t("onboarding.institutionSetupDesc", "Set up your church, school, or ministry")}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground/60">
                {t("onboarding.institutionNameLabel", "Institution name")}
              </label>
              <Input
                value={instName}
                onChange={e => setInstName(e.target.value)}
                placeholder={t("onboarding.institutionNamePlaceholder", "e.g. Grace Community Church")}
                className="h-12 text-base rounded-xl"
                style={{ background: "hsl(220 30% 12%)", border: "1px solid hsl(45 40% 35% / 0.3)" }}
                data-testid="input-institution-name"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground/60">
                {t("onboarding.institutionTypeLabel", "Type")}
              </label>
              <div className="flex flex-wrap gap-2">
                {INSTITUTION_TYPES.map(typeOpt => (
                  <button
                    key={typeOpt.value}
                    onClick={() => setInstType(typeOpt.value)}
                    className="px-4 py-2 rounded-xl text-sm font-semibold transition-all"
                    style={{
                      background: instType === typeOpt.value ? "hsl(44 65% 42% / 0.18)" : "hsl(220 30% 12%)",
                      border: `1px solid ${instType === typeOpt.value ? "hsl(44 65% 42% / 0.5)" : "hsl(45 40% 35% / 0.25)"}`,
                      color: instType === typeOpt.value ? "hsl(44 65% 60%)" : "hsl(var(--muted-foreground) / 0.7)",
                    }}
                    data-testid={`button-inst-type-${typeOpt.value}`}
                  >
                    {t(`onboarding.instType_${typeOpt.value}`, typeOpt.label)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground/60">
                {t("onboarding.institutionLocationLabel", "Location")}{" "}
                <span className="font-normal normal-case">{t("onboarding.institutionLocationOptional", "(optional)")}</span>
              </label>
              <Input
                value={instLocation}
                onChange={e => setInstLocation(e.target.value)}
                placeholder={t("onboarding.institutionLocationPlaceholder", "e.g. New York, NY")}
                className="h-12 text-base rounded-xl"
                style={{ background: "hsl(220 30% 12%)", border: "1px solid hsl(45 40% 35% / 0.3)" }}
                data-testid="input-institution-location"
              />
            </div>
          </div>
        </div>

        <div className="px-5 pb-10 pt-4 border-t border-border/30">
          <Button
            onClick={handleInstitutionContinue}
            className="w-full h-12 text-base font-semibold rounded-2xl"
            disabled={institutionMutation.isPending || !instName.trim()}
            style={{ background: "hsl(44 65% 42%)", color: "hsl(220 30% 10%)" }}
            data-testid="button-continue-institution"
          >
            {institutionMutation.isPending ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              t("onboarding.institutionCreateBtn", "Create Institution")
            )}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6">
      <div className="max-w-sm w-full space-y-10">
        <div className="text-center space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/40">
            {t("common.appName")}
          </p>
          <h1
            className="text-3xl font-display font-bold text-foreground"
            data-testid="text-choose-path"
          >
            {t("onboarding.pathChoice", "Choose your path")}
          </h1>
        </div>

        <div className="space-y-4">
          <button
            className={`w-full text-left px-6 py-6 rounded-2xl border-2 transition-all ${
              planType === "community"
                ? "border-primary bg-primary/10"
                : "border-border/50 bg-card/40 hover:border-border/80"
            }`}
            style={planType === "community" ? selectedCardStyle : {}}
            onClick={() => setPlanType("community")}
            data-testid="card-community-path"
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/50 mb-1.5">
              {t("onboarding.communityLabel", "Community")}
            </p>
            <p className="text-lg font-display font-bold text-foreground">
              {t("onboarding.communityTagline", "Walk together daily")}
            </p>
            <p className="text-sm text-muted-foreground mt-1.5">
              {t("onboarding.communityDesc", "Stay consistent in the Word with others")}
            </p>
          </button>

          <button
            className={`w-full text-left px-6 py-6 rounded-2xl border-2 transition-all ${
              planType === "personal"
                ? "border-primary bg-primary/10"
                : "border-border/50 bg-card/40 hover:border-border/80"
            }`}
            style={planType === "personal" ? selectedCardStyle : {}}
            onClick={() => setPlanType("personal")}
            data-testid="card-custom-path"
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/50 mb-1.5">
              {t("onboarding.personalLabel", "Personal")}
            </p>
            <p className="text-lg font-display font-bold text-foreground">
              {t("onboarding.personalTagline", "Walk at your own pace")}
            </p>
            <p className="text-sm text-muted-foreground mt-1.5">
              {t("onboarding.personalDesc", "Move through the Word freely")}
            </p>
          </button>

          <button
            className={`w-full text-left px-6 py-6 rounded-2xl border-2 transition-all ${
              planType === "institution"
                ? "border-primary bg-primary/10"
                : "border-border/50 bg-card/40 hover:border-border/80"
            }`}
            style={planType === "institution" ? selectedCardStyle : {}}
            onClick={() => setPlanType("institution")}
            data-testid="card-institution-path"
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/50 mb-1.5">
              {t("onboarding.institutionLabel", "Institution")}
            </p>
            <p className="text-lg font-display font-bold text-foreground">
              {t("onboarding.institutionTagline", "Register your church or school")}
            </p>
            <p className="text-sm text-muted-foreground mt-1.5">
              {t("onboarding.institutionDesc", "Create a community space for your congregation or group")}
            </p>
          </button>
        </div>

        <Button
          onClick={handlePathContinue}
          className="w-full h-12 text-base font-semibold rounded-2xl"
          disabled={saveSettingsMutation.isPending || institutionMutation.isPending}
          data-testid="button-continue-onboarding"
        >
          {saveSettingsMutation.isPending ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            t("onboarding.continue", "Continue")
          )}
        </Button>
      </div>
    </div>
  );
}
