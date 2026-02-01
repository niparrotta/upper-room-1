import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Loader2, Globe, User } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";

interface OnboardingProps {
  onComplete: () => void;
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [language, setLanguage] = useState(i18n.language || "en");
  const [gender, setGender] = useState("male");

  const saveSettingsMutation = useMutation({
    mutationFn: async (data: { language: string; gender: string; onboardingComplete: boolean }) => {
      return apiRequest("PATCH", "/api/user/settings", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/settings"] });
      onComplete();
    }
  });

  const handleLanguageChange = (value: string) => {
    setLanguage(value);
    i18n.changeLanguage(value);
  };

  const handleContinue = () => {
    saveSettingsMutation.mutate({
      language,
      gender,
      onboardingComplete: true
    });
  };

  const handleSkip = () => {
    saveSettingsMutation.mutate({
      language: "en",
      gender: "male",
      onboardingComplete: true
    });
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <img 
            src={logoImage} 
            alt="The Upper Room" 
            className="w-24 h-24 mx-auto rounded-2xl shadow-lg mb-6"
            data-testid="img-onboarding-logo"
          />
          <h1 className="text-3xl font-display font-bold text-foreground mb-2">
            {t('onboarding.welcome')}
          </h1>
          <p className="text-muted-foreground">
            {t('onboarding.subtitle')}
          </p>
        </div>

        <Card className="bg-card border-border">
          <CardContent className="p-6 space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-foreground font-medium">
                <Globe className="w-5 h-5 text-primary" />
                <span>{t('onboarding.languageLabel')}</span>
              </div>
              <RadioGroup value={language} onValueChange={handleLanguageChange} className="grid grid-cols-3 gap-3">
                <div>
                  <RadioGroupItem value="en" id="lang-en" className="peer sr-only" />
                  <Label 
                    htmlFor="lang-en" 
                    className="flex flex-col items-center justify-center rounded-xl border-2 border-muted bg-muted/50 p-4 hover:bg-muted peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/10 cursor-pointer transition-colors"
                  >
                    <span className="text-xl font-bold text-primary mb-1">EN</span>
                    <span className="text-sm font-medium">English</span>
                  </Label>
                </div>
                <div>
                  <RadioGroupItem value="es" id="lang-es" className="peer sr-only" />
                  <Label 
                    htmlFor="lang-es" 
                    className="flex flex-col items-center justify-center rounded-xl border-2 border-muted bg-muted/50 p-4 hover:bg-muted peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/10 cursor-pointer transition-colors"
                  >
                    <span className="text-xl font-bold text-primary mb-1">ES</span>
                    <span className="text-sm font-medium">Español</span>
                  </Label>
                </div>
                <div>
                  <RadioGroupItem value="it" id="lang-it" className="peer sr-only" />
                  <Label 
                    htmlFor="lang-it" 
                    className="flex flex-col items-center justify-center rounded-xl border-2 border-muted bg-muted/50 p-4 hover:bg-muted peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/10 cursor-pointer transition-colors"
                  >
                    <span className="text-xl font-bold text-primary mb-1">IT</span>
                    <span className="text-sm font-medium">Italiano</span>
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2 text-foreground font-medium">
                <User className="w-5 h-5 text-primary" />
                <span>{t('onboarding.genderLabel')}</span>
              </div>
              <RadioGroup value={gender} onValueChange={setGender} className="grid grid-cols-2 gap-3">
                <div>
                  <RadioGroupItem value="male" id="gender-male" className="peer sr-only" />
                  <Label 
                    htmlFor="gender-male" 
                    className="flex flex-col items-center justify-center rounded-xl border-2 border-muted bg-muted/50 p-4 hover:bg-muted peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/10 cursor-pointer transition-colors"
                  >
                    <User className="w-8 h-8 text-primary mb-1" />
                    <span className="text-sm font-medium">{t('onboarding.male')}</span>
                  </Label>
                </div>
                <div>
                  <RadioGroupItem value="female" id="gender-female" className="peer sr-only" />
                  <Label 
                    htmlFor="gender-female" 
                    className="flex flex-col items-center justify-center rounded-xl border-2 border-muted bg-muted/50 p-4 hover:bg-muted peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/10 cursor-pointer transition-colors"
                  >
                    <User className="w-8 h-8 text-primary mb-1" />
                    <span className="text-sm font-medium">{t('onboarding.female')}</span>
                  </Label>
                </div>
              </RadioGroup>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-3">
          <Button 
            onClick={handleContinue} 
            className="w-full h-12 text-lg"
            disabled={saveSettingsMutation.isPending}
            data-testid="button-continue-onboarding"
          >
            {saveSettingsMutation.isPending ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              t('onboarding.continue')
            )}
          </Button>
          <Button 
            variant="ghost" 
            onClick={handleSkip} 
            className="w-full"
            disabled={saveSettingsMutation.isPending}
            data-testid="button-skip-onboarding"
          >
            {t('onboarding.skip')}
          </Button>
        </div>
      </div>
    </div>
  );
}
