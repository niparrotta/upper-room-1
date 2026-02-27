import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { getLoginUrl } from "@/lib/auth-utils";

interface ListeningCompleteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ListeningCompleteModal({ open, onOpenChange }: ListeningCompleteModalProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<1 | 2>(1);

  const handleClose = (val: boolean) => {
    onOpenChange(val);
    if (!val) setStep(1);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md bg-card border-primary/15 backdrop-blur-xl p-8 text-center" data-testid="modal-listening-complete">
        {step === 1 ? (
          <div className="space-y-6">
            <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground leading-snug" data-testid="text-listening-headline">
              {t('listeningComplete.headline')}
            </h2>

            <div className="space-y-4 text-sm sm:text-base text-muted-foreground leading-relaxed">
              <p>{t('listeningComplete.reflectLine1')}</p>
              <p>{t('listeningComplete.reflectLine2')}</p>
              <p>{t('listeningComplete.reflectLine3')}</p>
              <p>{t('listeningComplete.reflectLine4')}</p>
            </div>

            <p className="text-xs text-muted-foreground/60 italic" data-testid="text-daily-habit">
              {t('listeningComplete.dailyHabit')}
            </p>

            <Button
              onClick={() => setStep(2)}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-6 text-base rounded-xl shadow-lg shadow-primary/25"
              data-testid="button-listening-continue"
            >
              {t('listeningComplete.continue')}
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground leading-snug" data-testid="text-community-headline">
              {t('listeningComplete.communityHeadline')}
            </h2>

            <div className="text-sm sm:text-base text-muted-foreground leading-relaxed text-left space-y-4">
              <p>{t('listeningComplete.communityLine1')}</p>
              <p className="text-foreground/80">{t('listeningComplete.createAccountIntro', 'Create your free account to:')}</p>
              <ul className="space-y-1.5 text-muted-foreground pl-1">
                {['communityBenefit1', 'communityBenefit2', 'communityBenefit3', 'communityBenefit4'].map(key => (
                  <li key={key} className="flex items-start gap-2">
                    <span className="text-primary mt-0.5">&#8226;</span>
                    <span>{t(`listeningComplete.${key}`)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <a href={getLoginUrl()} className="block">
                <Button
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-6 text-base rounded-xl shadow-lg shadow-primary/25"
                  data-testid="button-listening-complete-join"
                >
                  {t('listeningComplete.createAccount')}
                </Button>
              </a>

              <Button
                onClick={() => handleClose(false)}
                variant="ghost"
                className="w-full text-xs text-muted-foreground hover:text-foreground"
                data-testid="button-listening-complete-close"
              >
                {t('listeningComplete.maybeLater')}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
