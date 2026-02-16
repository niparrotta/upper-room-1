import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MapPin, Clock, Users, Globe, Footprints, Loader2, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { WalkEvent } from "@shared/schema";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

function EventMap({ events, onSelectEvent }: { events: WalkEvent[]; onSelectEvent: (event: WalkEvent) => void }) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;

    const map = L.map(mapRef.current, {
      center: [20, 0],
      zoom: 2,
      minZoom: 2,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    mapInstance.current = map;

    return () => {
      map.remove();
      mapInstance.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapInstance.current) return;

    const map = mapInstance.current;
    map.eachLayer((layer) => {
      if (layer instanceof L.Marker) {
        map.removeLayer(layer);
      }
    });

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
      const marker = L.marker(
        [parseFloat(event.latitude!), parseFloat(event.longitude!)],
        { icon: goldIcon }
      ).addTo(map);

      marker.bindPopup(`
        <div style="min-width:160px;font-family:system-ui,sans-serif;">
          <strong style="font-size:14px;">${event.title}</strong><br/>
          <span style="color:#666;font-size:12px;">${event.city}, ${event.country}</span><br/>
          ${event.dayOfWeek ? `<span style="font-size:12px;">${event.dayOfWeek}s at ${event.startTime || '6:33 AM'}</span>` : ''}
        </div>
      `);

      marker.on('click', () => onSelectEvent(event));
    });

    if (eventsWithCoords.length > 0) {
      const bounds = L.latLngBounds(
        eventsWithCoords.map(e => [parseFloat(e.latitude!), parseFloat(e.longitude!)] as [number, number])
      );
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 6 });
    }
  }, [events, onSelectEvent]);

  return (
    <div 
      ref={mapRef} 
      className="w-full h-[400px] rounded-xl overflow-hidden border border-border"
      data-testid="map-events"
    />
  );
}

function EventCard({ event, isHighlighted }: { event: WalkEvent; isHighlighted: boolean }) {
  const { t } = useTranslation();

  return (
    <Card 
      className={`bg-card border-border transition-all duration-200 ${isHighlighted ? 'ring-2 ring-primary shadow-lg' : ''}`}
      data-testid={`card-event-${event.id}`}
    >
      {event.imageUrl && (
        <div className="w-full h-48 overflow-hidden">
          <img src={event.imageUrl} alt={event.title} className="w-full h-full object-cover" data-testid={`img-event-${event.id}`} />
        </div>
      )}
      <CardContent className={event.imageUrl ? "p-5" : "p-5"}>
        <div className="flex items-start gap-4">
          {!event.imageUrl && (
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-1">
              <MapPin className="w-5 h-5 text-primary" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h3 className="font-display font-bold text-foreground text-lg" data-testid={`text-event-title-${event.id}`}>
              {event.title}
            </h3>
            <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
              <MapPin className="w-3 h-3" />
              <span>{event.city}, {event.country}</span>
            </div>
            {event.dayOfWeek && (
              <div className="flex items-center gap-2 mt-2 text-sm text-foreground">
                <Clock className="w-4 h-4 text-primary" />
                <span>{event.dayOfWeek}s {t('events.at', 'at')} {event.startTime || '6:33 AM'}</span>
              </div>
            )}
            {event.address && (
              <p className="text-sm text-muted-foreground mt-1">{event.address}</p>
            )}
            {event.description && (
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{event.description}</p>
            )}
            {event.contactName && (
              <p className="text-sm text-muted-foreground mt-2">
                {t('events.contact', 'Contact')}: {event.contactName}
                {event.contactInfo && ` - ${event.contactInfo}`}
              </p>
            )}
            {event.facebookLink && (
              <a href={event.facebookLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-primary mt-2 hover:underline" data-testid={`link-event-facebook-${event.id}`}>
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

export default function WebsiteHome() {
  const { t } = useTranslation();
  const [selectedEvent, setSelectedEvent] = useState<WalkEvent | null>(null);
  const [showAllEvents, setShowAllEvents] = useState(false);

  const { data: events, isLoading } = useQuery<WalkEvent[]>({
    queryKey: ['/api/events'],
  });

  const activeEvents = events || [];
  const displayedEvents = showAllEvents ? activeEvents : activeEvents.slice(0, 6);

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="text-center pt-4">
        <img 
          src={logoImage} 
          alt={t('common.appName')} 
          className="w-24 h-24 mx-auto rounded-2xl shadow-lg mb-6 object-cover"
          data-testid="img-events-logo"
        />
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-3" data-testid="text-events-title">
          {t('events.heroTitle', 'A Global Movement')}
        </h1>
        <p className="text-lg text-primary font-medium mb-3">
          {t('events.heroSubtitle', 'Walking at 6:33 AM. Listening to Scripture. Building Community.')}
        </p>
        <p className="text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          {t('events.heroDesc', 'The Upper Room is a global movement of believers who gather at 6:33 AM to walk together and listen to Scripture. We are building communities around the world, united by the Word of God and the discipline of starting each day in His presence.')}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="bg-card border-border">
          <CardContent className="p-5 text-center">
            <Footprints className="w-8 h-8 text-primary mx-auto mb-3" />
            <h3 className="font-display font-bold text-foreground mb-1" data-testid="text-feature-walk">
              {t('events.walkTitle', '6:33 AM Walks')}
            </h3>
            <p className="text-sm text-muted-foreground">
              {t('events.walkDesc', 'Start your day with purpose. Walk with your community as the sun rises.')}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-5 text-center">
            <Globe className="w-8 h-8 text-primary mx-auto mb-3" />
            <h3 className="font-display font-bold text-foreground mb-1" data-testid="text-feature-global">
              {t('events.globalTitle', 'Global Community')}
            </h3>
            <p className="text-sm text-muted-foreground">
              {t('events.globalDesc', 'Communities in cities around the world, walking and reading together.')}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-5 text-center">
            <Users className="w-8 h-8 text-primary mx-auto mb-3" />
            <h3 className="font-display font-bold text-foreground mb-1" data-testid="text-feature-fellowship">
              {t('events.fellowshipTitle', 'Fellowship')}
            </h3>
            <p className="text-sm text-muted-foreground">
              {t('events.fellowshipDesc', 'Build lasting friendships through shared devotion and accountability.')}
            </p>
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="text-2xl font-display font-bold text-foreground mb-4 text-center" data-testid="text-find-walk">
          {t('events.findWalk', 'Find a Walk Near You')}
        </h2>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : activeEvents.length > 0 ? (
          <div className="space-y-6">
            <EventMap events={activeEvents} onSelectEvent={setSelectedEvent} />
            
            <div className="space-y-3">
              {displayedEvents.map(event => (
                <EventCard 
                  key={event.id} 
                  event={event} 
                  isHighlighted={selectedEvent?.id === event.id}
                />
              ))}
            </div>

            {activeEvents.length > 6 && (
              <div className="text-center">
                <Button
                  variant="outline"
                  onClick={() => setShowAllEvents(!showAllEvents)}
                  data-testid="button-toggle-all-events"
                >
                  {showAllEvents ? (
                    <>
                      <ChevronUp className="w-4 h-4 mr-2" />
                      {t('events.showLess', 'Show Less')}
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4 mr-2" />
                      {t('events.showAll', `Show All ${activeEvents.length} Events`)}
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <Card className="bg-card border-border">
            <CardContent className="p-8 text-center">
              <MapPin className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-foreground font-medium mb-2">
                {t('events.noEvents', 'No events listed yet')}
              </p>
              <p className="text-sm text-muted-foreground">
                {t('events.noEventsDesc', 'New walk communities are being established. Check back soon for events in your area.')}
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="p-6 text-center">
          <h3 className="font-display font-bold text-foreground text-lg mb-2" data-testid="text-start-walk">
            {t('events.startWalkTitle', 'Want to Start a Walk in Your City?')}
          </h3>
          <p className="text-sm text-muted-foreground mb-4">
            {t('events.startWalkDesc', 'All it takes is one person to start a movement. Gather your community and begin walking at 6:33 AM with Scripture.')}
          </p>
          <Link href="/">
            <Button data-testid="button-get-started">
              {t('events.getStarted', 'Get Started with the App')}
            </Button>
          </Link>
        </CardContent>
      </Card>

      <div className="text-center py-4 border-t border-border/40">
        <p className="text-sm text-muted-foreground">
          {t('website.footer', 'The Upper Room - A free devotional platform for spiritual growth.')}
        </p>
      </div>
    </div>
  );
}
