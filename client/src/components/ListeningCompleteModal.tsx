import { useState, useEffect } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { getLoginUrl } from "@/lib/auth-utils";
import { useLocation } from "wouter";
import { CheckCircle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface ListeningCompleteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isAuthenticated?: boolean;
  showFullModal?: boolean;
}

export function ListeningCompleteModal({ open, onOpenChange, isAuthenticated, showFullModal = true }: ListeningCompleteModalProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<1 | 2>(1);
  const [, navigate] = useLocation();

  useEffect(() => {
    if (open && isAuthenticated && showFullModal) {
      apiRequest('POST', '/api/progress/journey/modal-shown', {}).catch(() => {});
    }
  }, [open, isAuthenticated, showFullModal]);

  const handleClose = (val: boolean) => {
    onOpenChange(val);
    if (!val) setStep(1);
  };

  if (isAuthenticated && !showFullModal) {
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-sm bg-card border-primary/15 backdrop-blur-xl p-8 text-center" data-testid="modal-listening-complete-brief">
          <div className="space-y-5">
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center">
                <CheckCircle className="w-10 h-10 text-green-500" />
              </div>
            </div>
            <h2 className="text-lg font-display font-bold text-foreground" data-testid="text-saved-brief">
              {t('listeningComplete.savedToProgress')}
            </h2>
            <Button
              onClick={() => handleClose(false)}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-5 text-base rounded-xl"
              data-testid="button-listening-brief-continue"
            >
              {t('listeningComplete.continue')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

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
        ) : isAuthenticated ? (
          <div className="space-y-6">
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center">
                <CheckCircle className="w-10 h-10 text-green-500" />
              </div>
            </div>

            <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground leading-snug" data-testid="text-saved-headline">
              {t('listeningComplete.savedToProgress')}
            </h2>

            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('listeningComplete.communityLine1')}
            </p>

            <div className="space-y-3">
              <Button
                onClick={() => handleClose(false)}
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-6 text-base rounded-xl shadow-lg shadow-primary/25"
                data-testid="button-listening-complete-continue"
              >
                {t('listeningComplete.continue')}
              </Button>

              <Button
                onClick={() => {
                  handleClose(false);
                  navigate('/profile');
                }}
                variant="ghost"
                className="w-full text-sm text-muted-foreground hover:text-foreground"
                data-testid="button-view-progress"
              >
                {t('listeningComplete.viewProgress')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground leading-snug" data-testid="text-community-headline">
              {t('listeningComplete.communityHeadline')}
            </h2>

            <div className="text-sm text-muted-foreground leading-relaxed text-left space-y-4">
              <p>{t('listeningComplete.communityLine1')}</p>
              <p className="text-foreground/75">{t('listeningComplete.createAccountIntro', 'Create your free account to:')}</p>
              <ul className="space-y-1.5 text-muted-foreground pl-1">
                {['communityBenefit1', 'communityBenefit2', 'communityBenefit3', 'communityBenefit4'].map(key => (
                  <li key={key} className="flex items-start gap-2">
                    <span className="text-primary mt-0.5">&#8226;</span>
                    <span>{t(`listeningComplete.${key}`)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5 pt-1">
              <p className="text-xs text-muted-foreground/60 text-center leading-snug" data-testid="text-progress-not-saved">
                {t('earlySignup.progressWarning')}
              </p>
              <a href={getLoginUrl()} className="block">
                <Button
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-6 text-base rounded-xl shadow-lg shadow-primary/25"
                  data-testid="button-listening-complete-join"
                >
                  {t('listeningComplete.createAccount')}
                </Button>
              </a>
              <p className="text-center text-[11px] text-muted-foreground/40" data-testid="text-track-time-modal">
                {t('earlySignup.trackTime')}
              </p>
              <Button
                onClick={() => handleClose(false)}
                variant="ghost"
                className="w-full text-xs text-muted-foreground/50 hover:text-muted-foreground py-2"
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
