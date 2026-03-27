import { useState, useEffect } from "react";
import { X, Download, Share } from "lucide-react";
import { useTranslation } from "react-i18next";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isInStandaloneMode() {
  return (
    ("standalone" in window.navigator && (window.navigator as any).standalone) ||
    window.matchMedia("(display-mode: standalone)").matches
  );
}

function isNativeApp() {
  try {
    return !!(window as any).__CAPACITOR__;
  } catch {
    return false;
  }
}

export default function InstallPrompt() {
  const { t } = useTranslation();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isInStandaloneMode() || isNativeApp()) return;

    const alreadyDismissed = localStorage.getItem("pwa-install-dismissed");
    if (alreadyDismissed) return;

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setTimeout(() => setVisible(true), 3000);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    if (isIos()) {
      setTimeout(() => {
        setShowIosHint(true);
        setVisible(true);
      }, 3000);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      dismiss();
    }
    setDeferredPrompt(null);
  };

  const dismiss = () => {
    setDismissed(true);
    setVisible(false);
    localStorage.setItem("pwa-install-dismissed", "1");
  };

  if (dismissed || !visible) return null;

  return (
    <div
      className="fixed bottom-20 left-4 right-4 z-50 md:left-auto md:right-6 md:w-80"
      style={{ animation: "slideUp 0.3s ease-out" }}
    >
      <style>{`
        @keyframes slideUp {
          from { transform: translateY(20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
      `}</style>

      <div
        className="rounded-xl border p-4 shadow-2xl"
        style={{
          background: "linear-gradient(135deg, #0f2344 0%, #081225 100%)",
          borderColor: "rgba(184, 134, 11, 0.4)",
          boxShadow: "0 8px 32px rgba(0,0,0,0.5), 0 0 0 1px rgba(184,134,11,0.15)",
        }}
      >
        <button
          onClick={dismiss}
          data-testid="button-install-dismiss"
          className="absolute top-3 right-3 text-white/40 hover:text-white/80 transition-colors"
        >
          <X size={16} />
        </button>

        <div className="flex items-start gap-3 pr-4">
          <div
            className="w-10 h-10 rounded-lg flex-shrink-0 flex items-center justify-center"
            style={{ background: "rgba(184,134,11,0.15)", border: "1px solid rgba(184,134,11,0.3)" }}
          >
            <img src="/icon-192.png" alt="Upper Room" className="w-7 h-7 rounded-md" />
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-white font-semibold text-sm leading-tight">
              {t("installPrompt.title", "Add to Home Screen")}
            </p>

            {showIosHint ? (
              <p className="text-white/60 text-xs mt-1 leading-snug">
                {t(
                  "installPrompt.iosHint",
                  'Tap the share icon below, then "Add to Home Screen"'
                )}&nbsp;
                <Share size={11} className="inline-block" />
              </p>
            ) : (
              <p className="text-white/60 text-xs mt-1 leading-snug">
                {t(
                  "installPrompt.subtitle",
                  "Install The Upper Room for quick access and offline use"
                )}
              </p>
            )}

            {!showIosHint && deferredPrompt && (
              <button
                onClick={handleInstall}
                data-testid="button-install-app"
                className="mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                style={{
                  background: "linear-gradient(135deg, #b8860b, #d4a017)",
                  color: "#0f172a",
                }}
              >
                <Download size={13} />
                {t("installPrompt.installButton", "Install App")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
