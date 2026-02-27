import { useTranslation } from "react-i18next";

export default function PresenceExplanationBlock() {
  const { t } = useTranslation();

  return (
    <div className="py-10 sm:py-14" data-testid="section-presence-explanation">
      <div className="max-w-md mx-auto text-center space-y-3.5 px-4">
        <p className="text-sm text-muted-foreground leading-relaxed">
          {t('presence.line1')}
        </p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {t('presence.line2')}
        </p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {t('presence.line3')}
        </p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {t('presence.line4')}
        </p>
      </div>
    </div>
  );
}
