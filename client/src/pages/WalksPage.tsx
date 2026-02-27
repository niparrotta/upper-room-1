import { useTranslation } from "react-i18next";
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import heroImage from "../assets/images/hero-beach-walk.png";
import communityImage from "../assets/images/community-walk.png";
import { Check, Headphones, MapPin, Clock, Footprints, Globe, Users, Loader2, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { SiWhatsapp, SiInstagram } from "react-icons/si";
import { trackEvent } from "@/lib/track";
import { useQuery } from "@tanstack/react-query";
import type { WalkEvent } from "@shared/schema";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const WHATSAPP_NUMBER = "18458006491";

const DAY_KEYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
const ALL_DAY_NAMES: Record<string, string[]> = {
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  es: ['Lunes', 'Martes', 'Mi\u00e9rcoles', 'Jueves', 'Viernes', 'S\u00e1bado', 'Domingo'],
  it: ['Lunedi', 'Martedi', 'Mercoledi', 'Giovedi', 'Venerdi', 'Sabato', 'Domenica'],
};

function translateDayOfWeek(day: string, t: (key: string, fallback?: string) => string): string {
  if (!day) return day;
  const normalized = day.trim().toLowerCase().replace(/[\u00ec\u00ed\u00e8\u00e9\u00e0\u00e1\u00f2\u00f3\u00f9\u00fa]/g, c => {
    const map: Record<string, string> = { '\u00ec': 'i', '\u00ed': 'i', '\u00e8': 'e', '\u00e9': 'e', '\u00e0': 'a', '\u00e1': 'a', '\u00f2': 'o', '\u00f3': 'o', '\u00f9': 'u', '\u00fa': 'u' };
    return map[c] || c;
  });
  for (const lang of Object.keys(ALL_DAY_NAMES)) {
    const idx = ALL_DAY_NAMES[lang].findIndex(d =>
      d.toLowerCase().replace(/[\u00ec\u00ed\u00e8\u00e9\u00e0\u00e1\u00f2\u00f3\u00f9\u00fa]/g, c => {
        const map: Record<string, string> = { '\u00ec': 'i', '\u00ed': 'i', '\u00e8': 'e', '\u00e9': 'e', '\u00e0': 'a', '\u00e1': 'a', '\u00f2': 'o', '\u00f3': 'o', '\u00f9': 'u', '\u00fa': 'u' };
        return map[c] || c;
      }) === normalized
    );
    if (idx !== -1) {
      return t(`events.days.${DAY_KEYS[idx]}`, DAY_KEYS[idx]);
    }
  }
  return day;
}

function WalkMap({ events, onSelectEvent }: { events: WalkEvent[]; onSelectEvent: (event: WalkEvent) => void }) {
  const { t } = useTranslation();
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;
    const map = L.map(mapRef.current, { center: [20, 0], zoom: 2, minZoom: 2, scrollWheelZoom: true });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    mapInstance.current = map;
    return () => { map.remove(); mapInstance.current = null; };
  }, []);

  useEffect(() => {
    if (!mapInstance.current) return;
    const map = mapInstance.current;
    map.eachLayer((layer) => { if (layer instanceof L.Marker) map.removeLayer(layer); });

    const goldIcon = L.divIcon({
      className: 'custom-marker',
      html: `<div style="width:28px;height:28px;background:hsl(45,93%,47%);border:3px solid white;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
      </div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 28],
    });

    const eventsWithCoords = events.filter(e => e.latitude && e.longitude);
    eventsWithCoords.forEach(event => {
      const marker = L.marker([parseFloat(event.latitude!), parseFloat(event.longitude!)], { icon: goldIcon }).addTo(map);
      marker.bindPopup(`
        <div style="min-width:160px;font-family:system-ui,sans-serif;">
          <strong style="font-size:14px;">${event.city}, ${event.country}</strong><br/>
          ${event.title && event.title !== `${event.city}, ${event.country}` ? `<span style="color:#666;font-size:12px;">${event.title}</span><br/>` : ''}
          ${event.dayOfWeek ? `<span style="font-size:12px;">${translateDayOfWeek(event.dayOfWeek, t)}${t('events.dayAt')} ${event.startTime || '5:33 PM'}</span>` : ''}
        </div>
      `);
      marker.on('click', () => onSelectEvent(event));
    });

    if (eventsWithCoords.length > 0) {
      const bounds = L.latLngBounds(eventsWithCoords.map(e => [parseFloat(e.latitude!), parseFloat(e.longitude!)] as [number, number]));
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 6 });
    }
  }, [events, onSelectEvent, t]);

  return <div ref={mapRef} className="w-full h-[350px] sm:h-[400px] rounded-2xl overflow-hidden border border-border shadow-lg" data-testid="map-walks" />;
}

function EventCard({ event, isHighlighted }: { event: WalkEvent; isHighlighted: boolean }) {
  const { t } = useTranslation();
  return (
    <Card className={`bg-card/70 backdrop-blur-sm border-primary/15 transition-all duration-200 ${isHighlighted ? 'ring-2 ring-primary shadow-lg' : ''}`} data-testid={`card-event-${event.id}`}>
      {event.imageUrl && (
        <div className="w-full h-48 overflow-hidden rounded-t-lg">
          <img src={event.imageUrl} alt={event.title} className="w-full h-full object-cover" data-testid={`img-event-${event.id}`} />
        </div>
      )}
      <CardContent className="p-5">
        <div className="flex items-start gap-4">
          {!event.imageUrl && (
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-1">
              <MapPin className="w-5 h-5 text-primary" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h3 className="font-display font-bold text-foreground text-lg" data-testid={`text-event-title-${event.id}`}>
              {event.city}, {event.country}
            </h3>
            {event.title && event.title !== `${event.city}, ${event.country}` && (
              <p className="text-sm text-muted-foreground mt-0.5">{event.title}</p>
            )}
            {event.dayOfWeek && (
              <div className="flex items-center gap-2 mt-2 text-sm text-foreground">
                <Clock className="w-4 h-4 text-primary" />
                <span>{translateDayOfWeek(event.dayOfWeek, t)}s {t('events.at', 'at')} {event.startTime || '5:33 PM'}</span>
              </div>
            )}
            {event.address && <p className="text-sm text-muted-foreground mt-1">{event.address}</p>}
            {event.description && <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{event.description}</p>}
            {event.contactName && (
              <p className="text-sm text-muted-foreground mt-2">
                {t('events.contact', 'Contact')}: {event.contactName}
                {event.contactInfo && ` - ${event.contactInfo}`}
              </p>
            )}
            {event.facebookLink && (
              <a href={event.facebookLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-primary mt-2" data-testid={`link-event-facebook-${event.id}`}>
                {t('events.viewOnFacebook', 'View on Facebook')}
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function WalksPage() {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language?.substring(0, 2) || 'en';
  const [selectedEvent, setSelectedEvent] = useState<WalkEvent | null>(null);
  const [showAllEvents, setShowAllEvents] = useState(false);

  const { data: events, isLoading } = useQuery<WalkEvent[]>({
    queryKey: ['/api/events', currentLang],
    queryFn: async () => {
      const res = await fetch(`/api/events?lang=${currentLang}`);
      if (!res.ok) throw new Error('Failed to fetch events');
      return res.json();
    },
  });

  const activeEvents = events || [];
  const displayedEvents = showAllEvents ? activeEvents : activeEvents.slice(0, 6);

  return (
    <div className="min-h-screen text-foreground relative overflow-hidden">
      <div className="fixed inset-0 -z-10">
        <img src={heroImage} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-background/85" />
      </div>

      <div className="w-full max-w-2xl mx-auto px-6 py-12 space-y-12">

        <div className="text-center">
          <div className="relative inline-block mb-5">
            <div className="absolute -inset-3 bg-primary/10 rounded-3xl blur-xl" />
            <img
              src={logoImage}
              alt="The Upper Room"
              className="relative w-16 h-16 rounded-2xl shadow-2xl object-cover ring-2 ring-primary/20"
              data-testid="img-walks-logo"
            />
          </div>

          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground mb-3 leading-tight" data-testid="text-walks-headline">
            {t('walks.headline')}
          </h1>

          <p className="text-sm text-muted-foreground leading-relaxed max-w-sm mx-auto">
            {t('events.drawNear')}
          </p>
        </div>

        <div className="space-y-3 max-w-xs mx-auto">
          {[
            t('walks.bullet1'),
            t('walks.bullet2'),
            t('walks.bullet3'),
            t('walks.bullet4'),
          ].map((item) => (
            <div key={item} className="flex items-center gap-3">
              <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Check className="w-3.5 h-3.5 text-primary" />
              </div>
              <p className="text-sm text-muted-foreground">{item}</p>
            </div>
          ))}
        </div>

        <div className="max-w-xs mx-auto space-y-3">
          <a
            href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(t('walks.whatsappMessage'))}`}
            target="_blank"
            rel="noopener noreferrer"
            className="block"
          >
            <Button
              className="w-full gap-3 py-5 text-sm font-semibold rounded-2xl shadow-lg shadow-primary/20"
              size="lg"
              onClick={() => trackEvent('walks_get_reminders_whatsapp')}
              data-testid="button-walks-reminders-whatsapp"
            >
              <SiWhatsapp className="w-5 h-5" />
              {t('walks.getReminders')}
            </Button>
          </a>

          <a
            href={t('social.instagramUrl')}
            target="_blank"
            rel="noopener noreferrer"
            className="block"
          >
            <Button
              variant="outline"
              className="w-full gap-3 py-5 text-sm font-semibold rounded-2xl border-primary/20 hover:bg-primary/10"
              size="lg"
              onClick={() => trackEvent('walks_get_reminders_instagram')}
              data-testid="button-walks-reminders-instagram"
            >
              <SiInstagram className="w-5 h-5" />
              {t('walks.followInstagram')}
            </Button>
          </a>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            { icon: Footprints, label: t('events.dailyWalks') },
            { icon: Globe, label: t('events.citiesWorldwide') },
            { icon: Users, label: t('events.openToEveryone') },
          ].map((item, i) => (
            <div key={i} className="text-center p-4 bg-card/70 backdrop-blur-sm border border-primary/15 rounded-xl">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                <item.icon className="w-5 h-5 text-primary" />
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground whitespace-pre-line leading-snug">{item.label}</p>
            </div>
          ))}
        </div>

        <div>
          <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-4 text-center" data-testid="text-find-walk">
            {t('events.findWalk', 'Find a Walk Near You')}
          </h2>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : activeEvents.length > 0 ? (
            <div className="space-y-6">
              <WalkMap events={activeEvents} onSelectEvent={setSelectedEvent} />

              <div className="grid gap-4 sm:grid-cols-2">
                {displayedEvents.map(event => (
                  <EventCard key={event.id} event={event} isHighlighted={selectedEvent?.id === event.id} />
                ))}
              </div>

              {activeEvents.length > 6 && (
                <div className="text-center">
                  <Button variant="outline" onClick={() => setShowAllEvents(!showAllEvents)} data-testid="button-toggle-all-events">
                    {showAllEvents ? (
                      <><ChevronUp className="w-4 h-4 mr-2" />{t('events.showLess', 'Show Less')}</>
                    ) : (
                      <><ChevronDown className="w-4 h-4 mr-2" />{t('events.showAll', `Show All ${activeEvents.length} Events`)}</>
                    )}
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <Card className="bg-card/70 backdrop-blur-sm border-primary/15">
              <CardContent className="p-8 text-center">
                <MapPin className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-foreground font-medium mb-2">{t('events.noEvents', 'No events listed yet')}</p>
                <p className="text-sm text-muted-foreground">{t('events.noEventsDesc', 'New walk communities are being established. Check back soon for events in your area.')}</p>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="flex flex-col md:flex-row items-center gap-6 bg-card/70 backdrop-blur-sm border border-primary/15 rounded-2xl p-6">
          <img
            src={communityImage}
            alt={t('events.startWalkTitle')}
            className="w-full md:w-1/2 rounded-xl object-cover aspect-video"
            data-testid="img-walks-community"
          />
          <div className="flex-1 text-center md:text-left">
            <h3 className="text-xl font-display font-bold text-foreground mb-2">
              {t('events.startWalkTitle')}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {t('events.startWalkDesc')}
            </p>
            <a href="https://wa.me/18458006491" target="_blank" rel="noopener noreferrer">
              <Button className="gap-2" data-testid="button-start-walk-contact">
                {t('events.contactUs')}
              </Button>
            </a>
          </div>
        </div>

        <div className="border-t border-border/20 pt-8 text-center">
          <p className="text-sm text-muted-foreground mb-3" data-testid="text-walks-online-cta">
            {t('walks.onlineInstead')}
          </p>
          <a href="/" className="inline-block">
            <Button
              variant="outline"
              className="gap-2 rounded-full border-primary/20 hover:bg-primary/10"
              size="sm"
              onClick={() => trackEvent('walks_listen_daily_cta')}
              data-testid="button-walks-listen-daily"
            >
              <Headphones className="w-4 h-4" />
              {t('start.listenDaily')}
            </Button>
          </a>
        </div>

        <div className="text-center pb-4">
          <p className="text-sm text-primary/80 font-semibold tracking-wide" data-testid="text-hashtags-walks">
            #FatherFirst #TheUpperRoom #UpperRoomCommunity
          </p>
        </div>
      </div>
    </div>
  );
}
