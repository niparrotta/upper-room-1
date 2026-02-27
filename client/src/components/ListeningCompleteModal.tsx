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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-card border-primary/15 backdrop-blur-xl p-8 text-center" data-testid="modal-listening-complete">
        <div className="space-y-6">
          <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground leading-snug" data-testid="text-listening-headline">
            {t('listeningComplete.headline')}
          </h2>

          <div className="space-y-3 text-sm sm:text-base text-muted-foreground leading-relaxed">
            <p>{t('listeningComplete.line1')}</p>
            <p>{t('listeningComplete.line2')}</p>
            <p className="text-foreground/80 font-medium">{t('listeningComplete.line3')}</p>
            <p className="text-foreground/80 font-medium">{t('listeningComplete.line4')}</p>
            <p className="text-foreground/80 font-medium">{t('listeningComplete.line5')}</p>
          </div>

          <div className="space-y-3">
            <a href={getLoginUrl()} className="block">
              <Button
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-6 text-base rounded-xl shadow-lg shadow-primary/25"
                data-testid="button-listening-complete-join"
              >
                {t('listeningComplete.join')}
              </Button>
            </a>

            <Button
              onClick={() => onOpenChange(false)}
              variant="ghost"
              className="w-full text-xs text-muted-foreground hover:text-foreground"
              data-testid="button-listening-complete-close"
            >
              {t('listeningComplete.close')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
