import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";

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
            <Button
              onClick={() => onOpenChange(false)}
              className="w-full"
              variant="default"
              data-testid="button-listening-complete-close"
            >
              {t('listeningComplete.close')}
            </Button>

            <a
              href="https://wa.me/18458006491?text=I%20want%20daily%20reminders"
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              <Button
                variant="ghost"
                className="w-full text-xs text-muted-foreground hover:text-primary"
                data-testid="button-listening-complete-reminders"
              >
                {t('listeningComplete.reminders')}
              </Button>
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
