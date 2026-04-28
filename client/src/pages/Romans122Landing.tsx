import { useEffect, useRef, useState } from "react";
import bookIconPath from "@assets/romans_logo_1777382642012.png";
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
      className={`inline-flex items-center gap-2.5 rounded-full font-bold transition-all hover:opacity-90 hover:scale-105 active:scale-95 ${padding} ${text}`}
      style={{ background: GOLD, color: BG, boxShadow: `0 0 24px rgba(212,175,55,0.35)` }}
    >
      <AppleIcon />
      {label}
    </a>
  );
}

function useFadeIn(threshold = 0.12) {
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
        transform: visible ? "translateY(0)" : "translateY(28px)",
        transition: `opacity 0.7s ease ${delay}ms, transform 0.7s ease ${delay}ms`,
      }}
    >
      {children}
    </div>
  );
}

function GoldCircle({ number }: { number: number }) {
  return (
    <div
      className="flex-shrink-0 w-14 h-14 rounded-full flex items-center justify-center font-bold text-xl"
      style={{
        background: `radial-gradient(circle at 35% 35%, rgba(212,175,55,0.95), rgba(180,140,20,1))`,
        color: BG,
        boxShadow: `0 0 20px rgba(212,175,55,0.30)`,
      }}
    >
      {number}
    </div>
  );
}

function Divider() {
  return (
    <div className="flex items-center gap-4 my-2">
      <div className="flex-1 h-px" style={{ background: `linear-gradient(to right, transparent, rgba(212,175,55,0.25))` }} />
      <div className="w-1.5 h-1.5 rounded-full" style={{ background: GOLD, opacity: 0.5 }} />
      <div className="flex-1 h-px" style={{ background: `linear-gradient(to left, transparent, rgba(212,175,55,0.25))` }} />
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
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400;1,600&display=swap');
        .r122-serif { font-family: 'Playfair Display', Georgia, serif; }
        .r122-gold { color: ${GOLD}; }
        .r122-scrollbar-hide::-webkit-scrollbar { display: none; }
        .r122-scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
        .r122-pain-card:hover { border-color: rgba(212,175,55,0.22) !important; transform: translateY(-2px); }
        .r122-pain-card { transition: border-color 0.2s, transform 0.2s; }
        @keyframes r122-wave-1 { 0%,100%{height:18px;opacity:0.18} 50%{height:52px;opacity:0.32} }
        @keyframes r122-wave-2 { 0%,100%{height:32px;opacity:0.22} 50%{height:14px;opacity:0.12} }
        @keyframes r122-wave-3 { 0%,100%{height:44px;opacity:0.28} 50%{height:22px;opacity:0.16} }
        @keyframes r122-wave-4 { 0%,100%{height:12px;opacity:0.14} 50%{height:48px;opacity:0.26} }
        @keyframes r122-wave-5 { 0%,100%{height:38px;opacity:0.24} 50%{height:16px;opacity:0.13} }
        .r122-bar { width: 3px; border-radius: 99px; background: ${GOLD}; display: inline-block; }
        .r122-bar-1 { animation: r122-wave-1 2.1s ease-in-out infinite; }
        .r122-bar-2 { animation: r122-wave-2 1.7s ease-in-out infinite; }
        .r122-bar-3 { animation: r122-wave-3 2.4s ease-in-out infinite; }
        .r122-bar-4 { animation: r122-wave-4 1.9s ease-in-out infinite; }
        .r122-bar-5 { animation: r122-wave-5 2.6s ease-in-out infinite; }
        .r122-bar-6 { animation: r122-wave-1 1.5s ease-in-out infinite 0.3s; }
        .r122-bar-7 { animation: r122-wave-3 2.0s ease-in-out infinite 0.6s; }
        .r122-bar-8 { animation: r122-wave-2 1.8s ease-in-out infinite 0.2s; }
        .r122-bar-9 { animation: r122-wave-4 2.3s ease-in-out infinite 0.5s; }
        .r122-bar-10 { animation: r122-wave-5 1.6s ease-in-out infinite 0.4s; }
        .r122-bar-11 { animation: r122-wave-1 2.2s ease-in-out infinite 0.1s; }
        .r122-bar-12 { animation: r122-wave-3 1.9s ease-in-out infinite 0.7s; }
        .r122-bar-13 { animation: r122-wave-2 2.5s ease-in-out infinite 0.3s; }
        .r122-bar-14 { animation: r122-wave-5 1.7s ease-in-out infinite 0.2s; }
        .r122-bar-15 { animation: r122-wave-4 2.1s ease-in-out infinite 0.8s; }
      `}</style>

      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <section
        className="relative flex flex-col items-center justify-center text-center px-6 pt-24 pb-28 min-h-screen"
        style={{
          background: `radial-gradient(ellipse 100% 65% at 50% 0%, rgba(212,175,55,0.16) 0%, transparent 60%), ${BG}`,
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(ellipse 120% 35% at 50% 100%, rgba(212,175,55,0.05) 0%, transparent 70%)" }}
        />

        <div className="relative z-10 flex flex-col items-center max-w-2xl mx-auto">
          <div className="mb-8 flex flex-col items-center gap-3">
            <img
              src={bookIconPath}
              alt="Romans 12:2 app icon"
              data-testid="img-app-logo"
              className="w-28 h-28 rounded-3xl shadow-2xl"
              style={{ boxShadow: `0 0 64px rgba(212,175,55,0.50), 0 8px 40px rgba(0,0,0,0.6)` }}
            />
            <span className="text-xs font-semibold tracking-[0.22em] uppercase" style={{ color: GOLD, opacity: 0.80 }}>
              Romans 12:2
            </span>
          </div>

          {/* Waveform animation behind headline */}
          <div
            className="absolute pointer-events-none select-none"
            style={{ top: "38%", left: "50%", transform: "translateX(-50%)", width: "min(520px, 90vw)", zIndex: 0 }}
            aria-hidden="true"
          >
            <div className="flex items-end justify-center gap-[5px]" style={{ height: "64px" }}>
              {[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15].map((n) => (
                <span key={n} className={`r122-bar r122-bar-${n}`} />
              ))}
            </div>
          </div>

          <h1
            className="r122-serif text-4xl sm:text-5xl md:text-[3.8rem] font-bold leading-[1.12] mb-5 relative z-10"
            data-testid="text-hero-headline"
            style={{ color: "#F0EDE6", textShadow: "0 2px 40px rgba(0,0,0,0.6)" }}
          >
            Hear Biblical Affirmations
            <br />
            <span className="r122-gold">in Your Own Voice</span>
          </h1>

          <p
            className="text-lg sm:text-xl leading-relaxed mb-10 max-w-md relative z-10"
            style={{ color: "rgba(240,237,230,0.80)" }}
            data-testid="text-hero-subheadline"
          >
            God's truth spoken as if you are saying it.
            <br />
            <span style={{ color: "rgba(240,237,230,0.60)" }}>Renew your mind in just 10 minutes a day.</span>
          </p>

          <div className="relative z-10">
            <a
              href={APP_STORE_URL}
              data-testid="link-app-store-cta-hero"
              className="inline-flex items-center gap-3 rounded-full font-bold transition-all hover:opacity-92 hover:scale-105 active:scale-95 px-10 py-5 text-lg"
              style={{
                background: GOLD,
                color: BG,
                boxShadow: `0 0 40px rgba(212,175,55,0.55), 0 8px 32px rgba(212,175,55,0.25)`,
                letterSpacing: "0.01em",
              }}
            >
              <AppleIcon />
              Get it on the App Store
            </a>
          </div>

          <p className="mt-5 text-xs tracking-wide relative z-10" style={{ color: "rgba(240,237,230,0.32)" }}>
            Free to start · iOS
          </p>
        </div>

        <div
          className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 animate-bounce"
          style={{ color: `${GOLD}55` }}
        >
          <div className="w-px h-8 mx-auto" style={{ background: `linear-gradient(to bottom, transparent, ${GOLD}55)` }} />
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </section>

      {/* ── VERSE BANNER ─────────────────────────────────────────────────── */}
      <div
        className="px-6 py-10 text-center"
        style={{ background: `rgba(212,175,55,0.07)`, borderTop: "1px solid rgba(212,175,55,0.14)", borderBottom: "1px solid rgba(212,175,55,0.14)" }}
      >
        <FadeIn>
          <blockquote
            className="r122-serif text-xl sm:text-2xl md:text-3xl font-semibold italic leading-snug max-w-3xl mx-auto"
            style={{ color: "rgba(240,237,230,0.88)" }}
            data-testid="text-verse-banner"
          >
            "Do not conform to the pattern of this world, <span className="r122-gold not-italic">but be transformed</span> by the renewing of your mind."
          </blockquote>
          <cite className="mt-4 block text-sm not-italic font-semibold tracking-widest uppercase" style={{ color: `${GOLD}90` }}>
            Romans 12:2
          </cite>
        </FadeIn>
      </div>

      {/* ── STRUGGLE ─────────────────────────────────────────────────────── */}
      <section className="px-6 py-24 max-w-5xl mx-auto">
        <FadeIn className="text-center mb-16">
          <p className="text-xs font-semibold tracking-[0.22em] uppercase mb-4" style={{ color: GOLD, opacity: 0.70 }}>
            Sound familiar?
          </p>
          <h2 className="r122-serif text-3xl sm:text-4xl md:text-5xl font-bold mb-5 leading-tight">
            Your mind is{" "}
            <span className="r122-gold">constantly pulled</span>
            {" "}away.
          </h2>
          <p className="text-base sm:text-lg max-w-xl mx-auto leading-relaxed" style={{ color: "rgba(240,237,230,0.55)" }}>
            Noise, distraction, and anxiety fill the space where peace should be. Scripture promises transformation — but passive reading rarely gets you there.
          </p>
        </FadeIn>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {[
            {
              icon: "💭",
              title: "You read, but it doesn't stick",
              body: "Words pass through your eyes and vanish before you close the app. An hour later it's gone.",
            },
            {
              icon: "🔄",
              title: "You restart the same plan",
              body: "You've begun again more times than you can count. The cycle feels impossible to break.",
            },
            {
              icon: "😮‍💨",
              title: "You feel distant — and guilty",
              body: "The shame of drifting crowds out the very peace you were trying to find.",
            },
          ].map((card, i) => (
            <FadeIn key={card.title} delay={i * 110}>
              <div
                className="r122-pain-card rounded-2xl p-7 h-full flex flex-col gap-4"
                style={{
                  background: "rgba(255,255,255,0.035)",
                  border: "1px solid rgba(255,255,255,0.07)",
                }}
                data-testid={`card-struggle-${i}`}
              >
                <span className="text-3xl">{card.icon}</span>
                <h3 className="font-semibold text-base leading-snug" style={{ color: "#F0EDE6" }}>{card.title}</h3>
                <p className="text-sm leading-relaxed flex-1" style={{ color: "rgba(240,237,230,0.52)" }}>{card.body}</p>
              </div>
            </FadeIn>
          ))}
        </div>
      </section>

      {/* ── SOLUTION ─────────────────────────────────────────────────────── */}
      <section
        className="px-6 py-28 text-center"
        style={{
          background: `radial-gradient(ellipse 90% 70% at 50% 50%, rgba(212,175,55,0.09) 0%, transparent 65%), rgba(212,175,55,0.03)`,
          borderTop: "1px solid rgba(212,175,55,0.14)",
          borderBottom: "1px solid rgba(212,175,55,0.14)",
        }}
      >
        <div className="max-w-3xl mx-auto">
          <FadeIn>
            <p className="text-xs font-semibold tracking-[0.22em] uppercase mb-6" style={{ color: GOLD, opacity: 0.72 }}>
              The difference
            </p>
            <h2 className="r122-serif text-3xl sm:text-5xl font-bold leading-tight mb-8">
              Hear scripture in{" "}
              <span className="r122-gold">your own voice</span>
              <br />
              and watch it change you.
            </h2>
            <Divider />
            <p className="text-base sm:text-lg leading-relaxed max-w-2xl mx-auto mt-8" style={{ color: "rgba(240,237,230,0.68)" }}>
              There's something that happens when you hear <em>your own voice</em> speak God's Word back to you. It doesn't sound like a stranger. It doesn't sound like a podcast. It sounds like{" "}
              <span style={{ color: GOLD }}>conviction</span> — because it is.
            </p>
            <p className="text-base sm:text-lg leading-relaxed max-w-2xl mx-auto mt-4" style={{ color: "rgba(240,237,230,0.55)" }}>
              Romans 12:2 guides you to record short scripture meditations in your own voice, then plays them back throughout your day — turning God's truth into something your soul can actually hold.
            </p>
          </FadeIn>
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────────────────── */}
      <section className="px-6 py-28 max-w-3xl mx-auto">
        <FadeIn className="text-center mb-16">
          <p className="text-xs font-semibold tracking-[0.22em] uppercase mb-4" style={{ color: GOLD, opacity: 0.70 }}>
            The practice
          </p>
          <h2 className="r122-serif text-3xl sm:text-4xl font-bold mb-3">How it works</h2>
          <p className="text-base" style={{ color: "rgba(240,237,230,0.48)" }}>Three steps. Daily. Transformative.</p>
        </FadeIn>

        <div className="flex flex-col gap-12">
          {[
            {
              step: 1,
              title: "Choose your verse",
              body: "Pick from a curated daily verse or search by topic. Every verse is paired with context so you understand what you're speaking into your life.",
            },
            {
              step: 2,
              title: "Record yourself reading it aloud",
              body: "Speaking scripture engages your whole being — mind, breath, and voice — in a way that silent reading never can. This is where transformation begins.",
            },
            {
              step: 3,
              title: "Listen back through your day",
              body: "Your recordings become a personal library of scripture in your own voice. Play them on walks, during commutes, before sleep. Let it repeat until it's yours.",
            },
          ].map((s, i) => (
            <FadeIn key={s.step} delay={i * 130}>
              <div className="flex items-start gap-7" data-testid={`card-step-${s.step}`}>
                <GoldCircle number={s.step} />
                <div className="pt-2">
                  <h3 className="font-bold text-lg mb-2" style={{ color: "#F0EDE6" }}>{s.title}</h3>
                  <p className="text-base leading-relaxed" style={{ color: "rgba(240,237,230,0.56)" }}>{s.body}</p>
                </div>
              </div>
              {i < 2 && (
                <div className="ml-7 mt-6 pl-7 border-l" style={{ borderColor: "rgba(212,175,55,0.12)", height: "24px" }} />
              )}
            </FadeIn>
          ))}
        </div>
      </section>

      {/* ── APP SCREENSHOTS ───────────────────────────────────────────────── */}
      <section className="py-24 overflow-hidden">
        <FadeIn className="text-center mb-12 px-6">
          <h2 className="r122-serif text-3xl sm:text-4xl font-bold mb-4">Built for daily rhythm</h2>
          <p className="text-base max-w-md mx-auto" style={{ color: "rgba(240,237,230,0.50)" }}>
            Clean, focused, distraction free. Every screen designed to pull you deeper into the Word.
          </p>
        </FadeIn>

        <div
          className="flex gap-5 px-8 overflow-x-auto r122-scrollbar-hide snap-x snap-mandatory"
          style={{ WebkitOverflowScrolling: "touch" }}
          data-testid="section-screenshots"
        >
          {[screenshot1Path, screenshot2Path, screenshot3Path, screenshot4Path].map((src, i) => (
            <div
              key={i}
              className="flex-shrink-0 snap-center"
              style={{ width: "clamp(200px, 55vw, 270px)" }}
              data-testid={`img-screenshot-${i}`}
            >
              <img
                src={src}
                alt={`App screenshot ${i + 1}`}
                className="w-full rounded-2xl"
                style={{
                  border: "1px solid rgba(212,175,55,0.15)",
                  boxShadow: "0 20px 60px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.04)",
                }}
              />
            </div>
          ))}
          <div className="flex-shrink-0 w-4" />
        </div>

        <p className="text-center text-xs mt-6 px-6" style={{ color: "rgba(240,237,230,0.25)" }}>
          ← Swipe to explore →
        </p>
      </section>

      {/* ── PRICING ──────────────────────────────────────────────────────── */}
      <section className="px-6 py-24">
        <div className="max-w-md mx-auto">
          <FadeIn className="text-center mb-10">
            <h2 className="r122-serif text-3xl sm:text-4xl font-bold mb-3">Simple pricing</h2>
            <p className="text-base" style={{ color: "rgba(240,237,230,0.50)" }}>One plan. Everything included.</p>
          </FadeIn>

          <FadeIn delay={100}>
            <div
              className="rounded-3xl p-10 flex flex-col items-center text-center"
              style={{
                background: "rgba(212,175,55,0.04)",
                border: `1px solid rgba(212,175,55,0.30)`,
                boxShadow: `0 0 60px rgba(212,175,55,0.10), 0 8px 32px rgba(0,0,0,0.3)`,
              }}
              data-testid="card-pricing"
            >
              <p className="text-xs font-semibold tracking-[0.2em] uppercase mb-6" style={{ color: GOLD, opacity: 0.70 }}>
                Full Access
              </p>

              <div className="mb-2 flex items-end gap-2 justify-center">
                <span className="r122-serif text-6xl font-bold r122-gold leading-none">$9.99</span>
                <span className="text-sm pb-2" style={{ color: "rgba(240,237,230,0.45)" }}>/month</span>
              </div>
              <p className="text-xs mb-8" style={{ color: "rgba(240,237,230,0.35)" }}>
                or save with annual billing
              </p>

              <ul className="text-sm space-y-4 mb-10 text-left w-full">
                {[
                  "Full verse library with context",
                  "Personal audio scripture library",
                  "Daily verse reminders",
                  "Offline playback",
                ].map((feature) => (
                  <li key={feature} className="flex items-center gap-4" data-testid={`text-pricing-feature-${feature.replace(/\s+/g, "-").toLowerCase()}`}>
                    <span
                      className="w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold"
                      style={{ background: GOLD, color: BG }}
                    >
                      ✓
                    </span>
                    <span style={{ color: "rgba(240,237,230,0.80)" }}>{feature}</span>
                  </li>
                ))}
              </ul>

              <AppStoreCTA size="lg" label="Get it on the App Store" />
              <p className="mt-4 text-xs" style={{ color: "rgba(240,237,230,0.32)" }}>
                Cancel anytime
              </p>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ── CLOSING ──────────────────────────────────────────────────────── */}
      <section
        className="px-6 py-32 text-center"
        style={{
          background: `radial-gradient(ellipse 80% 65% at 50% 50%, rgba(212,175,55,0.13) 0%, transparent 68%), ${BG}`,
          borderTop: "1px solid rgba(212,175,55,0.12)",
        }}
      >
        <div className="max-w-2xl mx-auto">
          <FadeIn>
            <img
              src={bookIconPath}
              alt="Romans 12:2"
              className="w-16 h-16 rounded-2xl mx-auto mb-10"
              style={{ boxShadow: `0 0 32px rgba(212,175,55,0.35)` }}
            />
            <blockquote
              className="r122-serif text-2xl sm:text-3xl md:text-4xl font-semibold italic leading-snug mb-4"
              style={{ color: "#F0EDE6" }}
              data-testid="text-closing-quote"
            >
              "Do not conform to the pattern of this world,{" "}
              <span className="r122-gold not-italic">but be transformed</span>
              {" "}by the renewing of your mind."
            </blockquote>
            <cite className="text-sm not-italic font-semibold tracking-[0.2em] uppercase mb-12 block" style={{ color: `${GOLD}80` }}>
              Romans 12:2
            </cite>

            <Divider />

            <p className="text-lg leading-relaxed mt-10 mb-12 max-w-lg mx-auto" style={{ color: "rgba(240,237,230,0.62)" }}>
              Transformation doesn't come from reading more. It comes from <span style={{ color: GOLD }}>hearing</span> — really hearing — what God says about you.
              <br /><br />
              Start with your own voice. Start today.
            </p>

            <AppStoreCTA size="lg" />
          </FadeIn>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────────────── */}
      <footer
        className="px-6 py-8 text-center text-xs"
        style={{ color: "rgba(240,237,230,0.24)", borderTop: "1px solid rgba(255,255,255,0.04)" }}
      >
        <p>© {new Date().getFullYear()} Romans 12:2 · All rights reserved.</p>
      </footer>
    </div>
  );
}
