import { useState, useRef, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, X, Camera, Copy, Check } from "lucide-react";
import { SiWhatsapp, SiX, SiFacebook, SiTiktok, SiInstagram } from "react-icons/si";
import html2canvas from "html2canvas";
import type { AudioTrack } from "@/contexts/GlobalAudioContext";
import shareCardBg from "../assets/images/share-card-bg.png";

interface ShareCardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentTrack: AudioTrack | null;
  totalTime: number;
}

const VERSES = [
  { textKey: "share.verse1", text: '"Draw near to God and He will draw near to you."', refKey: "share.verseRef1", ref: "JAMES 4:8" },
  { textKey: "share.verse2", text: '"Be still, and know that I am God."', refKey: "share.verseRef2", ref: "PSALM 46:10" },
  { textKey: "share.verse3", text: '"The Lord is my shepherd; I shall not want."', refKey: "share.verseRef3", ref: "PSALM 23:1" },
  { textKey: "share.verse4", text: '"I can do all things through Christ which strengtheneth me."', refKey: "share.verseRef4", ref: "PHILIPPIANS 4:13" },
  { textKey: "share.verse5", text: '"Trust in the Lord with all thine heart."', refKey: "share.verseRef5", ref: "PROVERBS 3:5" },
  { textKey: "share.verse6", text: '"For where two or three are gathered together in my name, there am I in the midst of them."', refKey: "share.verseRef6", ref: "MATTHEW 18:20" },
  { textKey: "share.verse7", text: '"The Lord is my light and my salvation; whom shall I fear?"', refKey: "share.verseRef7", ref: "PSALM 27:1" },
  { textKey: "share.verse8", text: '"And we know that all things work together for good to them that love God."', refKey: "share.verseRef8", ref: "ROMANS 8:28" },
];

const CARD_GRADIENTS = [
  "linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)",
  "linear-gradient(135deg, #2d1b69 0%, #11998e 100%)",
  "linear-gradient(135deg, #1a1a2e 0%, #4a1942 50%, #1a1a2e 100%)",
  "linear-gradient(135deg, #0c3547 0%, #1a1a2e 50%, #2d1b69 100%)",
  "linear-gradient(135deg, #1a1a2e 0%, #1e3a5f 50%, #2e4057 100%)",
  "linear-gradient(135deg, #1a1a2e 0%, #3d1635 50%, #6b2fa0 100%)",
  "linear-gradient(135deg, #0d2137 0%, #1a1a2e 50%, #0f4c5c 100%)",
  "linear-gradient(135deg, #1a1a2e 0%, #2c3e50 50%, #34495e 100%)",
];

function formatTotalTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  return `${mins}m`;
}

function getRandomIndex(max: number): number {
  return Math.floor(Math.random() * max);
}

export function ShareCard({ open, onOpenChange, currentTrack, totalTime }: ShareCardProps) {
  const { t } = useTranslation();
  const [userPhoto, setUserPhoto] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { verse, gradient } = useMemo(() => {
    const vIdx = getRandomIndex(VERSES.length);
    const gIdx = getRandomIndex(CARD_GRADIENTS.length);
    return { verse: VERSES[vIdx], gradient: CARD_GRADIENTS[gIdx] };
  }, [open]);

  const handlePhotoUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setUserPhoto(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const removePhoto = useCallback(() => {
    setUserPhoto(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const generateImage = useCallback(async (): Promise<Blob | null> => {
    if (!cardRef.current) return null;
    setIsGenerating(true);
    try {
      const canvas = await html2canvas(cardRef.current, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: null,
        width: 400,
        height: 500,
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

  const trackTitle = currentTrack?.title || t('share.scripture', 'Scripture');
  const timeFormatted = formatTotalTime(totalTime);
  const hashtags = "#FatherFirst #TheUpperRoom #UpperRoomCommunity";

  const verseText = t(verse.textKey, verse.text);
  const verseRef = t(verse.refKey, verse.ref);

  const shareText = currentTrack
    ? t('share.shareTextWithTrack', "Today I'm listening to {{track}} on The Upper Room website and I've spent {{time}} with OUR FATHER so far\n\n{{verse}} - {{verseRef}}\n\n{{hashtags}}", { track: trackTitle, time: timeFormatted, hashtags, verse: verseText, verseRef })
    : t('share.shareTextNoTrack', "I've spent {{time}} with OUR FATHER on The Upper Room website\n\n{{verse}} - {{verseRef}}\n\n{{hashtags}}", { time: timeFormatted, hashtags, verse: verseText, verseRef });

  const shareUrl = typeof window !== "undefined" ? window.location.origin + "/landing" : "";

  const handleCopyText = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = `${shareText}\n${shareUrl}`;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [shareText, shareUrl]);

  const handleWhatsApp = useCallback(() => {
    const encoded = encodeURIComponent(`${shareText}\n${shareUrl}`);
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      window.location.href = `whatsapp://send?text=${encoded}`;
    } else {
      window.open(`https://wa.me/?text=${encoded}`, "_blank");
    }
  }, [shareText, shareUrl]);

  const handleTwitter = useCallback(() => {
    const text = encodeURIComponent(shareText);
    const url = encodeURIComponent(shareUrl);
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    const webUrl = `https://twitter.com/intent/tweet?text=${text}&url=${url}`;
    if (isMobile) {
      const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
      const deepLink = isIOS
        ? `twitter://post?message=${text}`
        : `intent://post?message=${text}#Intent;scheme=twitter;package=com.twitter.android;end`;
      window.location.href = deepLink;
      setTimeout(() => { window.open(webUrl, "_blank"); }, 800);
    } else {
      window.open(webUrl, "_blank");
    }
  }, [shareText, shareUrl]);

  const handleFacebook = useCallback(() => {
    const url = encodeURIComponent(shareUrl);
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    const webUrl = `https://www.facebook.com/sharer/sharer.php?u=${url}`;
    if (isMobile) {
      const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
      const deepLink = isIOS
        ? `fb://facewebmodal/f?href=${encodeURIComponent(`https://www.facebook.com/sharer/sharer.php?u=${url}`)}`
        : `intent://share#Intent;scheme=facebook;package=com.facebook.katana;S.android.intent.extra.TEXT=${url};end`;
      window.location.href = deepLink;
      setTimeout(() => { window.open(webUrl, "_blank"); }, 800);
    } else {
      window.open(webUrl, "_blank");
    }
  }, [shareUrl]);

  const handleInstagram = useCallback(async () => {
    await handleDownload();
    handleCopyText();
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      setTimeout(() => {
        window.location.href = "instagram://app";
      }, 300);
    }
  }, [handleDownload, handleCopyText]);

  const handleTikTok = useCallback(async () => {
    await handleDownload();
    handleCopyText();
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      setTimeout(() => {
        window.location.href = "snssdk1233://";
      }, 300);
    }
  }, [handleDownload, handleCopyText]);

  const listeningToLabel = t('share.todayImListeningTo', "Today I'm Listening To");
  const timeWithFatherLabel = t('share.timeIveSpent', "Time I've Spent with OUR FATHER");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-card border-border max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground">{t('share.title', 'Share Your Journey')}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex justify-center">
            <div
              ref={cardRef}
              style={{ width: 400, height: 500, position: "relative", overflow: "hidden", borderRadius: 16 }}
            >
              {userPhoto ? (
                <img
                  src={userPhoto}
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
              ) : (
                <>
                  <img
                    src={shareCardBg}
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
                      background: gradient,
                      opacity: 0.7,
                    }}
                  />
                </>
              )}

              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: userPhoto
                    ? "linear-gradient(to bottom, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0.1) 30%, rgba(0,0,0,0.5) 60%, rgba(0,0,0,0.85) 100%)"
                    : "linear-gradient(to bottom, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.05) 30%, rgba(0,0,0,0.3) 60%, rgba(0,0,0,0.7) 100%)",
                }}
              />

              <div
                style={{
                  position: "absolute",
                  top: 24,
                  left: 0,
                  right: 0,
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    display: "inline-block",
                    background: "rgba(212, 175, 55, 0.9)",
                    padding: "6px 20px",
                    borderRadius: 20,
                  }}
                >
                  <span
                    style={{
                      fontFamily: "serif",
                      fontSize: 14,
                      fontWeight: 700,
                      color: "#1a1a2e",
                      letterSpacing: 2,
                      textTransform: "uppercase",
                    }}
                  >
                    The Upper Room
                  </span>
                </div>
              </div>

              <div
                style={{
                  position: "absolute",
                  top: "42%",
                  left: 0,
                  right: 0,
                  transform: "translateY(-50%)",
                  textAlign: "center",
                  padding: "0 24px",
                }}
              >
                <div
                  style={{
                    width: 48,
                    height: 2,
                    background: "rgba(212, 175, 55, 0.8)",
                    margin: "0 auto 12px",
                  }}
                />
                <p
                  style={{
                    fontFamily: "serif",
                    fontSize: 15,
                    fontStyle: "italic",
                    color: "rgba(255,255,255,0.95)",
                    lineHeight: 1.5,
                    margin: "0 0 4px",
                    textShadow: "0 1px 4px rgba(0,0,0,0.5)",
                  }}
                >
                  {verseText}
                </p>
                <p
                  style={{
                    fontSize: 11,
                    color: "rgba(212, 175, 55, 0.9)",
                    margin: 0,
                    fontWeight: 600,
                    letterSpacing: 1,
                    textShadow: "0 1px 4px rgba(0,0,0,0.5)",
                  }}
                >
                  — {verseRef}
                </p>
                <div
                  style={{
                    width: 48,
                    height: 2,
                    background: "rgba(212, 175, 55, 0.8)",
                    margin: "12px auto 0",
                  }}
                />
              </div>

              <div
                style={{
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  padding: "24px",
                }}
              >
                <div
                  style={{
                    background: "rgba(255,255,255,0.12)",
                    backdropFilter: "blur(10px)",
                    borderRadius: 12,
                    padding: "16px 20px",
                    border: "1px solid rgba(255,255,255,0.15)",
                  }}
                >
                  <p
                    style={{
                      fontSize: 11,
                      color: "rgba(212, 175, 55, 0.9)",
                      margin: "0 0 4px",
                      fontWeight: 600,
                      letterSpacing: 1,
                      textTransform: "uppercase",
                    }}
                  >
                    {listeningToLabel}
                  </p>
                  <p
                    data-testid="text-share-track-title"
                    style={{
                      fontSize: 18,
                      fontWeight: 700,
                      color: "#ffffff",
                      margin: "0 0 12px",
                      textShadow: "0 1px 3px rgba(0,0,0,0.3)",
                    }}
                  >
                    {trackTitle}
                  </p>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: "#d4af37",
                      }}
                    />
                    <p
                      data-testid="text-share-time"
                      style={{
                        fontSize: 13,
                        color: "rgba(255,255,255,0.9)",
                        margin: 0,
                      }}
                    >
                      {timeWithFatherLabel}:{" "}
                      <span style={{ fontWeight: 700, color: "#d4af37" }}>
                        {timeFormatted}
                      </span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePhotoUpload}
            className="hidden"
            data-testid="input-share-photo-upload"
          />

          <div className="flex gap-2">
            {userPhoto ? (
              <Button
                variant="outline"
                className="flex-1"
                onClick={removePhoto}
                data-testid="button-remove-photo"
              >
                <X className="w-4 h-4 mr-2" />
                {t('share.removePhoto', 'Remove Photo')}
              </Button>
            ) : (
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => fileInputRef.current?.click()}
                data-testid="button-upload-photo"
              >
                <Camera className="w-4 h-4 mr-2" />
                {t('share.useYourPhoto', 'Use Your Photo')}
              </Button>
            )}
            <Button
              variant="outline"
              className="flex-1"
              onClick={handleDownload}
              disabled={isGenerating}
              data-testid="button-download-share"
            >
              <Download className="w-4 h-4 mr-2" />
              {t('share.saveImage', 'Save Image')}
            </Button>
          </div>

          <div>
            <p className="text-xs text-muted-foreground mb-2 text-center">{t('share.shareTo', 'Share to')}</p>
            <div className="grid grid-cols-6 gap-1.5">
              <Button
                variant="outline"
                size="sm"
                className="flex flex-col items-center gap-1 h-auto py-2 px-1"
                onClick={handleWhatsApp}
                disabled={isGenerating}
                data-testid="button-share-whatsapp"
              >
                <SiWhatsapp className="w-5 h-5 text-green-500" />
                <span className="text-[9px]">WhatsApp</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex flex-col items-center gap-1 h-auto py-2 px-1"
                onClick={handleInstagram}
                disabled={isGenerating}
                data-testid="button-share-instagram"
              >
                <SiInstagram className="w-5 h-5 text-pink-500" />
                <span className="text-[9px]">Instagram</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex flex-col items-center gap-1 h-auto py-2 px-1"
                onClick={handleFacebook}
                disabled={isGenerating}
                data-testid="button-share-facebook"
              >
                <SiFacebook className="w-5 h-5 text-blue-600" />
                <span className="text-[9px]">Facebook</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex flex-col items-center gap-1 h-auto py-2 px-1"
                onClick={handleTwitter}
                disabled={isGenerating}
                data-testid="button-share-twitter"
              >
                <SiX className="w-5 h-5" />
                <span className="text-[9px]">X</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex flex-col items-center gap-1 h-auto py-2 px-1"
                onClick={handleTikTok}
                disabled={isGenerating}
                data-testid="button-share-tiktok"
              >
                <SiTiktok className="w-5 h-5" />
                <span className="text-[9px]">TikTok</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex flex-col items-center gap-1 h-auto py-2 px-1"
                onClick={handleCopyText}
                disabled={isGenerating}
                data-testid="button-share-copy"
              >
                {copied ? <Check className="w-5 h-5 text-green-500" /> : <Copy className="w-5 h-5" />}
                <span className="text-[9px]">{copied ? t('share.copied', 'Copied!') : t('share.copy', 'Copy')}</span>
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
