import { useTranslation } from "react-i18next";

export default function PresenceExplanationBlock() {
  const { t } = useTranslation();

  return (
    <div className="py-8 sm:py-10" data-testid="section-presence-explanation">
      <div className="max-w-md mx-auto space-y-5 px-4">
        <div className="space-y-2 text-left">
          <p className="text-sm text-muted-foreground/55 leading-relaxed">
            {t('presence.line1')}
          </p>
          <p className="text-sm text-muted-foreground/55 leading-relaxed">
            {t('presence.line2')}
          </p>
        </div>

        <p className="text-base sm:text-lg text-primary font-display font-semibold leading-relaxed text-center" data-testid="text-presence-focal">
          {t('presence.focal')}
        </p>

        <p className="text-sm text-foreground/80 leading-relaxed text-left">
          {t('presence.line4')}
        </p>
      </div>
    </div>
  );
}
