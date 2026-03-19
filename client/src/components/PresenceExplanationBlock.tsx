import { useTranslation } from "react-i18next";

export default function PresenceExplanationBlock() {
  const { t } = useTranslation();

  const lines = [
    t('presence.line1'),
    t('presence.line2'),
    t('presence.focal'),
    t('presence.line4'),
  ];

  return (
    <div className="py-6 sm:py-8" data-testid="section-presence-explanation">
      <div className="max-w-xs mx-auto space-y-3 px-4">
        {lines.map((line, i) => (
          <p key={i} className="text-sm text-foreground/75 leading-relaxed text-center font-medium">
            {line}
          </p>
        ))}
        <p className="text-[10px] text-muted-foreground/35 text-center pt-1 tracking-wide">
          Romans 10:17
        </p>
      </div>
    </div>
  );
}
