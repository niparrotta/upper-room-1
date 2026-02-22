import { useState, useRef, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Share2, Download, ImagePlus, X } from "lucide-react";
import html2canvas from "html2canvas";
import type { AudioTrack } from "@/contexts/GlobalAudioContext";

interface ShareCardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentTrack: AudioTrack | null;
  totalTime: number;
}

function formatTotalTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  return `${mins}m`;
}

export function ShareCard({ open, onOpenChange, currentTrack, totalTime }: ShareCardProps) {
  const [userPhoto, setUserPhoto] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const handleShare = useCallback(async () => {
    const blob = await generateImage();
    if (!blob) return;

    const file = new File([blob], "the-upper-room.png", { type: "image/png" });
    const shareText = currentTrack
      ? `Today I'm listening to ${currentTrack.title} on The Upper Room\nTotal time with OUR FATHER: ${formatTotalTime(totalTime)}\n\n"Draw near to God and He will draw near to you." - James 4:8`
      : `I've spent ${formatTotalTime(totalTime)} with OUR FATHER on The Upper Room\n\n"Draw near to God and He will draw near to you." - James 4:8`;

    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          text: shareText,
          files: [file],
        });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }

    const encodedText = encodeURIComponent(shareText);
    const shareUrl = encodeURIComponent(window.location.origin + "/landing");

    const shareWindow = window.open(
      `https://wa.me/?text=${encodedText}%20${shareUrl}`,
      "_blank",
      "width=600,height=400"
    );
    if (!shareWindow) {
      handleDownload();
    }
  }, [generateImage, currentTrack, totalTime, handleDownload]);

  const trackTitle = currentTrack?.title || "Scripture";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-foreground">Share Your Journey</DialogTitle>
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
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "linear-gradient(135deg, #1a1a4e 0%, #2d1b69 30%, #1e3a5f 60%, #0f2027 100%)",
                  }}
                />
              )}

              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: userPhoto
                    ? "linear-gradient(to bottom, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0.1) 30%, rgba(0,0,0,0.5) 60%, rgba(0,0,0,0.85) 100%)"
                    : "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.3) 100%)",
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
                  top: "50%",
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
                  "Draw near to God and He will draw near to you."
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
                  — JAMES 4:8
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
                    Today I'm Listening To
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
                      Time with OUR FATHER:{" "}
                      <span style={{ fontWeight: 700, color: "#d4af37" }}>
                        {formatTotalTime(totalTime)}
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
                Remove Photo
              </Button>
            ) : (
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => fileInputRef.current?.click()}
                data-testid="button-upload-photo"
              >
                <ImagePlus className="w-4 h-4 mr-2" />
                Add Your Photo
              </Button>
            )}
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
              Save Image
            </Button>
            <Button
              className="flex-1"
              onClick={handleShare}
              disabled={isGenerating}
              data-testid="button-share-social"
            >
              <Share2 className="w-4 h-4 mr-2" />
              Share
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
