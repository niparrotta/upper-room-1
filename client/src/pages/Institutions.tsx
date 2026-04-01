import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Building2, Search, Users, Clock, Radio, MapPin, ChevronRight, X, Loader2, Plus } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { InstitutionWithStats } from "@shared/schema";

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

function InstitutionCard({ inst }: { inst: InstitutionWithStats }) {
  const isLive = !!inst.activeRoom;
  const typeLabel = INSTITUTION_TYPES.find(t => t.value === inst.type)?.label ?? inst.type;

  return (
    <Link href={`/institution/${inst.slug}`}>
      <Card
        className="group relative overflow-hidden cursor-pointer transition-all duration-200 hover:scale-[1.01]"
        style={{
          background: 'linear-gradient(145deg, hsl(220 28% 12% / 0.92) 0%, hsl(220 22% 9% / 0.97) 100%)',
          border: '1px solid hsl(45 40% 40% / 0.18)',
          boxShadow: isLive ? '0 0 20px hsl(45 70% 50% / 0.12)' : 'none',
        }}
        data-testid={`card-institution-${inst.id}`}
      >
        {isLive && (
          <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: 'hsl(45 70% 50% / 0.15)', border: '1px solid hsl(45 70% 50% / 0.4)' }}>
            <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'hsl(45 70% 60%)' }} />
            <span className="text-[10px] font-semibold" style={{ color: 'hsl(45 70% 68%)' }}>LIVE</span>
          </div>
        )}
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div
              className="w-12 h-12 rounded-xl flex-shrink-0 flex items-center justify-center overflow-hidden"
              style={{ background: 'hsl(220 30% 18%)', border: '1px solid hsl(45 40% 35% / 0.25)' }}
            >
              {inst.profileImageUrl ? (
                <img src={inst.profileImageUrl} alt={inst.name} className="w-full h-full object-cover" />
              ) : (
                <Building2 className="w-6 h-6" style={{ color: 'hsl(45 60% 55%)' }} />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <h3 className="font-semibold text-foreground truncate text-sm" data-testid={`text-institution-name-${inst.id}`}>{inst.name}</h3>
              </div>
              <span
                className="text-[10px] font-medium uppercase tracking-wide px-1.5 py-0.5 rounded"
                style={{ background: 'hsl(45 50% 40% / 0.15)', color: 'hsl(45 60% 60% / 0.8)' }}
              >{typeLabel}</span>
              {inst.location && (
                <div className="flex items-center gap-1 mt-1">
                  <MapPin className="w-2.5 h-2.5" style={{ color: 'hsl(var(--muted-foreground) / 0.5)' }} />
                  <span className="text-[10px]" style={{ color: 'hsl(var(--muted-foreground) / 0.5)' }}>{inst.location}</span>
                </div>
              )}
            </div>
            <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: 'hsl(var(--muted-foreground) / 0.3)' }} />
          </div>

          <div className="flex items-center gap-4 mt-3 pt-3" style={{ borderTop: '1px solid hsl(45 40% 35% / 0.12)' }}>
            <div className="flex items-center gap-1.5">
              <Users className="w-3 h-3" style={{ color: 'hsl(var(--muted-foreground) / 0.5)' }} />
              <span className="text-[11px]" style={{ color: 'hsl(var(--muted-foreground) / 0.7)' }}>{inst.memberCount}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="w-3 h-3" style={{ color: 'hsl(var(--muted-foreground) / 0.5)' }} />
              <span className="text-[11px]" style={{ color: 'hsl(var(--muted-foreground) / 0.7)' }}>{formatHours(inst.totalListeningSeconds)}</span>
            </div>
            {inst.activeNow > 0 && (
              <div className="flex items-center gap-1.5">
                <Radio className="w-3 h-3" style={{ color: 'hsl(45 65% 55%)' }} />
                <span className="text-[11px] font-medium" style={{ color: 'hsl(45 65% 62%)' }}>{inst.activeNow} listening</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function CreateInstitutionDialog({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [name, setName] = useState("");
  const [type, setType] = useState("church");
  const [location, setLocation] = useState("");

  const createMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/institutions/self-serve", { name: name.trim(), type, location: location.trim() || undefined }),
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/institutions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/institutions/my"] });
      toast({ description: "Institution created!" });
      onClose();
      if (data?.slug) navigate(`/institution/${data.slug}`);
    },
    onError: (err: any) => {
      const msg = err?.message || "Could not create institution.";
      if (msg.includes("already own")) {
        toast({ description: "You already own an institution.", variant: "destructive" });
      } else {
        toast({ description: msg, variant: "destructive" });
      }
    },
  });

  return (
    <div className="fixed inset-0 z-[9998] flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60" />
      <div
        className="relative w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-4"
        style={{
          background: 'hsl(220 30% 10%)',
          border: '1px solid hsl(45 40% 35% / 0.25)',
          boxShadow: '0 -8px 40px rgba(0,0,0,0.5)',
        }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold" style={{ color: 'hsl(45 65% 62%)' }}>Create Institution</h2>
          <button onClick={onClose} className="p-1 rounded-lg text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-widest mb-1 block" style={{ color: 'hsl(var(--muted-foreground) / 0.6)' }}>
              Name *
            </label>
            <Input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Grace Community Church"
              className="bg-transparent"
              style={{ border: '1px solid hsl(45 40% 35% / 0.3)' }}
              data-testid="input-institution-name"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold uppercase tracking-widest mb-1 block" style={{ color: 'hsl(var(--muted-foreground) / 0.6)' }}>
              Type *
            </label>
            <select
              value={type}
              onChange={e => setType(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-sm text-foreground outline-none focus:ring-1"
              style={{ background: 'hsl(220 28% 14%)', border: '1px solid hsl(45 40% 35% / 0.3)', ringColor: 'hsl(45 60% 55%)' }}
              data-testid="select-institution-type"
            >
              {INSTITUTION_TYPES.map(t => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold uppercase tracking-widest mb-1 block" style={{ color: 'hsl(var(--muted-foreground) / 0.6)' }}>
              Location
            </label>
            <Input
              value={location}
              onChange={e => setLocation(e.target.value)}
              placeholder="e.g. Brooklyn, NY"
              className="bg-transparent"
              style={{ border: '1px solid hsl(45 40% 35% / 0.3)' }}
              data-testid="input-institution-location"
            />
          </div>
        </div>

        <Button
          onClick={() => { if (name.trim()) createMutation.mutate(); }}
          disabled={!name.trim() || createMutation.isPending}
          className="w-full gap-2"
          style={{ background: name.trim() ? 'hsl(44 65% 48%)' : undefined }}
          data-testid="button-create-institution-submit"
        >
          {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          {createMutation.isPending ? "Creating..." : "Create Institution"}
        </Button>
      </div>
    </div>
  );
}


export default function Institutions() {
  const { isAuthenticated } = useAuth();
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const { data: allInstitutions = [], isLoading } = useQuery<InstitutionWithStats[]>({
    queryKey: ['/api/institutions', search],
    queryFn: async () => {
      const url = search ? `/api/institutions?search=${encodeURIComponent(search)}` : '/api/institutions';
      const res = await fetch(url);
      return res.json();
    },
    staleTime: 30_000,
  });

  const { data: myInstitutions = [] } = useQuery<InstitutionWithStats[]>({
    queryKey: ['/api/institutions/my'],
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

  const alreadyOwns = myInstitutions.some(inst => inst.userRole === 'owner');
  const displayList = allInstitutions;

  return (
    <div className="max-w-lg mx-auto py-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold font-display" style={{ color: 'hsl(45 65% 62%)' }}>Institutions</h1>
          <p className="text-xs mt-0.5" style={{ color: 'hsl(var(--muted-foreground) / 0.6)' }}>Churches, schools, ministries &amp; more</p>
        </div>
        {isAuthenticated && !alreadyOwns && (
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all active:scale-95"
            style={{ background: 'hsl(44 65% 42% / 0.15)', color: 'hsl(44 65% 58%)', border: '1px solid hsl(44 65% 42% / 0.3)' }}
            data-testid="button-create-institution"
          >
            <Plus className="w-3.5 h-3.5" /> Create
          </button>
        )}
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'hsl(var(--muted-foreground) / 0.5)' }} />
        <Input
          placeholder="Search institutions..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
          data-testid="input-search-institutions"
          style={{ background: 'hsl(220 28% 12%)', border: '1px solid hsl(45 40% 35% / 0.2)' }}
        />
        {search && (
          <button className="absolute right-3 top-1/2 -translate-y-1/2" onClick={() => setSearch("")} data-testid="button-clear-search">
            <X className="w-3.5 h-3.5" style={{ color: 'hsl(var(--muted-foreground) / 0.5)' }} />
          </button>
        )}
      </div>

      {isAuthenticated && myInstitutions.length > 0 && !search && (
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest mb-2" style={{ color: 'hsl(var(--muted-foreground) / 0.5)' }}>My Institutions</p>
          <div className="space-y-2">
            {myInstitutions.map(inst => <InstitutionCard key={inst.id} inst={inst} />)}
          </div>
        </div>
      )}

      <div>
        {!search && <p className="text-[10px] font-semibold uppercase tracking-widest mb-2" style={{ color: 'hsl(var(--muted-foreground) / 0.5)' }}>All Institutions</p>}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'hsl(45 60% 55%)' }} />
          </div>
        ) : displayList.length === 0 ? (
          <div className="text-center py-12 space-y-3">
            <Building2 className="w-10 h-10 mx-auto" style={{ color: 'hsl(var(--muted-foreground) / 0.3)' }} />
            <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground) / 0.5)' }}>
              {search ? "No institutions found." : "No institutions yet."}
            </p>
            {isAuthenticated && !search && !alreadyOwns && (
              <button
                onClick={() => setShowCreate(true)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                style={{ background: 'hsl(44 65% 42% / 0.12)', color: 'hsl(44 65% 58%)', border: '1px solid hsl(44 65% 42% / 0.25)' }}
                data-testid="button-create-institution-empty"
              >
                Create the first one
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {displayList.map(inst => <InstitutionCard key={inst.id} inst={inst} />)}
          </div>
        )}
      </div>

      {showCreate && <CreateInstitutionDialog onClose={() => setShowCreate(false)} />}
    </div>
  );
}
