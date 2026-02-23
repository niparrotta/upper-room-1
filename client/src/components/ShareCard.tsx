import { useState, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, Copy, Check, Share2, ImagePlus, Loader2 } from "lucide-react";
import html2canvas from "html2canvas";
import shareCardBg from "../assets/images/share-card-bg.png";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import bibleSunrise from "@assets/bible-sunrise.jpg";
import bibleGarden from "@assets/bible-garden.jpg";
import bibleWater from "@assets/bible-water.jpg";
import bibleMountain from "@assets/bible-mountain.jpg";
import bibleCity from "@assets/bible-city.jpg";
import bibleField from "@assets/bible-field.jpg";
import bibleStars from "@assets/bible-stars.jpg";
import heroBeach from "../assets/images/hero-beach-walk.png";
import eveningPath from "../assets/images/evening-path.png";

interface ShareCardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  totalTime: number;
  readingName?: string;
}

function formatTotalTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hours > 0 && mins > 0) {
    return `${hours}h ${mins}m`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  return `${mins}m`;
}

const isMobile = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

const CARD_W = 360;
const CARD_H = 640;

const backgroundOptions = [
  { src: shareCardBg, label: "Default" },
  { src: heroBeach, label: "Beach" },
  { src: bibleSunrise, label: "Sunrise" },
  { src: bibleGarden, label: "Garden" },
  { src: bibleWater, label: "Water" },
  { src: bibleMountain, label: "Mountain" },
  { src: bibleStars, label: "Stars" },
  { src: bibleCity, label: "City" },
  { src: bibleField, label: "Field" },
  { src: eveningPath, label: "Evening" },
];

export function ShareCard({ open, onOpenChange, totalTime, readingName }: ShareCardProps) {
  const { t } = useTranslation();
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [selectedBg, setSelectedBg] = useState(0);
  const [uploadedPhoto, setUploadedPhoto] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeBg = uploadedPhoto || backgroundOptions[selectedBg].src;

  const timeFormatted = formatTotalTime(totalTime);
  const hashtags = "#FatherFirst #TheUpperRoom #UpperRoomCommunity";
  const displayReading = readingName || t('share.scripture', 'Scripture');

  const shareText = readingName
    ? t('share.shareTextWithTrack', "Today WE are listening to {{track}} in the Upper Room Global Community. So far I have spent {{time}} with Our FATHER\n\n{{hashtags}}", { track: displayReading, time: timeFormatted, hashtags })
    : t('share.shareTextNoTrack', "Today WE are in the Upper Room Global Community. So far I have spent {{time}} with Our FATHER\n\n{{hashtags}}", { time: timeFormatted, hashtags });

  const shareUrl = typeof window !== "undefined" ? window.location.origin + "/landing" : "";
  const fullShareText = `${shareText}\n${shareUrl}`;

  const generateImage = useCallback(async (): Promise<Blob | null> => {
    if (!cardRef.current) return null;
    setIsGenerating(true);
    try {
      const canvas = await html2canvas(cardRef.current, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: null,
        width: CARD_W,
        height: CARD_H,
      });
      return new Promise((resolve) => {
        canvas.toBlob((blob) => resolve(blob), "image/png", 1.0);
      });
    } catch (err) {
      console.error("Failed to generate image:", err);
      return null;
    } finally {
      setIsGenerating(false);
    }
  }, []);

  const generateFile = useCallback(async (): Promise<File | null> => {
    const blob = await generateImage();
    if (!blob) return null;
    return new File([blob], "the-upper-room-share.png", { type: "image/png" });
  }, [generateImage]);

  const canNativeShare = useCallback((file: File): boolean => {
    try {
      if (!navigator.share) return false;
      if (typeof navigator.canShare !== "function") return false;
      return navigator.canShare({ files: [file] });
    } catch {
      return false;
    }
  }, []);

  const handleDownload = useCallback(async () => {
    const blob = await generateImage();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "the-upper-room-share.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [generateImage]);

  const handleCopyText = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(fullShareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = fullShareText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [fullShareText]);

  const handleShare = useCallback(async () => {
    if (isMobile()) {
      const file = await generateFile();
      if (file && canNativeShare(file)) {
        try {
          await navigator.share({
            text: fullShareText,
            files: [file],
          });
          return;
        } catch (err: any) {
          if (err.name === "AbortError") return;
          console.error("Native share failed:", err);
        }
      }
    }
    await handleDownload();
    await handleCopyText();
  }, [generateFile, canNativeShare, fullShareText, handleDownload, handleCopyText]);

  const handlePhotoUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setUploadedPhoto(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const handleSelectBg = useCallback((index: number) => {
    setSelectedBg(index);
    setUploadedPhoto(null);
  }, []);

  const goldColor = "#d4af37";
  const goldGlow = "0 0 12px rgba(212, 175, 55, 0.6), 0 2px 4px rgba(0,0,0,0.5)";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px] bg-card border-border max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground">{t('share.title', 'Share Your Journey')}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1" style={{ scrollbarWidth: "none" }}>
            {backgroundOptions.map((bg, i) => (
              <button
                key={i}
                onClick={() => handleSelectBg(i)}
                className="flex-shrink-0 rounded-lg overflow-hidden transition-all"
                style={{
                  width: 44,
                  height: 44,
                  border: !uploadedPhoto && selectedBg === i
                    ? `2px solid ${goldColor}`
                    : "2px solid transparent",
                  opacity: !uploadedPhoto && selectedBg === i ? 1 : 0.6,
                }}
                data-testid={`button-bg-${bg.label.toLowerCase()}`}
              >
                <img
                  src={bg.src}
                  alt={bg.label}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </button>
            ))}

            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex-shrink-0 rounded-lg flex items-center justify-center transition-all"
              style={{
                width: 44,
                height: 44,
                border: uploadedPhoto
                  ? `2px solid ${goldColor}`
                  : "2px solid rgba(255,255,255,0.15)",
                background: uploadedPhoto ? "transparent" : "rgba(255,255,255,0.05)",
                opacity: uploadedPhoto ? 1 : 0.7,
              }}
              data-testid="button-upload-photo"
            >
              {uploadedPhoto ? (
                <img
                  src={uploadedPhoto}
                  alt="Your photo"
                  style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 6 }}
                />
              ) : (
                <ImagePlus className="w-5 h-5 text-muted-foreground" />
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
              data-testid="input-photo-upload"
            />
          </div>

          <div className="flex justify-center">
            <div
              ref={cardRef}
              style={{
                width: CARD_W,
                height: CARD_H,
                position: "relative",
                overflow: "hidden",
                borderRadius: 24,
              }}
            >
              <img
                src={activeBg}
                alt=""
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
                crossOrigin="anonymous"
              />

              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "linear-gradient(to bottom, rgba(10,10,30,0.6) 0%, rgba(10,10,30,0.3) 30%, rgba(10,10,30,0.35) 55%, rgba(10,10,30,0.85) 100%)",
                }}
              />

              <div
                style={{
                  position: "absolute",
                  top: 28,
                  left: 0,
                  right: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <img
                  src={logoImage}
                  alt="The Upper Room"
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 14,
                    objectFit: "cover",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
                    border: "2px solid rgba(212, 175, 55, 0.5)",
                  }}
                  crossOrigin="anonymous"
                />
                <p
                  style={{
                    fontFamily: "'Georgia', 'Times New Roman', serif",
                    fontSize: 18,
                    fontWeight: 700,
                    color: goldColor,
                    letterSpacing: 3,
                    textTransform: "uppercase",
                    margin: 0,
                    textShadow: "0 2px 8px rgba(0,0,0,0.5)",
                  }}
                >
                  The Upper Room
                </p>
              </div>

              <div
                style={{
                  position: "absolute",
                  top: 170,
                  left: 20,
                  right: 20,
                  display: "flex",
                  flexDirection: "column",
                  gap: 18,
                }}
              >
                <div
                  style={{
                    background: "rgba(0,0,0,0.35)",
                    backdropFilter: "blur(16px)",
                    borderRadius: 16,
                    padding: "24px 22px",
                    border: "1px solid rgba(212, 175, 55, 0.3)",
                  }}
                >
                  {readingName ? (
                    <div style={{ textAlign: "center" }}>
                      <p
                        style={{
                          fontFamily: "'Georgia', 'Times New Roman', serif",
                          fontSize: 15,
                          fontWeight: 400,
                          color: "rgba(255,255,255,0.9)",
                          lineHeight: 1.5,
                          margin: "0 0 8px 0",
                          textShadow: "0 1px 4px rgba(0,0,0,0.5)",
                        }}
                      >
                        {t('share.cardListeningTo', 'Today WE are listening to')}
                      </p>
                      <p
                        style={{
                          fontFamily: "'Georgia', 'Times New Roman', serif",
                          fontSize: 28,
                          fontWeight: 700,
                          color: goldColor,
                          lineHeight: 1.3,
                          margin: "0 0 8px 0",
                          textShadow: goldGlow,
                          letterSpacing: 1,
                        }}
                      >
                        {displayReading}
                      </p>
                      <p
                        style={{
                          fontFamily: "'Georgia', 'Times New Roman', serif",
                          fontSize: 15,
                          fontWeight: 400,
                          color: "rgba(255,255,255,0.9)",
                          lineHeight: 1.5,
                          margin: 0,
                          textShadow: "0 1px 4px rgba(0,0,0,0.5)",
                        }}
                      >
                        {t('share.cardInUpperRoom', 'in the Upper Room Global Community')}
                      </p>
                    </div>
                  ) : (
                    <p
                      style={{
                        fontFamily: "'Georgia', 'Times New Roman', serif",
                        fontSize: 17,
                        fontWeight: 400,
                        color: "#ffffff",
                        lineHeight: 1.5,
                        margin: 0,
                        textAlign: "center",
                        textShadow: "0 1px 4px rgba(0,0,0,0.5)",
                      }}
                    >
                      {t('share.cardListeningDefault', 'Today WE are in the Upper Room Global Community')}
                    </p>
                  )}
                </div>

                <div
                  style={{
                    background: "rgba(212, 175, 55, 0.15)",
                    backdropFilter: "blur(16px)",
                    borderRadius: 16,
                    padding: "24px 22px",
                    border: "1px solid rgba(212, 175, 55, 0.35)",
                  }}
                >
                  <div style={{ textAlign: "center" }}>
                    <p
                      style={{
                        fontFamily: "'Georgia', 'Times New Roman', serif",
                        fontSize: 15,
                        fontWeight: 400,
                        color: "rgba(255,255,255,0.9)",
                        lineHeight: 1.5,
                        margin: "0 0 8px 0",
                        textShadow: "0 1px 4px rgba(0,0,0,0.5)",
                      }}
                    >
                      {t('share.cardTimeSpent', 'So far I have spent')}
                    </p>
                    <p
                      style={{
                        fontFamily: "'Georgia', 'Times New Roman', serif",
                        fontSize: 36,
                        fontWeight: 700,
                        color: goldColor,
                        lineHeight: 1.2,
                        margin: "0 0 8px 0",
                        textShadow: goldGlow,
                        letterSpacing: 2,
                      }}
                    >
                      {timeFormatted}
                    </p>
                    <p
                      style={{
                        fontFamily: "'Georgia', 'Times New Roman', serif",
                        fontSize: 15,
                        fontWeight: 400,
                        color: "rgba(255,255,255,0.9)",
                        lineHeight: 1.5,
                        margin: 0,
                        textShadow: "0 1px 4px rgba(0,0,0,0.5)",
                      }}
                    >
                      {t('share.cardTimeWith', 'with Our FATHER')}
                    </p>
                  </div>
                </div>
              </div>

              <div
                style={{
                  position: "absolute",
                  bottom: 28,
                  left: 0,
                  right: 0,
                  textAlign: "center",
                  padding: "0 24px",
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 2,
                    background: "rgba(212, 175, 55, 0.6)",
                    margin: "0 auto 10px",
                  }}
                />
                <p
                  style={{
                    fontSize: 11,
                    color: "rgba(212, 175, 55, 0.85)",
                    margin: 0,
                    fontWeight: 600,
                    letterSpacing: 1,
                  }}
                >
                  {hashtags}
                </p>
              </div>
            </div>
          </div>

          <Button
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-base py-5 rounded-xl"
            onClick={handleShare}
            disabled={isGenerating}
            data-testid="button-share-native"
          >
            {isGenerating ? (
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
            ) : (
              <Share2 className="w-5 h-5 mr-2" />
            )}
            {isGenerating ? t('share.generating', 'Creating...') : t('share.shareButton', 'Share')}
          </Button>

          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1 rounded-xl"
              onClick={handleDownload}
              disabled={isGenerating}
              data-testid="button-download-share"
            >
              <Download className="w-4 h-4 mr-2" />
              {t('share.saveImage', 'Save Image')}
            </Button>
            <Button
              variant="outline"
              className="flex-1 rounded-xl"
              onClick={handleCopyText}
              disabled={isGenerating}
              data-testid="button-share-copy"
            >
              {copied ? <Check className="w-4 h-4 mr-2 text-green-500" /> : <Copy className="w-4 h-4 mr-2" />}
              {copied ? t('share.copied', 'Copied!') : t('share.copy', 'Copy')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
