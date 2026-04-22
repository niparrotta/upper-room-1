import { useState, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, Share2, Loader2, X, ChevronLeft } from "lucide-react";
import html2canvas from "html2canvas";
import { APP_LOGO } from "@/lib/logo";
import bibleSunrise from "@assets/bible-sunrise.jpg";
import bibleGarden from "@assets/bible-garden.jpg";
import bibleWater from "@assets/bible-water.jpg";
import bibleMountain from "@assets/bible-mountain.jpg";
import bibleCity from "@assets/bible-city.jpg";
import bibleField from "@assets/bible-field.jpg";
import bibleStars from "@assets/bible-stars.jpg";
import heroBeach from "../assets/images/hero-beach-walk.png";
import eveningPath from "../assets/images/evening-path.png";
import shareCardBg from "../assets/images/share-card-bg.png";

function isNativePlatform(): boolean {
  try {
    return (window as any).Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}

export type ShareCardType = 'reading' | 'milestone' | 'verse';

interface ShareCardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cardType: ShareCardType;
  bookName?: string;
  chapters?: string;
  todayMinutes?: number;
  milestoneTitle?: string;
  milestoneSubtext?: string;
  milestoneHours?: string;
  verseText?: string;
  verseReference?: string;
}

const CARD_W = 360;
const CARD_H = 640;
const GOLD = "#d4af37";
const GOLD_GLOW = "0 0 14px rgba(212,175,55,0.55), 0 2px 6px rgba(0,0,0,0.5)";

const BG_OPTIONS = [
  { src: shareCardBg,   label: "Default"  },
  { src: heroBeach,     label: "Beach"    },
  { src: bibleStars,    label: "Stars"    },
  { src: bibleMountain, label: "Mountain" },
  { src: bibleWater,    label: "Water"    },
  { src: bibleSunrise,  label: "Sunrise"  },
  { src: bibleGarden,   label: "Garden"   },
  { src: bibleField,    label: "Field"    },
  { src: bibleCity,     label: "City"     },
  { src: eveningPath,   label: "Evening"  },
];

function isMobile() {
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
}

function ReadingCardContent({ chapters, todayMinutes }: { chapters: string; todayMinutes: number }) {
  const mins = todayMinutes > 0 ? `${todayMinutes} min in the Word` : null;
  return (
    <>
      <div style={{
        position: "absolute",
        top: 52,
        left: 0,
        right: 0,
        textAlign: "center",
        padding: "0 28px",
      }}>
        <p style={{
          fontFamily: "'Georgia','Times New Roman',serif",
          fontSize: 11,
          fontWeight: 400,
          color: "rgba(212,175,55,0.75)",
          letterSpacing: 4,
          textTransform: "uppercase",
          margin: 0,
        }}>
          Today's Reading
        </p>
      </div>

      <div style={{
        position: "absolute",
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "0 32px",
        gap: 20,
      }}>
        <p style={{
          fontFamily: "'Georgia','Times New Roman',serif",
          fontSize: chapters.length > 30 ? 28 : 36,
          fontWeight: 700,
          color: "#ffffff",
          lineHeight: 1.2,
          margin: 0,
          textAlign: "center",
          textShadow: GOLD_GLOW,
          letterSpacing: 1,
        }}>
          {chapters}
        </p>

        {mins && (
          <p style={{
            fontFamily: "'Georgia','Times New Roman',serif",
            fontSize: 16,
            fontWeight: 400,
            color: "rgba(212,175,55,0.9)",
            margin: 0,
            textAlign: "center",
            letterSpacing: 1,
          }}>
            {mins}
          </p>
        )}
      </div>
    </>
  );
}

function MilestoneCardContent({ title, subtext, hours }: { title: string; subtext: string; hours?: string }) {
  return (
    <div style={{
      position: "absolute",
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: "0 36px",
      gap: 16,
    }}>
      <div style={{
        width: 48,
        height: 1,
        background: `rgba(212,175,55,0.5)`,
        marginBottom: 8,
      }} />

      <p style={{
        fontFamily: "'Georgia','Times New Roman',serif",
        fontSize: title.length > 18 ? 32 : 40,
        fontWeight: 700,
        color: "#ffffff",
        lineHeight: 1.15,
        margin: 0,
        textAlign: "center",
        textShadow: GOLD_GLOW,
        letterSpacing: 1,
      }}>
        {title}
      </p>

      <p style={{
        fontFamily: "'Georgia','Times New Roman',serif",
        fontSize: 16,
        fontWeight: 400,
        fontStyle: "italic",
        color: "rgba(212,175,55,0.85)",
        margin: 0,
        textAlign: "center",
        letterSpacing: 0.5,
      }}>
        {subtext}
      </p>

      {hours && (
        <p style={{
          fontFamily: "'Georgia','Times New Roman',serif",
          fontSize: 13,
          fontWeight: 400,
          color: "rgba(255,255,255,0.5)",
          margin: 0,
          textAlign: "center",
          letterSpacing: 1,
          textTransform: "uppercase",
        }}>
          {hours}
        </p>
      )}

      <div style={{
        width: 48,
        height: 1,
        background: `rgba(212,175,55,0.5)`,
        marginTop: 8,
      }} />
    </div>
  );
}

function VerseCardContent({ verseText, verseReference }: { verseText: string; verseReference: string }) {
  const isShort = verseText.length < 120;
  return (
    <div style={{
      position: "absolute",
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: "0 36px",
      gap: 24,
    }}>
      <p style={{
        fontFamily: "'Georgia','Times New Roman',serif",
        fontSize: isShort ? 22 : 17,
        fontWeight: 400,
        fontStyle: "italic",
        color: "rgba(255,255,255,0.95)",
        lineHeight: 1.75,
        margin: 0,
        textAlign: "center",
        textShadow: "0 1px 6px rgba(0,0,0,0.6)",
      }}>
        {verseText}
      </p>

      <p style={{
        fontFamily: "'Georgia','Times New Roman',serif",
        fontSize: 13,
        fontWeight: 400,
        color: GOLD,
        margin: 0,
        textAlign: "center",
        letterSpacing: 2,
        textTransform: "uppercase",
        textShadow: "0 1px 4px rgba(0,0,0,0.5)",
      }}>
        {verseReference}
      </p>
    </div>
  );
}

function CardLogo() {
  return (
    <div style={{
      position: "absolute",
      bottom: 32,
      left: 0,
      right: 0,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 6,
    }}>
      <img
        src={APP_LOGO}
        alt=""
        crossOrigin="anonymous"
        style={{
          width: 28,
          height: 28,
          borderRadius: 7,
          objectFit: "cover",
          opacity: 0.55,
        }}
      />
      <p style={{
        fontFamily: "'Georgia','Times New Roman',serif",
        fontSize: 9,
        fontWeight: 400,
        color: "rgba(255,255,255,0.35)",
        margin: 0,
        letterSpacing: 3,
        textTransform: "uppercase",
      }}>
        The Upper Room
      </p>
    </div>
  );
}

export function ShareCard({
  open,
  onOpenChange,
  cardType,
  chapters = "",
  todayMinutes = 0,
  milestoneTitle = "",
  milestoneSubtext = "Consistency over intensity",
  milestoneHours,
  verseText = "",
  verseReference = "",
}: ShareCardProps) {
  const { t } = useTranslation();
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedBg, setSelectedBg] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);

  const activeBg = BG_OPTIONS[selectedBg].src;

  const cardTitle = cardType === 'reading'
    ? t('share.todaysReading', "Today's Reading")
    : cardType === 'milestone'
    ? t('share.milestone', 'Milestone')
    : t('share.verseCard', 'Verse Card');

  const generateBlob = useCallback(async (): Promise<Blob | null> => {
    if (!cardRef.current) return null;
    setIsGenerating(true);
    try {
      const canvas = await html2canvas(cardRef.current, {
        scale: 3,
        useCORS: true,
        allowTaint: true,
        backgroundColor: null,
        width: CARD_W,
        height: CARD_H,
        logging: false,
      });
      return new Promise((resolve) => {
        canvas.toBlob((blob) => resolve(blob), "image/png", 1.0);
      });
    } catch (err) {
      console.error("ShareCard: failed to generate image", err);
      return null;
    } finally {
      setIsGenerating(false);
    }
  }, []);

  // Convert a Blob to a base64 data URL (needed for Capacitor Filesystem)
  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        // Strip the "data:image/png;base64," prefix
        resolve(dataUrl.split(",")[1]);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

  const handleShare = useCallback(async () => {
    const blob = await generateBlob();
    if (!blob) return;

    // On native iOS/Android use Capacitor's Share plugin — the only reliable path
    if (isNativePlatform()) {
      try {
        const { Filesystem, Directory } = await import("@capacitor/filesystem");
        const { Share } = await import("@capacitor/share");
        const base64 = await blobToBase64(blob);
        const fileName = `upper-room-${Date.now()}.png`;
        await Filesystem.writeFile({
          path: fileName,
          data: base64,
          directory: Directory.Cache,
        });
        const { uri } = await Filesystem.getUri({ path: fileName, directory: Directory.Cache });
        await Share.share({
          title: "The Upper Room",
          text: "Check out my Bible journey!",
          url: uri,
          dialogTitle: "Share your progress",
        });
        return;
      } catch (err: any) {
        if (err?.name === "AbortError" || err?.message?.includes("cancel")) return;
        console.error("Native share failed:", err);
      }
    }

    // Web fallback: try Web Share API with file, then anchor download
    const file = new File([blob], "upper-room-share.png", { type: "image/png" });
    if (navigator.share && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (err: any) {
        if (err?.name === "AbortError") return;
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "upper-room-share.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [generateBlob]);

  const handleDownload = useCallback(async () => {
    const blob = await generateBlob();
    if (!blob) return;

    // On native iOS, Save Image goes through the same native share sheet
    // so the user can tap "Save Image" to the camera roll
    if (isNativePlatform()) {
      try {
        const { Filesystem, Directory } = await import("@capacitor/filesystem");
        const { Share } = await import("@capacitor/share");
        const base64 = await blobToBase64(blob);
        const fileName = `upper-room-${Date.now()}.png`;
        await Filesystem.writeFile({
          path: fileName,
          data: base64,
          directory: Directory.Cache,
        });
        const { uri } = await Filesystem.getUri({ path: fileName, directory: Directory.Cache });
        await Share.share({
          title: "Save to Photos",
          url: uri,
          dialogTitle: "Save image",
        });
        return;
      } catch (err: any) {
        if (err?.name === "AbortError" || err?.message?.includes("cancel")) return;
        console.error("Native save failed:", err);
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "upper-room-share.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [generateBlob]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px] bg-card border-border max-h-[95vh] overflow-y-auto overscroll-contain p-4">
        <DialogHeader className="pb-1">
          <DialogTitle className="text-foreground text-base">{cardTitle}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
            {BG_OPTIONS.map((bg, i) => (
              <button
                key={i}
                onClick={() => setSelectedBg(i)}
                className="flex-shrink-0 rounded-lg overflow-hidden transition-all"
                style={{
                  width: 40,
                  height: 40,
                  border: selectedBg === i ? `2px solid ${GOLD}` : "2px solid transparent",
                  opacity: selectedBg === i ? 1 : 0.55,
                }}
                data-testid={`button-bg-${bg.label.toLowerCase()}`}
              >
                <img src={bg.src} alt={bg.label} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </button>
            ))}
          </div>

          <div className="flex justify-center">
            <div
              ref={cardRef}
              style={{
                width: CARD_W,
                height: CARD_H,
                position: "relative",
                overflow: "hidden",
                borderRadius: 20,
                flexShrink: 0,
              }}
            >
              <img
                src={activeBg}
                alt=""
                crossOrigin="anonymous"
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
              />

              <div style={{
                position: "absolute",
                inset: 0,
                background: "linear-gradient(to bottom, rgba(8,12,28,0.72) 0%, rgba(8,12,28,0.45) 35%, rgba(8,12,28,0.52) 65%, rgba(8,12,28,0.88) 100%)",
              }} />

              {cardType === 'reading' && (
                <ReadingCardContent chapters={chapters} todayMinutes={todayMinutes} />
              )}
              {cardType === 'milestone' && (
                <MilestoneCardContent title={milestoneTitle} subtext={milestoneSubtext} hours={milestoneHours} />
              )}
              {cardType === 'verse' && (
                <VerseCardContent verseText={verseText} verseReference={verseReference} />
              )}

              <CardLogo />
            </div>
          </div>

          <Button
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-5 rounded-xl"
            onClick={handleShare}
            disabled={isGenerating}
            data-testid="button-share-native"
          >
            {isGenerating
              ? <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              : <Share2 className="w-5 h-5 mr-2" />
            }
            {isGenerating ? t('share.generating', 'Creating...') : t('share.shareButton', 'Share')}
          </Button>

          <Button
            variant="outline"
            className="w-full rounded-xl"
            onClick={handleDownload}
            disabled={isGenerating}
            data-testid="button-download-share"
          >
            <Download className="w-4 h-4 mr-2" />
            {t('share.saveImage', 'Save Image')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
