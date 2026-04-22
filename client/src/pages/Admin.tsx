import { useState, useRef } from "react";
import { useCurrentUser } from "@/hooks/use-user";
import {
  useAdminUsers,
  useUpdateAdminUser,
  useDeleteAdminUser,
  useSendAdminMessage,
  useAdminEvents,
  useCreateEvent,
  useUpdateEvent,
  useDeleteEvent,
  useAICompose,
  useBroadcastMessage,
} from "@/hooks/use-admin";
import { Redirect } from "wouter";
import { 
  Users, Loader2, 
  Trash2, Mail, Phone, Shield, ShieldCheck,
  ArrowLeft, MessageSquare,
  CalendarDays, Plus, Pencil, MapPin, MessageCircle,
  Bot, Send, Sparkles, Copy, Check, KeyRound,
  Radio, RefreshCw, AlertTriangle, CheckCircle2,
  Bell, Smartphone, XCircle, Search
} from "lucide-react";
import type { WalkEvent, EmailSubscriber } from "@shared/schema";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { format } from "date-fns";

type Tab = "community" | "events" | "ai-agent" | "push";

const DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const defaultEventForm = {
  title: "",
  city: "",
  country: "",
  address: "",
  latitude: "",
  longitude: "",
  dayOfWeek: "",
  startTime: "5:33 PM",
  description: "",
  contactName: "",
  contactInfo: "",
  facebookLink: "",
  imageUrl: "",
  isActive: true,
};

function EventsTab() {
  const { data: events, isLoading } = useAdminEvents();
  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();
  const deleteEvent = useDeleteEvent();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<WalkEvent | null>(null);
  const [form, setForm] = useState(defaultEventForm);
  const [isFetchingOg, setIsFetchingOg] = useState(false);

  const resetForm = () => {
    setForm(defaultEventForm);
    setEditingEvent(null);
  };

  const fetchFromFacebook = async (url?: string) => {
    const fbUrl = url || form.facebookLink;
    if (!fbUrl) {
      toast({ title: "Please paste a Facebook event link first", variant: "destructive" });
      return;
    }
    setIsFetchingOg(true);
    try {
      const res = await fetch('/api/admin/scrape-og', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ url: fbUrl }),
      });
      if (!res.ok) throw new Error('Failed to fetch');
      const og = await res.json();

      const addressParts = [og.streetAddress, og.locationName].filter(Boolean);
      const fullAddress = addressParts.length > 0 ? addressParts.join(', ') : '';

      let dayOfWeek = '';
      if (og.startDate) {
        try {
          const date = new Date(og.startDate);
          if (!isNaN(date.getTime())) {
            dayOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][date.getDay()];
          }
        } catch {}
      }

      setForm(prev => ({
        ...prev,
        title: og.title || prev.title,
        description: og.description || prev.description,
        imageUrl: og.image || prev.imageUrl,
        address: fullAddress || og.streetAddress || prev.address,
        city: og.locality || prev.city,
        country: og.country || prev.country,
        latitude: og.latitude || prev.latitude,
        longitude: og.longitude || prev.longitude,
        dayOfWeek: dayOfWeek || prev.dayOfWeek,
      }));

      const filledFields = [og.title, og.description, og.image, og.locality, og.country].filter(Boolean).length;
      if (filledFields > 0) {
        toast({ title: `Loaded ${filledFields} fields from Facebook. Review and fill in any missing details.` });
      } else {
        toast({ title: "Facebook didn't share much info. Fill in the details manually below.", variant: "destructive" });
      }
    } catch {
      toast({ title: "Could not fetch details from that link. You can fill in the fields manually.", variant: "destructive" });
    } finally {
      setIsFetchingOg(false);
    }
  };

  const openCreate = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEdit = (event: WalkEvent) => {
    setEditingEvent(event);
    setForm({
      title: event.title || "",
      city: event.city || "",
      country: event.country || "",
      address: event.address || "",
      latitude: event.latitude || "",
      longitude: event.longitude || "",
      dayOfWeek: event.dayOfWeek || "",
      startTime: event.startTime || "5:33 PM",
      description: event.description || "",
      contactName: event.contactName || "",
      contactInfo: event.contactInfo || "",
      facebookLink: event.facebookLink || "",
      imageUrl: event.imageUrl || "",
      isActive: event.isActive ?? true,
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.title || !form.city || !form.country) {
      toast({ title: "Title, city, and country are required", variant: "destructive" });
      return;
    }
    try {
      if (editingEvent) {
        await updateEvent.mutateAsync({ id: editingEvent.id, data: form });
        toast({ title: "Event updated successfully" });
      } else {
        await createEvent.mutateAsync(form as any);
        toast({ title: "Event created successfully" });
      }
      setDialogOpen(false);
      resetForm();
    } catch {
      toast({ title: `Failed to ${editingEvent ? "update" : "create"} event`, variant: "destructive" });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteEvent.mutateAsync(id);
      toast({ title: "Event deleted successfully" });
    } catch {
      toast({ title: "Failed to delete event", variant: "destructive" });
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-display font-bold">Walk Events ({events?.length || 0})</h2>
        <Button onClick={openCreate} data-testid="button-create-event">
          <Plus className="w-4 h-4 mr-2" />
          Add Event
        </Button>
      </div>

      <div className="grid gap-4">
        {events?.map((event) => (
          <Card key={event.id} className="bg-card border-border" data-testid={`card-event-${event.id}`}>
            <CardContent className="p-4">
              <div className="flex items-start gap-4">
                {event.imageUrl && (
                  <div className="w-20 h-20 rounded-md overflow-hidden flex-shrink-0 border border-border">
                    <img src={event.imageUrl} alt={event.title} className="w-full h-full object-cover" data-testid={`img-event-thumb-${event.id}`} />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-foreground" data-testid={`text-event-title-${event.id}`}>
                      {event.title}
                    </p>
                    <Badge variant={event.isActive ? "secondary" : "outline"} className="text-xs">
                      {event.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
                    <MapPin className="w-3 h-3" />
                    <span data-testid={`text-event-location-${event.id}`}>
                      {event.city}, {event.country}
                    </span>
                  </div>
                  {event.dayOfWeek && (
                    <p className="text-sm text-muted-foreground mt-1">
                      {event.dayOfWeek} at {event.startTime || "5:33 PM"}
                    </p>
                  )}
                  {event.description && (
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{event.description}</p>
                  )}
                  {event.contactName && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Contact: {event.contactName} {event.contactInfo ? `- ${event.contactInfo}` : ""}
                    </p>
                  )}
                  {event.facebookLink && (
                    <a href={event.facebookLink} target="_blank" rel="noopener noreferrer" className="text-xs text-primary mt-1 inline-block hover:underline" data-testid={`link-event-facebook-${event.id}`}>
                      Facebook Event
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEdit(event)}
                    data-testid={`button-edit-event-${event.id}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDelete(event.id)}
                    disabled={deleteEvent.isPending}
                    data-testid={`button-delete-event-${event.id}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {events?.length === 0 && (
          <p className="text-center text-muted-foreground py-8">No events yet. Create your first event.</p>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto overscroll-contain">
          <DialogHeader>
            <DialogTitle>{editingEvent ? "Edit Event" : "Create Event"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-md border border-primary/30 bg-primary/5 p-4 space-y-3">
              <Label htmlFor="event-facebook-link" className="text-sm font-semibold">Facebook Event Link</Label>
              <p className="text-xs text-muted-foreground">Paste a Facebook event link to auto-fill the form</p>
              <div className="flex gap-2">
                <Input
                  id="event-facebook-link"
                  value={form.facebookLink}
                  onChange={(e) => setForm({ ...form, facebookLink: e.target.value })}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData('text');
                    if (pasted.startsWith('http') && !isFetchingOg) {
                      setTimeout(() => fetchFromFacebook(pasted), 150);
                    }
                  }}
                  placeholder="https://facebook.com/events/..."
                  className="flex-1"
                  data-testid="input-event-facebook-link"
                />
                <Button
                  type="button"
                  onClick={() => fetchFromFacebook()}
                  disabled={isFetchingOg || !form.facebookLink}
                  data-testid="button-fetch-facebook"
                >
                  {isFetchingOg ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
                  Fetch
                </Button>
              </div>
            </div>

            {form.imageUrl && (
              <div className="relative">
                <Label className="text-sm">Event Image</Label>
                <div className="mt-1 rounded-md overflow-hidden border border-border">
                  <img
                    src={form.imageUrl}
                    alt="Event preview"
                    className="w-full h-40 object-cover"
                    data-testid="img-event-preview"
                  />
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="absolute top-6 right-2"
                  onClick={() => setForm({ ...form, imageUrl: "" })}
                  data-testid="button-remove-image"
                >
                  <Trash2 className="w-3 h-3 mr-1" /> Remove
                </Button>
              </div>
            )}

            <div>
              <Label htmlFor="event-image-url">Image URL</Label>
              <Input
                id="event-image-url"
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                placeholder="https://... (auto-filled from Facebook)"
                data-testid="input-event-image-url"
              />
            </div>

            <div>
              <Label htmlFor="event-title">Title *</Label>
              <Input
                id="event-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Event title"
                data-testid="input-event-title"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="event-city">City *</Label>
                <Input
                  id="event-city"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="City"
                  data-testid="input-event-city"
                />
              </div>
              <div>
                <Label htmlFor="event-country">Country *</Label>
                <Input
                  id="event-country"
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                  placeholder="Country"
                  data-testid="input-event-country"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="event-address">Address</Label>
              <Input
                id="event-address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Full address"
                data-testid="input-event-address"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="event-latitude">Latitude</Label>
                <Input
                  id="event-latitude"
                  value={form.latitude}
                  onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                  placeholder="e.g. 40.7128"
                  data-testid="input-event-latitude"
                />
              </div>
              <div>
                <Label htmlFor="event-longitude">Longitude</Label>
                <Input
                  id="event-longitude"
                  value={form.longitude}
                  onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                  placeholder="e.g. -74.0060"
                  data-testid="input-event-longitude"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="event-day">Day of Week</Label>
                <Select value={form.dayOfWeek} onValueChange={(val) => setForm({ ...form, dayOfWeek: val })}>
                  <SelectTrigger data-testid="select-event-day">
                    <SelectValue placeholder="Select day" />
                  </SelectTrigger>
                  <SelectContent>
                    {DAYS_OF_WEEK.map((day) => (
                      <SelectItem key={day} value={day}>{day}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="event-time">Start Time</Label>
                <Input
                  id="event-time"
                  value={form.startTime}
                  onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                  placeholder="e.g. 5:33 PM"
                  data-testid="input-event-time"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="event-description">Description</Label>
              <Textarea
                id="event-description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Event description..."
                rows={3}
                data-testid="input-event-description"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="event-contact-name">Contact Name</Label>
                <Input
                  id="event-contact-name"
                  value={form.contactName}
                  onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                  placeholder="Contact name"
                  data-testid="input-event-contact-name"
                />
              </div>
              <div>
                <Label htmlFor="event-contact-info">Contact Info</Label>
                <Input
                  id="event-contact-info"
                  value={form.contactInfo}
                  onChange={(e) => setForm({ ...form, contactInfo: e.target.value })}
                  placeholder="Email or phone"
                  data-testid="input-event-contact-info"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={form.isActive}
                onCheckedChange={(checked) => setForm({ ...form, isActive: checked })}
                data-testid="switch-event-active"
              />
              <Label>Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDialogOpen(false); resetForm(); }}>Cancel</Button>
            <Button
              onClick={handleSubmit}
              disabled={createEvent.isPending || updateEvent.isPending}
              data-testid="button-save-event"
            >
              {(createEvent.isPending || updateEvent.isPending) ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : editingEvent ? "Update Event" : "Create Event"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

type CommunityMember = 
  | { type: "user"; id: string; name: string; email: string | null; phone: string | null; profileImageUrl: string | null; isAdmin: boolean; createdAt: string }
  | { type: "subscriber"; id: number; name: string; email: string; phone: string | null; wantsEmail: boolean; wantsWhatsApp: boolean; createdAt: string };

function CommunityTab() {
  const { data: users, isLoading: usersLoading } = useAdminUsers();
  const { data: subscribers, isLoading: subscribersLoading } = useQuery<EmailSubscriber[]>({
    queryKey: ["/api/admin/subscribers"],
  });
  const updateUser = useUpdateAdminUser();
  const deleteUser = useDeleteAdminUser();
  const sendMessage = useSendAdminMessage();
  const { toast } = useToast();
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [messageOpen, setMessageOpen] = useState(false);
  const [messageSubject, setMessageSubject] = useState("");
  const [messageContent, setMessageContent] = useState("");
  const [passwordUserId, setPasswordUserId] = useState<string | null>(null);
  const [passwordUserName, setPasswordUserName] = useState("");
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [tempPassword, setTempPassword] = useState("");

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/subscribers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/subscribers"] });
    },
  });

  const setPasswordMutation = useMutation({
    mutationFn: async ({ userId, password }: { userId: string; password: string }) => {
      return await apiRequest("POST", `/api/admin/users/${userId}/set-password`, { password });
    },
    onSuccess: () => {
      toast({ title: "Password set successfully" });
      setPasswordDialogOpen(false);
      setTempPassword("");
      setPasswordUserId(null);
    },
    onError: () => {
      toast({ title: "Failed to set password", variant: "destructive" });
    },
  });

  const isLoading = usersLoading || subscribersLoading;

  const members: CommunityMember[] = [];

  if (users) {
    for (const u of users) {
      members.push({
        type: "user",
        id: u.id,
        name: [u.firstName, u.lastName].filter(Boolean).join(" ") || "Unknown",
        email: u.email,
        phone: u.phoneNumber,
        profileImageUrl: u.profileImageUrl,
        isAdmin: u.isAdmin || false,
        createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : new Date().toISOString(),
      });
    }
  }

  if (subscribers) {
    const userEmails = new Set((users || []).map(u => u.email?.toLowerCase()).filter(Boolean));
    for (const s of subscribers) {
      if (!userEmails.has(s.email.toLowerCase())) {
        members.push({
          type: "subscriber",
          id: s.id,
          name: s.name || "",
          email: s.email,
          phone: s.phone,
          wantsEmail: s.wantsEmail ?? true,
          wantsWhatsApp: s.wantsWhatsApp ?? false,
          createdAt: s.createdAt ? new Date(s.createdAt).toISOString() : new Date().toISOString(),
        });
      }
    }
  }

  members.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const toggleAdmin = async (userId: string, currentStatus: boolean) => {
    try {
      await updateUser.mutateAsync({ id: userId, data: { isAdmin: !currentStatus } });
      toast({ title: `Member ${!currentStatus ? "promoted to" : "removed from"} admin` });
    } catch {
      toast({ title: "Failed to update member", variant: "destructive" });
    }
  };

  const handleSendMessage = async () => {
    if (!selectedUser) return;
    try {
      await sendMessage.mutateAsync({
        toUserId: selectedUser.id,
        subject: messageSubject,
        content: messageContent,
      });
      toast({ title: "Message sent successfully!" });
      setMessageOpen(false);
      setMessageSubject("");
      setMessageContent("");
      setSelectedUser(null);
    } catch {
      toast({ title: "Failed to send message", variant: "destructive" });
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const userCount = users?.length || 0;
  const subCount = subscribers?.length || 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-display font-bold">Community ({members.length})</h2>
          <p className="text-sm text-muted-foreground">{userCount} signed in, {subCount} from landing page</p>
        </div>
      </div>

      <div className="grid gap-3">
        {members.map((member) => (
          <Card key={`${member.type}-${member.id}`} className="bg-card border-border" data-testid={`card-member-${member.type}-${member.id}`}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 flex-1">
                  <div className="w-12 h-12 rounded-full bg-sidebar-accent flex items-center justify-center">
                    {member.type === "user" && member.profileImageUrl ? (
                      <img src={member.profileImageUrl} alt="" className="w-full h-full rounded-full object-cover" />
                    ) : (
                      <Users className="w-6 h-6 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-foreground truncate">
                        {member.name || member.email}
                      </p>
                      {member.type === "user" ? (
                        <Badge variant="secondary" className="text-xs">
                          Signed In
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs">
                          Landing Page
                        </Badge>
                      )}
                      {member.type === "user" && member.isAdmin && (
                        <Badge variant="secondary" className="text-xs">
                          <ShieldCheck className="w-3 h-3 mr-1" />
                          Admin
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      {member.email && (
                        <span className="flex items-center gap-1">
                          <Mail className="w-3 h-3" />
                          {member.email}
                        </span>
                      )}
                      {member.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {member.phone}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="text-xs text-muted-foreground">
                        Joined {format(new Date(member.createdAt), "MMM d, yyyy")}
                      </span>
                      {member.type === "subscriber" && member.wantsEmail && (
                        <Badge variant="outline" className="text-[10px] py-0 gap-1">
                          <Mail className="w-3 h-3" /> Email
                        </Badge>
                      )}
                      {member.type === "subscriber" && member.wantsWhatsApp && (
                        <Badge variant="outline" className="text-[10px] py-0 gap-1 border-green-600/50 text-green-600">
                          <MessageCircle className="w-3 h-3" /> WhatsApp
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {member.type === "user" && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedUser({ id: member.id, firstName: member.name });
                          setMessageOpen(true);
                        }}
                        data-testid={`button-message-member-${member.id}`}
                      >
                        <MessageSquare className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setPasswordUserId(member.id);
                          setPasswordUserName(member.name || member.email || "");
                          setTempPassword("");
                          setPasswordDialogOpen(true);
                        }}
                        data-testid={`button-set-password-${member.id}`}
                        title="Set temporary password"
                      >
                        <KeyRound className="w-4 h-4" />
                      </Button>
                      <Button
                        variant={member.isAdmin ? "destructive" : "outline"}
                        size="sm"
                        onClick={() => toggleAdmin(member.id, member.isAdmin)}
                        disabled={updateUser.isPending}
                        data-testid={`button-toggle-admin-${member.id}`}
                      >
                        <Shield className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          if (confirm(`Are you sure you want to delete ${member.name || member.email}? This will remove all their data.`)) {
                            deleteUser.mutate(member.id, {
                              onSuccess: () => toast({ title: "User deleted" }),
                              onError: () => toast({ title: "Failed to delete user", variant: "destructive" }),
                            });
                          }
                        }}
                        disabled={deleteUser.isPending}
                        data-testid={`button-delete-user-${member.id}`}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </>
                  )}
                  {member.type === "subscriber" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteMutation.mutate(member.id)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-member-${member.id}`}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {members.length === 0 && (
          <Card className="bg-card border-border">
            <CardContent className="p-8 text-center">
              <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-foreground font-medium">No community members yet</p>
              <p className="text-sm text-muted-foreground mt-1">
                Share your landing page to start growing your community
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={messageOpen} onOpenChange={setMessageOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Message to {selectedUser?.firstName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="subject">Subject</Label>
              <Input
                id="subject"
                value={messageSubject}
                onChange={(e) => setMessageSubject(e.target.value)}
                placeholder="Message subject..."
                data-testid="input-message-subject"
              />
            </div>
            <div>
              <Label htmlFor="content">Message</Label>
              <Textarea
                id="content"
                value={messageContent}
                onChange={(e) => setMessageContent(e.target.value)}
                placeholder="Write your message..."
                rows={4}
                data-testid="input-message-content"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMessageOpen(false)}>Cancel</Button>
            <Button 
              onClick={handleSendMessage} 
              disabled={sendMessage.isPending || !messageSubject || !messageContent}
              data-testid="button-send-message"
            >
              {sendMessage.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send Message"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={passwordDialogOpen} onOpenChange={(open) => { setPasswordDialogOpen(open); if (!open) setTempPassword(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set Password for {passwordUserName}</DialogTitle>
            <DialogDescription>
              This will let them sign in with email and password immediately. Share the password with them directly.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="temp-password">New Password</Label>
              <Input
                id="temp-password"
                type="text"
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                placeholder="Enter a temporary password..."
                data-testid="input-temp-password"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPasswordDialogOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (passwordUserId) {
                  setPasswordMutation.mutate({ userId: passwordUserId, password: tempPassword });
                }
              }}
              disabled={setPasswordMutation.isPending || tempPassword.length < 6}
              data-testid="button-confirm-set-password"
            >
              {setPasswordMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Set Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AIAgentTab() {
  const { data: users } = useAdminUsers();
  const { data: subscribers } = useQuery<EmailSubscriber[]>({
    queryKey: ["/api/admin/subscribers"],
  });
  const aiCompose = useAICompose();
  const sendMessage = useSendAdminMessage();
  const broadcastMessage = useBroadcastMessage();
  const { toast } = useToast();

  const [recipient, setRecipient] = useState<string>("all");
  const [prompt, setPrompt] = useState("");
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const [showConfirmBroadcast, setShowConfirmBroadcast] = useState(false);
  const [copied, setCopied] = useState(false);

  const allMembers: Array<{ id: string; name: string; type: "user" | "subscriber" }> = [];
  if (users) {
    for (const u of users) {
      allMembers.push({
        id: u.id,
        name: [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email || "Unknown",
        type: "user",
      });
    }
  }
  if (subscribers) {
    const userEmails = new Set((users || []).map(u => u.email?.toLowerCase()).filter(Boolean));
    for (const s of subscribers) {
      if (!userEmails.has(s.email.toLowerCase())) {
        allMembers.push({
          id: String(s.id),
          name: s.name || s.email,
          type: "subscriber",
        });
      }
    }
  }

  const selectedMember = allMembers.find(m => m.id === recipient);
  const isSubscriber = selectedMember?.type === "subscriber";
  const isBroadcast = recipient === "all";

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    try {
      const result = await aiCompose.mutateAsync({
        prompt: prompt.trim(),
        recipientName: selectedMember?.name,
      });
      setSubject(result.subject);
      setContent(result.content);
    } catch {
      toast({ title: "Failed to generate message", variant: "destructive" });
    }
  };

  const handleSend = async () => {
    if (!subject.trim() || !content.trim()) {
      toast({ title: "Subject and content are required", variant: "destructive" });
      return;
    }

    if (isBroadcast) {
      setShowConfirmBroadcast(true);
      return;
    }

    if (isSubscriber) {
      try {
        await navigator.clipboard.writeText(`Subject: ${subject}\n\n${content}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        toast({ title: "Message copied to clipboard for sending via email or WhatsApp" });
      } catch {
        toast({ title: "Could not copy to clipboard. Please select and copy the message manually.", variant: "destructive" });
      }
      return;
    }

    try {
      await sendMessage.mutateAsync({ toUserId: recipient, subject, content });
      toast({ title: "Message sent successfully" });
      setSubject("");
      setContent("");
      setPrompt("");
    } catch {
      toast({ title: "Failed to send message", variant: "destructive" });
    }
  };

  const handleBroadcast = async () => {
    setShowConfirmBroadcast(false);
    try {
      const result = await broadcastMessage.mutateAsync({ subject, content });
      toast({ title: `Message sent to ${result.sent} users` });
      setSubject("");
      setContent("");
      setPrompt("");
    } catch {
      toast({ title: "Failed to broadcast message", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-display font-bold" data-testid="text-ai-agent-title">AI Agent</h2>
        <p className="text-sm text-muted-foreground">Compose and send AI-assisted messages to your community</p>
      </div>

      <Card className="bg-card border-border">
        <CardContent className="p-6 space-y-4">
          <div className="space-y-2">
            <Label>Recipient</Label>
            <Select value={recipient} onValueChange={setRecipient}>
              <SelectTrigger data-testid="select-ai-recipient">
                <SelectValue placeholder="Select recipient" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Users (Broadcast)</SelectItem>
                {allMembers.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name} {m.type === "subscriber" ? "(Landing Page)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>What would you like to say?</Label>
            <Textarea
              placeholder="e.g., Write an encouraging message about walking with FATHER at 5:33 PM..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              data-testid="input-ai-prompt"
            />
            <Button
              onClick={handleGenerate}
              disabled={!prompt.trim() || aiCompose.isPending}
              className="w-full"
              data-testid="button-ai-generate"
            >
              {aiCompose.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Sparkles className="w-4 h-4 mr-2" />
              )}
              {aiCompose.isPending ? "Generating..." : "Generate Message"}
            </Button>
          </div>

          {(subject || content) && (
            <div className="space-y-4 border-t border-border pt-4">
              <div className="space-y-2">
                <Label>Subject</Label>
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  data-testid="input-ai-subject"
                />
              </div>
              <div className="space-y-2">
                <Label>Message</Label>
                <Textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={8}
                  data-testid="input-ai-content"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={handleSend}
                  disabled={sendMessage.isPending || broadcastMessage.isPending}
                  className="flex-1"
                  data-testid="button-ai-send"
                >
                  {(sendMessage.isPending || broadcastMessage.isPending) ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : isSubscriber ? (
                    <Copy className="w-4 h-4 mr-2" />
                  ) : (
                    <Send className="w-4 h-4 mr-2" />
                  )}
                  {isSubscriber
                    ? (copied ? "Copied" : "Copy to Clipboard")
                    : isBroadcast
                    ? "Broadcast to All"
                    : "Send Message"}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showConfirmBroadcast} onOpenChange={setShowConfirmBroadcast}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Broadcast</DialogTitle>
            <DialogDescription>
              This will send the message to all {users?.length || 0} signed-in users. Are you sure?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowConfirmBroadcast(false)} data-testid="button-cancel-broadcast">
              Cancel
            </Button>
            <Button onClick={handleBroadcast} data-testid="button-confirm-broadcast">
              <Send className="w-4 h-4 mr-2" />
              Send to All
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

type PushDeliveryResult = { platform: string; tokenSuffix: string; success: boolean; reason?: string };
type PushUserResult = { userId: string; displayName: string; email: string | null };
type PushTokenResult = { platform: string; tokenSuffix: string; updatedAt: string | null };

function PushTab() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState<PushUserResult | null>(null);
  const [testTitle, setTestTitle] = useState("Test Push");
  const [testBody, setTestBody] = useState("This is a test push notification.");
  const [deliveryResults, setDeliveryResults] = useState<PushDeliveryResult[] | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data: statusData, isLoading: statusLoading, refetch: refetchStatus } = useQuery<{ apnsConfigured: boolean; fcmConfigured: boolean }>({
    queryKey: ['/api/push/status'],
    staleTime: 30_000,
  });

  const { data: usersData, isLoading: usersLoading } = useQuery<{ users: PushUserResult[] }>({
    queryKey: ['/api/admin/push/users/search', debouncedQuery],
    enabled: debouncedQuery.length >= 2,
    staleTime: 10_000,
    queryFn: async () => {
      const res = await fetch(`/api/admin/push/users/search?q=${encodeURIComponent(debouncedQuery)}`, { credentials: "include" });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
  });

  const { data: tokensData, isLoading: tokensLoading } = useQuery<{ tokens: PushTokenResult[] }>({
    queryKey: ['/api/admin/push/tokens', selectedUser?.userId],
    enabled: !!selectedUser,
    staleTime: 0,
  });

  const sendMutation = useMutation({
    mutationFn: async () => {
      if (!selectedUser) throw new Error("No user selected");
      const res = await apiRequest("POST", "/api/push/send", {
        userId: selectedUser.userId,
        title: testTitle,
        body: testBody,
      });
      return res.json();
    },
    onSuccess: (data) => {
      setDeliveryResults(data.results ?? []);
      if (data.results?.length === 0) {
        toast({ title: "No device tokens", description: "This user has no registered device tokens." });
      }
    },
    onError: (err: any) => {
      toast({ title: "Send failed", description: err.message, variant: "destructive" });
    },
  });

  function handleSearch(val: string) {
    setSearchQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedQuery(val), 400);
  }

  function selectUser(u: PushUserResult) {
    setSelectedUser(u);
    setDeliveryResults(null);
  }

  return (
    <div className="space-y-6">
      <Card data-testid="card-push-status">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Push Credential Status</CardTitle>
            <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => refetchStatus()} data-testid="button-refresh-push-status">
              <RefreshCw className="w-3.5 h-3.5" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {statusLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Checking...</div>
          ) : (
            <>
              <div className="flex items-center gap-3 text-sm" data-testid="status-apns">
                {statusData?.apnsConfigured
                  ? <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
                  : <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />}
                <span className={statusData?.apnsConfigured ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}>
                  APNs (iOS): {statusData?.apnsConfigured ? "Configured" : "Not configured — APNS_KEY_ID / APNS_TEAM_ID / APNS_PRIVATE_KEY missing"}
                </span>
              </div>
              <div className="flex items-center gap-3 text-sm" data-testid="status-fcm">
                {statusData?.fcmConfigured
                  ? <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
                  : <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />}
                <span className={statusData?.fcmConfigured ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}>
                  FCM (Android): {statusData?.fcmConfigured ? "Configured" : "Not configured — FCM_SERVICE_ACCOUNT_JSON missing"}
                </span>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">User Device Token Lookup</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                data-testid="input-push-user-search"
              />
            </div>
          </div>

          {usersLoading && debouncedQuery.length >= 2 && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Searching...</div>
          )}

          {usersData?.users && usersData.users.length > 0 && (
            <div className="border border-border rounded-md divide-y divide-border" data-testid="list-push-users">
              {usersData.users.map((u) => (
                <button
                  key={u.userId}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm text-left hover:bg-muted/50 transition-colors ${selectedUser?.userId === u.userId ? 'bg-primary/10' : ''}`}
                  onClick={() => selectUser(u)}
                  data-testid={`button-select-user-${u.userId}`}
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{u.displayName}</p>
                    {u.email && <p className="text-xs text-muted-foreground truncate">{u.email}</p>}
                  </div>
                </button>
              ))}
            </div>
          )}

          {debouncedQuery.length >= 2 && !usersLoading && usersData?.users?.length === 0 && (
            <p className="text-sm text-muted-foreground">No users found.</p>
          )}
        </CardContent>
      </Card>

      {selectedUser && (
        <Card data-testid="card-push-selected-user">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Smartphone className="w-4 h-4" />
              {selectedUser.displayName}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm font-medium mb-2">Registered Device Tokens</p>
              {tokensLoading && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Loading tokens...</div>}
              {tokensData?.tokens && tokensData.tokens.length === 0 && (
                <p className="text-sm text-muted-foreground" data-testid="text-no-tokens">No registered device tokens for this user.</p>
              )}
              {tokensData?.tokens && tokensData.tokens.length > 0 && (
                <div className="space-y-1" data-testid="list-device-tokens">
                  {tokensData.tokens.map((t, i) => (
                    <div key={i} className="flex items-center gap-3 text-sm py-1.5 border-b border-border last:border-0" data-testid={`row-token-${i}`}>
                      <Badge variant="outline" className="text-xs">{t.platform}</Badge>
                      <span className="font-mono text-muted-foreground">...{t.tokenSuffix}</span>
                      {t.updatedAt && (
                        <span className="text-xs text-muted-foreground ml-auto">
                          {format(new Date(t.updatedAt), "MMM d, yyyy HH:mm")}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 pt-2 border-t border-border">
              <p className="text-sm font-medium">Send Test Push</p>
              <div className="space-y-2">
                <Input
                  placeholder="Title"
                  value={testTitle}
                  onChange={(e) => setTestTitle(e.target.value)}
                  data-testid="input-test-push-title"
                />
                <Input
                  placeholder="Body"
                  value={testBody}
                  onChange={(e) => setTestBody(e.target.value)}
                  data-testid="input-test-push-body"
                />
              </div>
              <Button
                onClick={() => { setDeliveryResults(null); sendMutation.mutate(); }}
                disabled={sendMutation.isPending || !testTitle || !testBody}
                data-testid="button-send-test-push"
              >
                {sendMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Bell className="w-4 h-4 mr-2" />}
                Send Test Push
              </Button>

              {deliveryResults !== null && (
                <div className="space-y-1 mt-2" data-testid="list-delivery-results">
                  {deliveryResults.length === 0 && (
                    <p className="text-sm text-muted-foreground" data-testid="text-no-delivery-results">No tokens — nothing was sent.</p>
                  )}
                  {deliveryResults.map((r, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm" data-testid={`row-delivery-result-${i}`}>
                      {r.success
                        ? <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
                        : <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />}
                      <Badge variant="outline" className="text-xs">{r.platform}</Badge>
                      <span className="font-mono text-muted-foreground text-xs">...{r.tokenSuffix}</span>
                      {r.success
                        ? <span className="text-green-600 dark:text-green-400">Delivered</span>
                        : <span className="text-red-600 dark:text-red-400">{r.reason || "Failed"}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function AudioApiStatus() {
  const { data, isLoading, refetch, isFetching } = useQuery<{ ok: boolean; status: string; detail: string }>({
    queryKey: ['/api/admin/health/audio'],
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  return (
    <div className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${
      isLoading || isFetching ? 'border-border bg-muted/30' :
      data?.ok ? 'border-green-600/30 bg-green-600/10' : 'border-yellow-500/40 bg-yellow-500/10'
    }`} data-testid="card-audio-api-status">
      <Radio className={`w-4 h-4 mt-0.5 flex-shrink-0 ${
        isLoading || isFetching ? 'text-muted-foreground animate-pulse' :
        data?.ok ? 'text-green-500' : 'text-yellow-500'
      }`} />
      <div className="flex-1 min-w-0">
        <p className="font-medium leading-none mb-1">
          {isLoading ? 'Checking Audio Bible API...' :
           data?.status === 'OK' ? 'Audio Bible API is working (IQ Bible)' :
           data?.status === 'FALLBACK_OK' ? 'Audio Bible active via backup source' :
           data?.ok ? 'Audio Bible working' :
           `Audio Bible issue: ${data?.status}`}
        </p>
        {data && !isLoading && (
          <p className="text-xs text-muted-foreground leading-relaxed">{data.detail}</p>
        )}
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="w-7 h-7 flex-shrink-0"
        onClick={() => refetch()}
        disabled={isFetching}
        data-testid="button-refresh-audio-status"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
      </Button>
    </div>
  );
}

export default function Admin() {
  const { data: user, isLoading } = useCurrentUser();
  const [activeTab, setActiveTab] = useState<Tab>("community");

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user?.isAdmin) {
    return <Redirect to="/" />;
  }

  const tabs = [
    { id: "community" as Tab, label: "Community", icon: Users },
    { id: "events" as Tab, label: "Events", icon: CalendarDays },
    { id: "ai-agent" as Tab, label: "AI Agent", icon: Bot },
    { id: "push" as Tab, label: "Push", icon: Bell },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/profile">
          <Button variant="ghost" size="icon" data-testid="button-back-to-profile">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-display font-bold text-primary">Admin Panel</h1>
          <p className="text-muted-foreground">Manage your community and events</p>
        </div>
      </div>

      <AudioApiStatus />

      <div className="flex gap-2 border-b border-border pb-2 overflow-x-auto">
        {tabs.map((tab) => (
          <Button
            key={tab.id}
            variant={activeTab === tab.id ? "default" : "ghost"}
            onClick={() => setActiveTab(tab.id)}
            className="flex-shrink-0"
            data-testid={`tab-${tab.id}`}
          >
            <tab.icon className="w-4 h-4 mr-2" />
            {tab.label}
          </Button>
        ))}
      </div>

      <div className="py-4">
        {activeTab === "community" && <CommunityTab />}
        {activeTab === "events" && <EventsTab />}
        {activeTab === "ai-agent" && <AIAgentTab />}
        {activeTab === "push" && <PushTab />}
      </div>
    </div>
  );
}
