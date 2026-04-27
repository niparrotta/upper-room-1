import { useEffect, useRef, useState } from "react";
import bookIconPath from "@assets/8FE6AFCF-0712-40FC-87B4-D697889F66CF_1777300976022.PNG";
import screenshot1Path from "@assets/IMG_9643_1777300976022.PNG";
import screenshot2Path from "@assets/IMG_9644_1777300976022.PNG";
import screenshot3Path from "@assets/IMG_9645_1777300976022.PNG";
import screenshot4Path from "@assets/IMG_9611_1777301891663.PNG";

const GOLD = "#D4AF37";
const BG = "#0A1428";
const APP_STORE_URL = "#";

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 flex-shrink-0">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
    </svg>
  );
}

function AppStoreCTA({ size = "md", label = "Get it on the App Store" }: { size?: "sm" | "md" | "lg"; label?: string }) {
  const padding = size === "lg" ? "px-8 py-4" : size === "sm" ? "px-5 py-2.5" : "px-6 py-3";
  const text = size === "lg" ? "text-base" : "text-sm";
  return (
    <a
      href={APP_STORE_URL}
      data-testid="link-app-store-cta"
      className={`inline-flex items-center gap-2.5 rounded-full font-semibold transition-opacity hover:opacity-90 active:opacity-75 ${padding} ${text}`}
      style={{ background: GOLD, color: "#0A1428" }}
    >
      <AppleIcon />
      {label}
    </a>
  );
}

function useFadeIn(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);

  return { ref, visible };
}

function FadeIn({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const { ref, visible } = useFadeIn();
  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(24px)",
        transition: `opacity 0.65s ease ${delay}ms, transform 0.65s ease ${delay}ms`,
      }}
    >
      {children}
    </div>
  );
}

function GoldCircle({ number }: { number: number }) {
  return (
    <div
      className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center font-bold text-base"
      style={{ background: GOLD, color: BG }}
    >
      {number}
    </div>
  );
}

export default function Romans122Landing() {
  useEffect(() => {
    const prev = document.title;
    document.title = "Romans 12:2 — Renew Your Mind Daily in Your Own Voice";
    return () => { document.title = prev; };
  }, []);

  return (
    <div
      className="min-h-screen overflow-x-hidden"
      style={{ background: BG, color: "#F0EDE6", fontFamily: "'Inter', system-ui, sans-serif", scrollBehavior: "smooth" }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@400;600;700&display=swap');
        .r122-serif { font-family: 'Playfair Display', Georgia, serif; }
        .r122-gold { color: ${GOLD}; }
        .r122-gold-border { border-color: ${GOLD}; }
        .r122-scrollbar-hide::-webkit-scrollbar { display: none; }
        .r122-scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <section
        className="relative flex flex-col items-center justify-center text-center px-6 pt-20 pb-24 min-h-screen"
        style={{
          background: `radial-gradient(ellipse 90% 60% at 50% 10%, rgba(212,175,55,0.18) 0%, transparent 65%), ${BG}`,
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(ellipse 120% 40% at 50% 100%, rgba(212,175,55,0.06) 0%, transparent 70%)" }}
        />

        <div className="relative z-10 flex flex-col items-center max-w-2xl mx-auto">
          <div className="mb-6 flex flex-col items-center gap-3">
            <img
              src={bookIconPath}
              alt="Romans 12:2 app icon"
              data-testid="img-app-logo"
              className="w-20 h-20 rounded-2xl shadow-lg"
              style={{ boxShadow: `0 0 32px rgba(212,175,55,0.35)` }}
            />
            <span className="text-xs font-semibold tracking-[0.2em] uppercase" style={{ color: GOLD, opacity: 0.85 }}>
              Romans 12:2
            </span>
          </div>

          <h1
            className="r122-serif text-4xl sm:text-5xl md:text-6xl font-bold leading-tight mb-5"
            data-testid="text-hero-headline"
            style={{ color: "#F0EDE6" }}
          >
            Renew Your Mind{" "}
            <span className="r122-gold">Daily</span>
            <br />
            in Your Own Voice
          </h1>

          <p
            className="text-base sm:text-lg leading-relaxed mb-8 max-w-md"
            style={{ color: "rgba(240,237,230,0.68)" }}
            data-testid="text-hero-subheadline"
          >
            Speak scripture aloud. Let it sink deeper. Transform the way you think — one verse at a time.
          </p>

          <AppStoreCTA size="lg" />

          <p className="mt-4 text-xs" style={{ color: "rgba(240,237,230,0.35)" }}>
            Free to start · iOS
          </p>
        </div>

        <div
          className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 animate-bounce"
          style={{ color: `${GOLD}60` }}
        >
          <div className="w-px h-8 mx-auto" style={{ background: `linear-gradient(to bottom, transparent, ${GOLD}60)` }} />
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </section>

      {/* ── STRUGGLE ─────────────────────────────────────────────────────── */}
      <section className="px-6 py-20 max-w-5xl mx-auto">
        <FadeIn className="text-center mb-12">
          <h2 className="r122-serif text-3xl sm:text-4xl font-bold mb-4">
            Your mind is{" "}
            <span className="r122-gold">constantly pulled</span>
            {" "}away.
          </h2>
          <p className="text-base max-w-xl mx-auto leading-relaxed" style={{ color: "rgba(240,237,230,0.60)" }}>
            Noise, distraction, and anxiety fill the space where peace should be. Scripture promises transformation — but passive reading rarely gets you there.
          </p>
        </FadeIn>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {[
            {
              icon: "😔",
              title: "You read, but it doesn't stick",
              body: "Words pass through your eyes and vanish before you close the app.",
            },
            {
              icon: "🔄",
              title: "You restart the same plan",
              body: "You've begun again more times than you can count. The pattern never changes.",
            },
            {
              icon: "😮‍💨",
              title: "You feel guilty for drifting",
              body: "The shame of inconsistency crowds out the peace you were seeking.",
            },
          ].map((card, i) => (
            <FadeIn key={card.title} delay={i * 100}>
              <div
                className="rounded-2xl p-6 h-full flex flex-col gap-3"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
                data-testid={`card-struggle-${i}`}
              >
                <span className="text-2xl">{card.icon}</span>
                <h3 className="font-semibold text-base leading-snug" style={{ color: "#F0EDE6" }}>{card.title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: "rgba(240,237,230,0.55)" }}>{card.body}</p>
              </div>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* ── SOLUTION ─────────────────────────────────────────────────────── */}
      <section
        className="px-6 py-24 text-center"
        style={{ background: "rgba(212,175,55,0.05)", borderTop: "1px solid rgba(212,175,55,0.12)", borderBottom: "1px solid rgba(212,175,55,0.12)" }}
      >
        <div className="max-w-3xl mx-auto">
          <FadeIn>
            <p className="text-xs font-semibold tracking-[0.2em] uppercase mb-6" style={{ color: GOLD, opacity: 0.75 }}>
              The solution
            </p>
            <h2 className="r122-serif text-3xl sm:text-5xl font-bold leading-tight mb-6">
              Hear scripture in{" "}
              <span className="r122-gold">your own voice</span>
              <br />
              and watch it change you.
            </h2>
            <p className="text-base sm:text-lg leading-relaxed max-w-2xl mx-auto" style={{ color: "rgba(240,237,230,0.65)" }}>
              Romans 12:2 guides you to record yourself reading scripture aloud, then listens it back to you — so God's word lands with the intimacy and conviction only your own voice carries.
            </p>
          </FadeIn>
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────────────────── */}
      <section className="px-6 py-20 max-w-3xl mx-auto">
        <FadeIn className="text-center mb-12">
          <h2 className="r122-serif text-3xl sm:text-4xl font-bold mb-3">How it works</h2>
          <p className="text-sm" style={{ color: "rgba(240,237,230,0.50)" }}>Three steps. Daily. Transformative.</p>
        </FadeIn>

        <div className="flex flex-col gap-8">
          {[
            {
              step: 1,
              title: "Choose your verse",
              body: "Pick from a curated daily verse or search by topic. Every verse is paired with its context so you understand what you're speaking.",
            },
            {
              step: 2,
              title: "Record yourself reading it aloud",
              body: "Speaking scripture engages your whole being — mind, breath, and voice — in a way that silent reading never can.",
            },
            {
              step: 3,
              title: "Listen back through your day",
              body: "Your recordings become a personal library of scripture in your own voice. Play them on walks, during commutes, before bed.",
            },
          ].map((s, i) => (
            <FadeIn key={s.step} delay={i * 120}>
              <div className="flex items-start gap-5" data-testid={`card-step-${s.step}`}>
                <GoldCircle number={s.step} />
                <div>
                  <h3 className="font-semibold text-base mb-1" style={{ color: "#F0EDE6" }}>{s.title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: "rgba(240,237,230,0.58)" }}>{s.body}</p>
                </div>
              </div>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* ── APP SCREENSHOTS ───────────────────────────────────────────────── */}
      <section className="py-20 overflow-hidden">
        <FadeIn className="text-center mb-10 px-6">
          <h2 className="r122-serif text-3xl sm:text-4xl font-bold mb-3">Built for daily rhythm</h2>
          <p className="text-sm max-w-md mx-auto" style={{ color: "rgba(240,237,230,0.52)" }}>
            Clean, focused, and distraction-free — every screen is designed to pull you deeper into the Word.
          </p>
        </FadeIn>

        <div
          className="flex gap-4 px-8 overflow-x-auto r122-scrollbar-hide snap-x snap-mandatory"
          style={{ WebkitOverflowScrolling: "touch" }}
          data-testid="section-screenshots"
        >
          {[screenshot1Path, screenshot2Path, screenshot3Path, screenshot4Path].map((src, i) => (
            <div
              key={i}
              className="flex-shrink-0 snap-center"
              style={{ width: "clamp(200px, 55vw, 280px)" }}
              data-testid={`img-screenshot-${i}`}
            >
              <img
                src={src}
                alt={`App screenshot ${i + 1}`}
                className="w-full rounded-2xl shadow-2xl"
                style={{ border: "1px solid rgba(212,175,55,0.15)", boxShadow: "0 16px 48px rgba(0,0,0,0.5)" }}
              />
            </div>
          ))}
          <div className="flex-shrink-0 w-4" />
        </div>
      </section>

      {/* ── PRICING ──────────────────────────────────────────────────────── */}
      <section className="px-6 py-20">
        <div className="max-w-md mx-auto">
          <FadeIn className="text-center mb-8">
            <h2 className="r122-serif text-3xl sm:text-4xl font-bold mb-3">Simple pricing</h2>
            <p className="text-sm" style={{ color: "rgba(240,237,230,0.52)" }}>One plan. Everything included.</p>
          </FadeIn>

          <FadeIn delay={100}>
            <div
              className="rounded-3xl p-8 flex flex-col items-center text-center"
              style={{
                background: "rgba(255,255,255,0.04)",
                border: `1px solid ${GOLD}40`,
                boxShadow: `0 0 48px rgba(212,175,55,0.10)`,
              }}
              data-testid="card-pricing"
            >
              <div className="mb-1">
                <span className="r122-serif text-5xl font-bold r122-gold">$6.99</span>
                <span className="text-sm ml-1" style={{ color: "rgba(240,237,230,0.50)" }}>/month</span>
              </div>
              <p className="text-xs mb-6" style={{ color: "rgba(240,237,230,0.40)" }}>or save with annual billing</p>

              <ul className="text-sm space-y-3 mb-8 text-left w-full">
                {[
                  "Unlimited voice recordings",
                  "Full verse library with context",
                  "Personal audio scripture library",
                  "Daily verse reminders",
                  "Offline playback",
                ].map((feature) => (
                  <li key={feature} className="flex items-center gap-3" data-testid={`text-pricing-feature-${feature.replace(/\s+/g, "-").toLowerCase()}`}>
                    <span className="w-4 h-4 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold" style={{ background: GOLD, color: BG }}>✓</span>
                    <span style={{ color: "rgba(240,237,230,0.78)" }}>{feature}</span>
                  </li>
                ))}
              </ul>

              <AppStoreCTA size="md" />
              <p className="mt-3 text-xs" style={{ color: "rgba(240,237,230,0.35)" }}>7-day free trial · Cancel anytime</p>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ── CLOSING ──────────────────────────────────────────────────────── */}
      <section
        className="px-6 py-28 text-center"
        style={{
          background: `radial-gradient(ellipse 80% 60% at 50% 50%, rgba(212,175,55,0.12) 0%, transparent 70%), ${BG}`,
          borderTop: "1px solid rgba(212,175,55,0.10)",
        }}
      >
        <div className="max-w-2xl mx-auto">
          <FadeIn>
            <img
              src={bookIconPath}
              alt="Romans 12:2"
              className="w-14 h-14 rounded-xl mx-auto mb-8"
              style={{ boxShadow: `0 0 24px rgba(212,175,55,0.30)` }}
            />
            <blockquote
              className="r122-serif text-2xl sm:text-3xl font-semibold leading-snug mb-4"
              style={{ color: "#F0EDE6" }}
              data-testid="text-closing-quote"
            >
              "Do not conform to the pattern of this world,{" "}
              <span className="r122-gold">but be transformed</span>
              {" "}by the renewing of your mind."
            </blockquote>
            <cite className="text-sm not-italic mb-10 block" style={{ color: "rgba(240,237,230,0.45)" }}>
              Romans 12:2
            </cite>

            <p className="text-base leading-relaxed mb-10 max-w-lg mx-auto" style={{ color: "rgba(240,237,230,0.60)" }}>
              Transformation begins with a single voice — yours. Start renewing your mind today.
            </p>

            <AppStoreCTA size="lg" />
          </FadeIn>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────────────── */}
      <footer
        className="px-6 py-8 text-center text-xs"
        style={{ color: "rgba(240,237,230,0.28)", borderTop: "1px solid rgba(255,255,255,0.05)" }}
      >
        <p>© {new Date().getFullYear()} Romans 12:2. All rights reserved.</p>
      </footer>
    </div>
  );
}
