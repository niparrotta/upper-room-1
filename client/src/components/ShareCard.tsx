import { useState, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, Copy, Check } from "lucide-react";
import { SiWhatsapp, SiX, SiFacebook, SiTiktok, SiInstagram } from "react-icons/si";
import html2canvas from "html2canvas";
import shareCardBg from "../assets/images/share-card-bg.png";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";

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

export function ShareCard({ open, onOpenChange, totalTime, readingName }: ShareCardProps) {
  const { t } = useTranslation();
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const timeFormatted = formatTotalTime(totalTime);
  const hashtags = "#FatherFirst #TheUpperRoom #UpperRoomCommunity";
  const displayReading = readingName || t('share.scripture', 'Scripture');

  const shareText = readingName
    ? t('share.shareTextWithTrack', "I spent {{time}} with FATHER reading {{track}} in the Upper Room\n\n{{hashtags}}", { track: displayReading, time: timeFormatted, hashtags })
    : t('share.shareTextNoTrack', "I spent {{time}} with FATHER in the Upper Room\n\n{{hashtags}}", { time: timeFormatted, hashtags });

  const shareUrl = typeof window !== "undefined" ? window.location.origin + "/landing" : "";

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

  const handleNativeShare = useCallback(async () => {
    const blob = await generateImage();
    if (!blob) return;
    const file = new File([blob], "the-upper-room-share.png", { type: "image/png" });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          text: `${shareText}\n${shareUrl}`,
          files: [file],
        });
        return true;
      } catch (err: any) {
        if (err.name !== "AbortError") {
          console.error("Native share failed:", err);
        }
        return false;
      }
    }
    return false;
  }, [generateImage, shareText, shareUrl]);

  const handleWhatsApp = useCallback(async () => {
    const shared = await handleNativeShare();
    if (shared) return;
    const encoded = encodeURIComponent(`${shareText}\n${shareUrl}`);
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      window.location.href = `whatsapp://send?text=${encoded}`;
    } else {
      window.open(`https://wa.me/?text=${encoded}`, "_blank");
    }
  }, [handleNativeShare, shareText, shareUrl]);

  const handleInstagram = useCallback(async () => {
    const shared = await handleNativeShare();
    if (shared) return;
    await handleDownload();
    handleCopyText();
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      setTimeout(() => {
        window.location.href = "instagram://app";
      }, 300);
    }
  }, [handleNativeShare, handleDownload, handleCopyText]);

  const handleFacebook = useCallback(async () => {
    const shared = await handleNativeShare();
    if (shared) return;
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
  }, [handleNativeShare, shareUrl]);

  const handleTwitter = useCallback(async () => {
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

  const handleTikTok = useCallback(async () => {
    const shared = await handleNativeShare();
    if (shared) return;
    await handleDownload();
    handleCopyText();
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      setTimeout(() => {
        window.location.href = "snssdk1233://";
      }, 300);
    }
  }, [handleNativeShare, handleDownload, handleCopyText]);

  const mainMessage = readingName
    ? t('share.cardMessageWithReading', 'I spent {{time}} with FATHER reading {{reading}} in the Upper Room', { time: timeFormatted, reading: displayReading })
    : t('share.cardMessageNoReading', 'I spent {{time}} with FATHER in the Upper Room', { time: timeFormatted });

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
                  background: "linear-gradient(to bottom, rgba(10,10,30,0.6) 0%, rgba(10,10,30,0.3) 40%, rgba(10,10,30,0.5) 70%, rgba(10,10,30,0.85) 100%)",
                }}
              />

              <div
                style={{
                  position: "absolute",
                  top: 24,
                  left: 0,
                  right: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <img
                  src={logoImage}
                  alt="The Upper Room"
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 12,
                    objectFit: "cover",
                    boxShadow: "0 2px 8px rgba(0,0,0,0.4)",
                  }}
                  crossOrigin="anonymous"
                />
                <div
                  style={{
                    display: "inline-block",
                    background: "rgba(212, 175, 55, 0.9)",
                    padding: "4px 16px",
                    borderRadius: 16,
                  }}
                >
                  <span
                    style={{
                      fontFamily: "serif",
                      fontSize: 12,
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
                  top: "50%",
                  left: 0,
                  right: 0,
                  transform: "translateY(-50%)",
                  textAlign: "center",
                  padding: "0 28px",
                }}
              >
                <div
                  style={{
                    width: 48,
                    height: 2,
                    background: "rgba(212, 175, 55, 0.8)",
                    margin: "0 auto 16px",
                  }}
                />
                <p
                  style={{
                    fontFamily: "serif",
                    fontSize: 20,
                    fontWeight: 700,
                    color: "#ffffff",
                    lineHeight: 1.4,
                    margin: "0 0 8px",
                    textShadow: "0 2px 6px rgba(0,0,0,0.6)",
                  }}
                >
                  {mainMessage}
                </p>
                <div
                  style={{
                    width: 48,
                    height: 2,
                    background: "rgba(212, 175, 55, 0.8)",
                    margin: "16px auto 0",
                  }}
                />
              </div>

              <div
                style={{
                  position: "absolute",
                  bottom: 24,
                  left: 0,
                  right: 0,
                  textAlign: "center",
                  padding: "0 24px",
                }}
              >
                <p
                  style={{
                    fontSize: 11,
                    color: "rgba(212, 175, 55, 0.9)",
                    margin: "0 0 4px",
                    fontWeight: 600,
                    letterSpacing: 1,
                  }}
                >
                  {hashtags}
                </p>
                <p
                  style={{
                    fontSize: 10,
                    color: "rgba(255,255,255,0.6)",
                    margin: 0,
                  }}
                >
                  theupperroom.replit.app
                </p>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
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
