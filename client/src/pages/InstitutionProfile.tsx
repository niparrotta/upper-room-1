import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Building2, Users, Clock, Radio, MapPin, ChevronLeft, Play, Pause, Square,
  UserPlus, UserMinus, Settings, Loader2, Crown, Shield, Pencil, Check, X
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import type { InstitutionWithStats, InstitutionRoom, InstitutionMembership } from "@shared/schema";

const INSTITUTION_TYPES = [
  { value: "church", label: "Church" },
  { value: "school", label: "School" },
  { value: "ministry", label: "Ministry" },
  { value: "retreat", label: "Retreat" },
  { value: "organization", label: "Organization" },
];

function formatHours(seconds: number): string {
  const h = Math.round(seconds / 3600);
  return h >= 1 ? `${h}h` : `${Math.round(seconds / 60)}m`;
}

function formatLongTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function RoleBadge({ role }: { role: string }) {
  if (role === 'owner') return (
    <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded" style={{ background: 'hsl(45 65% 42% / 0.2)', color: 'hsl(45 70% 62%)' }}>
      <Crown className="w-2.5 h-2.5" /> Owner
    </span>
  );
  if (role === 'admin') return (
    <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded" style={{ background: 'hsl(220 60% 55% / 0.2)', color: 'hsl(220 60% 72%)' }}>
      <Shield className="w-2.5 h-2.5" /> Admin
    </span>
  );
  return null;
}

type RoomState = {
  isPlaying: boolean;
  positionSeconds: number;
  track: any | null;
};

function LiveRoomCard({
  inst,
  room,
  onRoomEnded,
}: {
  inst: InstitutionWithStats;
  room: InstitutionRoom;
  onRoomEnded: () => void;
}) {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const globalAudio = useGlobalAudio();
  const [joined, setJoined] = useState(false);
  const [participantCount, setParticipantCount] = useState(inst.activeNow);
  const [roomState, setRoomState] = useState<RoomState>({
    isPlaying: room.isPlaying,
    positionSeconds: room.positionSeconds,
    track: room.currentTrack,
  });
  const pingIntervalRef = useRef<number | null>(null);
  const listeningIntervalRef = useRef<number | null>(null);
  const listeningAccumRef = useRef(0);
  const isAdminOrOwner = inst.userRole === 'owner' || inst.userRole === 'admin';

  // SSE connection
  const eventSourceRef = useRef<EventSource | null>(null);

  const connectSSE = useCallback(() => {
    if (eventSourceRef.current) return;
    const es = new EventSource(`/api/institutions/${inst.slug}/room/stream`);
    es.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.type === 'state') {
          setRoomState({ isPlaying: data.isPlaying, positionSeconds: data.positionSeconds, track: data.track });
        } else if (data.type === 'participants') {
          setParticipantCount(data.count);
        } else if (data.type === 'ended') {
          es.close();
          eventSourceRef.current = null;
          setJoined(false);
          onRoomEnded();
        }
      } catch {}
    };
    es.onerror = () => { es.close(); eventSourceRef.current = null; };
    eventSourceRef.current = es;
  }, [inst.slug, onRoomEnded]);

  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
      eventSourceRef.current = null;
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
      if (listeningIntervalRef.current) clearInterval(listeningIntervalRef.current);
    };
  }, []);

  const startPing = useCallback(() => {
    pingIntervalRef.current = window.setInterval(async () => {
      try { await apiRequest("POST", `/api/institutions/${inst.slug}/room/ping`, {}); } catch {}
    }, 30_000);
  }, [inst.slug]);

  const startListeningTracker = useCallback(() => {
    listeningIntervalRef.current = window.setInterval(async () => {
      listeningAccumRef.current += 60;
      if (listeningAccumRef.current >= 60) {
        try {
          await apiRequest("POST", `/api/institutions/${inst.slug}/room/listening`, { durationSeconds: listeningAccumRef.current });
          listeningAccumRef.current = 0;
        } catch {}
      }
    }, 60_000);
  }, [inst.slug]);

  const joinRoomMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/institutions/${inst.slug}/room/join`, {}),
    onSuccess: async (res) => {
      const data = await res.json();
      setJoined(true);
      setParticipantCount(data.participantCount);
      connectSSE();
      startPing();
      startListeningTracker();
      if (data.room?.currentTrack) {
        const t = data.room.currentTrack;
        const track = {
          type: 'scripture' as const,
          audioUrl: t.audioUrl,
          title: `${t.bookName} ${t.chapter}`,
          bookName: t.bookName,
          chapter: t.chapter,
          subtitle: t.subtitle,
        };
        globalAudio.loadTrack(track);
        if (data.room.isPlaying) {
          setTimeout(() => globalAudio.resume(), 200);
        }
      }
    },
    onError: () => toast({ title: "Could not join room", variant: "destructive" }),
  });

  const leaveRoomMutation = useMutation({
    mutationFn: async () => {
      if (listeningAccumRef.current >= 10) {
        try { await apiRequest("POST", `/api/institutions/${inst.slug}/room/listening`, { durationSeconds: listeningAccumRef.current }); } catch {}
        listeningAccumRef.current = 0;
      }
      return apiRequest("POST", `/api/institutions/${inst.slug}/room/leave`, {});
    },
    onSuccess: () => {
      setJoined(false);
      if (pingIntervalRef.current) { clearInterval(pingIntervalRef.current); pingIntervalRef.current = null; }
      if (listeningIntervalRef.current) { clearInterval(listeningIntervalRef.current); listeningIntervalRef.current = null; }
      eventSourceRef.current?.close(); eventSourceRef.current = null;
    },
  });

  const endRoomMutation = useMutation({
    mutationFn: () => apiRequest("DELETE", `/api/institutions/${inst.slug}/room`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/institutions', inst.slug] });
      onRoomEnded();
    },
    onError: () => toast({ title: "Could not end room", variant: "destructive" }),
  });

  const stateUpdateMutation = useMutation({
    mutationFn: (payload: { track: any; isPlaying: boolean; positionSeconds: number }) =>
      apiRequest("POST", `/api/institutions/${inst.slug}/room/state`, payload),
  });

  const handlePlayPause = () => {
    const newPlaying = !roomState.isPlaying;
    setRoomState(s => ({ ...s, isPlaying: newPlaying }));
    stateUpdateMutation.mutate({ track: roomState.track, isPlaying: newPlaying, positionSeconds: roomState.positionSeconds });
    if (newPlaying) globalAudio.resume();
    else globalAudio.pause();
  };

  const trackLabel = roomState.track
    ? `${roomState.track.bookName} ${roomState.track.chapter}`
    : "No track set";

  return (
    <Card
      className="relative overflow-hidden"
      style={{
        background: 'linear-gradient(145deg, hsl(220 30% 11% / 0.98) 0%, hsl(220 24% 9% / 1) 100%)',
        border: '1px solid hsl(45 60% 45% / 0.35)',
        boxShadow: '0 0 30px hsl(45 65% 45% / 0.10)',
      }}
      data-testid="card-live-room"
    >
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 0%, hsl(45 65% 45% / 0.06) 0%, transparent 60%)' }} />
      <CardContent className="relative py-5 px-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'hsl(45 70% 60%)' }} />
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: 'hsl(45 70% 65%)' }}>Live in the Word</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Users className="w-3 h-3" style={{ color: 'hsl(var(--muted-foreground) / 0.5)' }} />
            <span className="text-xs tabular-nums" style={{ color: 'hsl(var(--muted-foreground) / 0.7)' }}>{participantCount}</span>
          </div>
        </div>

        <div
          className="rounded-xl p-3 mb-4 flex items-center gap-3"
          style={{ background: 'hsl(220 30% 14%)', border: '1px solid hsl(45 40% 35% / 0.18)' }}
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: 'hsl(45 60% 42% / 0.15)' }}>
            <Radio className="w-4 h-4" style={{ color: 'hsl(45 65% 58%)' }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{trackLabel}</p>
            {roomState.track?.subtitle && (
              <p className="text-[10px] truncate" style={{ color: 'hsl(var(--muted-foreground) / 0.5)' }}>{roomState.track.subtitle}</p>
            )}
          </div>
          {isAdminOrOwner && (
            <button
              onClick={handlePlayPause}
              className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-all active:scale-90"
              style={{ background: 'hsl(44 65% 42%)', color: 'hsl(220 30% 10%)' }}
              data-testid="button-room-play-pause"
            >
              {roomState.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!joined ? (
            <Button
              className="flex-1"
              onClick={() => isAuthenticated ? joinRoomMutation.mutate() : undefined}
              disabled={joinRoomMutation.isPending || !isAuthenticated}
              data-testid="button-join-room"
              style={{ background: 'hsl(44 65% 42%)', color: 'hsl(220 30% 10%)' }}
            >
              {joinRoomMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                <><Play className="w-4 h-4 mr-1.5" /> Join Room</>
              )}
            </Button>
          ) : (
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => leaveRoomMutation.mutate()}
              disabled={leaveRoomMutation.isPending}
              data-testid="button-leave-room"
              style={{ borderColor: 'hsl(45 40% 35% / 0.4)', color: 'hsl(var(--muted-foreground) / 0.8)' }}
            >
              Leave Room
            </Button>
          )}
          {isAdminOrOwner && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => endRoomMutation.mutate()}
              disabled={endRoomMutation.isPending}
              data-testid="button-end-room"
              style={{ borderColor: 'hsl(0 60% 40% / 0.4)', color: 'hsl(0 60% 55%)' }}
            >
              <Square className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
        {!isAuthenticated && (
          <p className="text-center text-xs mt-2" style={{ color: 'hsl(var(--muted-foreground) / 0.45)' }}>Sign in to join the room</p>
        )}
      </CardContent>
    </Card>
  );
}

function EditInstitutionModal({ inst, open, onClose }: { inst: InstitutionWithStats; open: boolean; onClose: () => void }) {
  const [name, setName] = useState(inst.name);
  const [type, setType] = useState(inst.type);
  const [bio, setBio] = useState(inst.bio ?? "");
  const [location, setLocation] = useState(inst.location ?? "");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: () => apiRequest("PATCH", `/api/institutions/${inst.slug}`, { name, type, bio, location }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/institutions', inst.slug] });
      toast({ title: "Institution updated" });
      onClose();
    },
    onError: () => toast({ title: "Error saving", variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="max-w-sm" style={{ background: 'hsl(220 28% 10%)', border: '1px solid hsl(45 40% 35% / 0.3)' }}>
        <DialogHeader>
          <DialogTitle style={{ color: 'hsl(45 65% 62%)' }}>Edit Institution</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 pt-1">
          <Input value={name} onChange={e => setName(e.target.value)} placeholder="Name" style={{ background: 'hsl(220 30% 14%)', border: '1px solid hsl(45 40% 35% / 0.3)' }} />
          <select value={type} onChange={e => setType(e.target.value)} className="w-full rounded-md px-3 py-2 text-sm" style={{ background: 'hsl(220 30% 14%)', border: '1px solid hsl(45 40% 35% / 0.3)', color: 'hsl(var(--foreground))' }}>
            {INSTITUTION_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <Input value={location} onChange={e => setLocation(e.target.value)} placeholder="Location" style={{ background: 'hsl(220 30% 14%)', border: '1px solid hsl(45 40% 35% / 0.3)' }} />
          <Textarea value={bio} onChange={e => setBio(e.target.value)} placeholder="Bio" rows={3} style={{ background: 'hsl(220 30% 14%)', border: '1px solid hsl(45 40% 35% / 0.3)' }} />
          <Button className="w-full" onClick={() => mutation.mutate()} disabled={mutation.isPending} style={{ background: 'hsl(44 65% 42%)', color: 'hsl(220 30% 10%)' }}>
            {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Changes"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function StartRoomModal({ inst, open, onClose, onStarted }: { inst: InstitutionWithStats; open: boolean; onClose: () => void; onStarted: () => void }) {
  const [streamType, setStreamType] = useState("today");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/institutions/${inst.slug}/room`, { streamType }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/institutions', inst.slug] });
      queryClient.invalidateQueries({ queryKey: ['/api/institutions', inst.slug, 'room'] });
      onStarted();
      onClose();
    },
    onError: () => toast({ title: "Could not start room", variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="max-w-xs" style={{ background: 'hsl(220 28% 10%)', border: '1px solid hsl(45 40% 35% / 0.3)' }}>
        <DialogHeader>
          <DialogTitle style={{ color: 'hsl(45 65% 62%)' }}>Start Scripture Room</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-1">
          <div className="space-y-2">
            {[
              { value: "today", label: "Today's Reading", desc: "Play the community plan for today" },
              { value: "continuous", label: "Continuous", desc: "Free-form Scripture listening" },
            ].map(opt => (
              <button
                key={opt.value}
                onClick={() => setStreamType(opt.value)}
                className="w-full text-left rounded-xl p-3 transition-all"
                style={{
                  background: streamType === opt.value ? 'hsl(44 65% 42% / 0.15)' : 'hsl(220 30% 14%)',
                  border: `1px solid ${streamType === opt.value ? 'hsl(44 65% 42% / 0.5)' : 'hsl(45 40% 35% / 0.2)'}`,
                }}
                data-testid={`option-stream-type-${opt.value}`}
              >
                <p className="text-sm font-medium text-foreground">{opt.label}</p>
                <p className="text-[10px] mt-0.5" style={{ color: 'hsl(var(--muted-foreground) / 0.5)' }}>{opt.desc}</p>
              </button>
            ))}
          </div>
          <Button className="w-full" onClick={() => mutation.mutate()} disabled={mutation.isPending} style={{ background: 'hsl(44 65% 42%)', color: 'hsl(220 30% 10%)' }} data-testid="button-start-room-confirm">
            {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Radio className="w-4 h-4 mr-1.5" /> Go Live</>}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function InstitutionProfile() {
  const { slug } = useParams<{ slug: string }>();
  const [, navigate] = useLocation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showEdit, setShowEdit] = useState(false);
  const [showStartRoom, setShowStartRoom] = useState(false);
  const [roomDismissed, setRoomDismissed] = useState(false);

  const { data: inst, isLoading, error } = useQuery<InstitutionWithStats>({
    queryKey: ['/api/institutions', slug],
    queryFn: async () => {
      const res = await fetch(`/api/institutions/${slug}`);
      if (!res.ok) throw new Error("Not found");
      return res.json();
    },
    staleTime: 20_000,
    refetchInterval: 30_000,
  });

  const { data: room } = useQuery<InstitutionRoom | null>({
    queryKey: ['/api/institutions', slug, 'room'],
    queryFn: async () => {
      const res = await fetch(`/api/institutions/${slug}/room`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!inst,
    staleTime: 15_000,
    refetchInterval: 20_000,
  });

  type MemberRow = InstitutionMembership & { displayName: string | null; profileImageUrl: string | null; username: string | null };
  const { data: members = [] } = useQuery<MemberRow[]>({
    queryKey: ['/api/institutions', slug, 'members'],
    queryFn: async () => {
      const res = await fetch(`/api/institutions/${slug}/members`);
      return res.json();
    },
    enabled: !!inst,
    staleTime: 60_000,
  });

  const joinMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/institutions/${slug}/join`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/institutions', slug] });
      queryClient.invalidateQueries({ queryKey: ['/api/institutions/my'] });
      toast({ title: "Joined!" });
    },
    onError: () => toast({ title: "Could not join", variant: "destructive" }),
  });

  const leaveMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/institutions/${slug}/leave`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/institutions', slug] });
      queryClient.invalidateQueries({ queryKey: ['/api/institutions/my'] });
      toast({ title: "You left the institution" });
    },
    onError: (e: any) => toast({ title: e.message ?? "Error", variant: "destructive" }),
  });

  const typeLabel = INSTITUTION_TYPES.find(t => t.value === inst?.type)?.label ?? inst?.type ?? "";
  const isAdminOrOwner = inst?.userRole === 'owner' || inst?.userRole === 'admin';
  const isMember = !!inst?.userRole;
  const activeRoom = room && room.status === 'live' ? room : null;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'hsl(45 60% 55%)' }} />
      </div>
    );
  }

  if (error || !inst) {
    return (
      <div className="text-center py-16 px-4">
        <Building2 className="w-10 h-10 mx-auto mb-3" style={{ color: 'hsl(var(--muted-foreground) / 0.3)' }} />
        <p className="text-muted-foreground">Institution not found.</p>
        <Button variant="ghost" size="sm" className="mt-3" onClick={() => navigate("/institutions")}>
          <ChevronLeft className="w-4 h-4 mr-1" /> Back
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto">
      {/* Cover image area */}
      <div
        className="relative h-32 w-full overflow-hidden"
        style={{
          background: inst.coverImageUrl
            ? `url(${inst.coverImageUrl}) center/cover no-repeat`
            : 'linear-gradient(135deg, hsl(220 35% 12%) 0%, hsl(44 40% 18%) 50%, hsl(220 30% 10%) 100%)',
        }}
      >
        <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, transparent 40%, hsl(220 28% 9%) 100%)' }} />
        <button
          className="absolute top-3 left-3 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-sm"
          style={{ background: 'hsl(220 30% 10% / 0.7)' }}
          onClick={() => navigate("/institutions")}
          data-testid="button-back-institutions"
        >
          <ChevronLeft className="w-4 h-4 text-foreground" />
        </button>
        {isAdminOrOwner && (
          <button
            className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-sm"
            style={{ background: 'hsl(220 30% 10% / 0.7)' }}
            onClick={() => setShowEdit(true)}
            data-testid="button-edit-institution"
          >
            <Pencil className="w-3.5 h-3.5 text-foreground" />
          </button>
        )}
      </div>

      <div className="px-4 -mt-6 pb-24 space-y-4">
        {/* Profile header */}
        <div className="flex items-end gap-3">
          <div
            className="w-16 h-16 rounded-2xl flex-shrink-0 flex items-center justify-center overflow-hidden border-2"
            style={{
              background: 'hsl(220 30% 14%)',
              borderColor: 'hsl(45 40% 35% / 0.4)',
              boxShadow: '0 0 20px hsl(220 30% 5% / 0.8)',
            }}
          >
            {inst.profileImageUrl ? (
              <img src={inst.profileImageUrl} alt={inst.name} className="w-full h-full object-cover" />
            ) : (
              <Building2 className="w-8 h-8" style={{ color: 'hsl(45 60% 55%)' }} />
            )}
          </div>
          <div className="flex-1 pb-1">
            <h1 className="text-xl font-bold font-display text-foreground leading-tight" data-testid="text-institution-name">{inst.name}</h1>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded" style={{ background: 'hsl(45 50% 40% / 0.15)', color: 'hsl(45 60% 62% / 0.9)' }}>{typeLabel}</span>
              {inst.userRole && <RoleBadge role={inst.userRole} />}
            </div>
          </div>
        </div>

        {/* Location */}
        {inst.location && (
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" style={{ color: 'hsl(var(--muted-foreground) / 0.45)' }} />
            <span className="text-sm" style={{ color: 'hsl(var(--muted-foreground) / 0.65)' }}>{inst.location}</span>
          </div>
        )}

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "Members", value: inst.memberCount.toString(), icon: Users, color: 'hsl(220 70% 68%)' },
            { label: "Total Hours", value: formatHours(inst.totalListeningSeconds), icon: Clock, color: 'hsl(45 65% 60%)' },
            { label: "Listening Now", value: inst.activeNow.toString(), icon: Radio, color: inst.activeNow > 0 ? 'hsl(45 70% 62%)' : 'hsl(var(--muted-foreground) / 0.4)' },
          ].map(stat => (
            <div
              key={stat.label}
              className="rounded-xl py-3 px-2 text-center"
              style={{
                background: 'hsl(220 28% 12%)',
                border: '1px solid hsl(45 40% 35% / 0.14)',
              }}
              data-testid={`stat-institution-${stat.label.toLowerCase().replace(/\s/g, '-')}`}
            >
              <p className="text-[22px] font-display font-bold leading-tight tabular-nums" style={{ color: stat.color }}>{stat.value}</p>
              <p className="text-[9px] mt-0.5 uppercase tracking-wide font-medium" style={{ color: 'hsl(var(--muted-foreground) / 0.45)' }}>{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Join / Leave CTA */}
        {isAuthenticated && (
          <div className="flex items-center gap-2">
            {!isMember ? (
              <Button
                className="flex-1"
                onClick={() => joinMutation.mutate()}
                disabled={joinMutation.isPending}
                data-testid="button-join-institution"
                style={{ background: 'hsl(44 65% 42%)', color: 'hsl(220 30% 10%)' }}
              >
                {joinMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><UserPlus className="w-4 h-4 mr-1.5" /> Join Institution</>}
              </Button>
            ) : (
              <>
                {isAdminOrOwner && !activeRoom && (
                  <Button
                    className="flex-1"
                    onClick={() => setShowStartRoom(true)}
                    data-testid="button-start-room"
                    style={{ background: 'hsl(44 65% 42%)', color: 'hsl(220 30% 10%)' }}
                  >
                    <Radio className="w-4 h-4 mr-1.5" /> Start Room
                  </Button>
                )}
                {inst.userRole !== 'owner' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => leaveMutation.mutate()}
                    disabled={leaveMutation.isPending}
                    data-testid="button-leave-institution"
                    style={{ borderColor: 'hsl(0 50% 40% / 0.4)', color: 'hsl(0 55% 55%)' }}
                  >
                    {leaveMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><UserMinus className="w-3.5 h-3.5 mr-1" /> Leave</>}
                  </Button>
                )}
              </>
            )}
          </div>
        )}

        {/* Live Room */}
        {activeRoom && !roomDismissed && (
          <LiveRoomCard
            inst={inst}
            room={activeRoom}
            onRoomEnded={() => {
              setRoomDismissed(true);
              queryClient.invalidateQueries({ queryKey: ['/api/institutions', slug] });
              queryClient.invalidateQueries({ queryKey: ['/api/institutions', slug, 'room'] });
            }}
          />
        )}

        {/* Bio */}
        {inst.bio && (
          <Card style={{ background: 'hsl(220 28% 12%)', border: '1px solid hsl(45 40% 35% / 0.14)' }}>
            <CardContent className="py-4 px-4">
              <p className="text-[10px] font-semibold uppercase tracking-widest mb-2" style={{ color: 'hsl(var(--muted-foreground) / 0.5)' }}>About</p>
              <p className="text-sm leading-relaxed" style={{ color: 'hsl(var(--muted-foreground) / 0.85)' }}>{inst.bio}</p>
            </CardContent>
          </Card>
        )}

        {/* Members */}
        {members.length > 0 && (
          <Card style={{ background: 'hsl(220 28% 12%)', border: '1px solid hsl(45 40% 35% / 0.14)' }}>
            <CardContent className="py-4 px-4">
              <p className="text-[10px] font-semibold uppercase tracking-widest mb-3" style={{ color: 'hsl(var(--muted-foreground) / 0.5)' }}>
                Members ({inst.memberCount})
              </p>
              <div className="space-y-2">
                {members.slice(0, 8).map(m => (
                  <div key={m.userId} className="flex items-center gap-2.5" data-testid={`member-row-${m.userId}`}>
                    <div className="w-7 h-7 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0" style={{ background: 'hsl(220 30% 18%)' }}>
                      {m.profileImageUrl ? (
                        <img src={m.profileImageUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        <span className="text-[11px] font-bold" style={{ color: 'hsl(45 60% 55%)' }}>
                          {(m.displayName ?? '?')[0].toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{m.displayName ?? m.username ?? 'Member'}</p>
                    </div>
                    <RoleBadge role={m.role} />
                  </div>
                ))}
                {inst.memberCount > 8 && (
                  <p className="text-[11px] text-center pt-1" style={{ color: 'hsl(var(--muted-foreground) / 0.4)' }}>+{inst.memberCount - 8} more</p>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {showEdit && <EditInstitutionModal inst={inst} open onClose={() => setShowEdit(false)} />}
      {showStartRoom && (
        <StartRoomModal
          inst={inst}
          open
          onClose={() => setShowStartRoom(false)}
          onStarted={() => {
            setRoomDismissed(false);
            queryClient.invalidateQueries({ queryKey: ['/api/institutions', slug, 'room'] });
          }}
        />
      )}
    </div>
  );
}
