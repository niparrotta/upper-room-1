import { useState } from "react";
import { useCurrentUser } from "@/hooks/use-user";
import {
  useAdminUsers,
  useUpdateAdminUser,
  useSendAdminMessage,
  useAdminVoiceProfiles,
  useDeleteVoiceProfile,
  useResetVoiceAttempts,
  useAdminEvents,
  useCreateEvent,
  useUpdateEvent,
  useDeleteEvent,
} from "@/hooks/use-admin";
import { Redirect } from "wouter";
import { 
  Users, Loader2, 
  Trash2, Mail, Phone, Shield, ShieldCheck,
  ArrowLeft, Mic, MicOff, RotateCcw, CheckCircle, Clock, XCircle, MessageSquare,
  CalendarDays, Plus, Pencil, MapPin, MessageCircle
} from "lucide-react";
import { useRef } from "react";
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

type Tab = "users" | "events" | "subscribers";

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
        <DialogContent className="max-h-[90vh] overflow-y-auto">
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

function UsersTab() {
  const { data: users, isLoading } = useAdminUsers();
  const { data: voiceProfiles } = useAdminVoiceProfiles();
  const updateUser = useUpdateAdminUser();
  const sendMessage = useSendAdminMessage();
  const deleteVoice = useDeleteVoiceProfile();
  const resetAttempts = useResetVoiceAttempts();
  const { toast } = useToast();
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [messageOpen, setMessageOpen] = useState(false);
  const [messageSubject, setMessageSubject] = useState("");
  const [messageContent, setMessageContent] = useState("");

  // Create a map for O(1) voice profile lookup
  const voiceProfileMap = new Map(voiceProfiles?.map(p => [p.userId, p]) || []);
  
  // Helper to get voice profile for a user
  const getVoiceProfile = (userId: string) => {
    return voiceProfileMap.get(userId);
  };

  // Helper to render voice status badge
  const renderVoiceStatus = (userId: string) => {
    const profile = getVoiceProfile(userId);
    if (!profile) {
      return (
        <Badge variant="outline" className="text-xs">
          <MicOff className="w-3 h-3 mr-1" />
          No Voice
        </Badge>
      );
    }
    switch (profile.status) {
      case 'ready':
        return (
          <Badge variant="secondary" className="text-xs bg-green-500/20 text-green-600">
            <CheckCircle className="w-3 h-3 mr-1" />
            Active
          </Badge>
        );
      case 'processing':
        return (
          <Badge variant="secondary" className="text-xs bg-yellow-500/20 text-yellow-600">
            <Clock className="w-3 h-3 mr-1" />
            Processing
          </Badge>
        );
      case 'failed':
        return (
          <Badge variant="secondary" className="text-xs bg-red-500/20 text-red-600">
            <XCircle className="w-3 h-3 mr-1" />
            Failed
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-xs">
            <Clock className="w-3 h-3 mr-1" />
            Pending
          </Badge>
        );
    }
  };

  const handleDeleteVoice = async (userId: string) => {
    try {
      await deleteVoice.mutateAsync(userId);
      toast({ title: "Voice profile deleted successfully" });
    } catch {
      toast({ title: "Failed to delete voice profile", variant: "destructive" });
    }
  };

  const handleResetAttempts = async (userId: string) => {
    try {
      await resetAttempts.mutateAsync(userId);
      toast({ title: "Voice clone attempts reset successfully" });
    } catch {
      toast({ title: "Failed to reset attempts", variant: "destructive" });
    }
  };

  const toggleAdmin = async (userId: string, currentStatus: boolean) => {
    try {
      await updateUser.mutateAsync({ id: userId, data: { isAdmin: !currentStatus } });
      toast({ title: `User ${!currentStatus ? "promoted to" : "removed from"} admin` });
    } catch {
      toast({ title: "Failed to update user", variant: "destructive" });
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-display font-bold">User Accounts ({users?.length || 0})</h2>
      </div>

      <div className="grid gap-4">
        {users?.map((user) => (
          <Card key={user.id} className="bg-card border-border">
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 flex-1">
                  <div className="w-12 h-12 rounded-full bg-sidebar-accent flex items-center justify-center">
                    {user.profileImageUrl ? (
                      <img src={user.profileImageUrl} alt="" className="w-full h-full rounded-full object-cover" />
                    ) : (
                      <Users className="w-6 h-6 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-foreground truncate">
                        {user.firstName} {user.lastName}
                      </p>
                      {user.isAdmin && (
                        <Badge variant="secondary" className="text-xs">
                          <ShieldCheck className="w-3 h-3 mr-1" />
                          Admin
                        </Badge>
                      )}
                      {renderVoiceStatus(user.id)}
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      {user.email && (
                        <span className="flex items-center gap-1">
                          <Mail className="w-3 h-3" />
                          {user.email}
                        </span>
                      )}
                      {user.phoneNumber && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {user.phoneNumber}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Joined {format(new Date(user.createdAt!), "MMM d, yyyy")}
                      {getVoiceProfile(user.id) && (
                        <span className="ml-2">
                          • Attempts: {getVoiceProfile(user.id)?.cloneAttempts ?? 0}/2
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Voice Management Buttons */}
                  {getVoiceProfile(user.id) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDeleteVoice(user.id)}
                      disabled={deleteVoice.isPending}
                      title="Delete Voice"
                      data-testid={`button-delete-voice-${user.id}`}
                    >
                      <MicOff className="w-4 h-4" />
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleResetAttempts(user.id)}
                    disabled={resetAttempts.isPending}
                    title="Reset Clone Attempts"
                    data-testid={`button-reset-attempts-${user.id}`}
                  >
                    <RotateCcw className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedUser(user);
                      setMessageOpen(true);
                    }}
                    data-testid={`button-message-user-${user.id}`}
                  >
                    <MessageSquare className="w-4 h-4" />
                  </Button>
                  <Button
                    variant={user.isAdmin ? "destructive" : "outline"}
                    size="sm"
                    onClick={() => toggleAdmin(user.id, user.isAdmin || false)}
                    disabled={updateUser.isPending}
                    data-testid={`button-toggle-admin-${user.id}`}
                  >
                    <Shield className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={messageOpen} onOpenChange={setMessageOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Message to {selectedUser?.firstName} {selectedUser?.lastName}</DialogTitle>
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
    </div>
  );
}

function SubscribersTab() {
  const { data: subscribers, isLoading } = useQuery<EmailSubscriber[]>({
    queryKey: ["/api/admin/subscribers"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/subscribers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/subscribers"] });
    },
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-display font-bold text-foreground" data-testid="text-subscribers-heading">
          Subscribers ({subscribers?.length || 0})
        </h2>
      </div>

      {!subscribers || subscribers.length === 0 ? (
        <Card className="bg-card border-border">
          <CardContent className="p-8 text-center">
            <Mail className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-foreground font-medium">No subscribers yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Share your landing page to start collecting emails
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {subscribers.map((sub) => (
            <Card key={sub.id} className="bg-card border-border" data-testid={`card-subscriber-${sub.id}`}>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-medium text-foreground">
                    {sub.email}
                  </p>
                  {sub.phone && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3" /> {sub.phone}
                    </p>
                  )}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1 flex-wrap">
                    {sub.name && <span>{sub.name}</span>}
                    <span>{sub.createdAt ? format(new Date(sub.createdAt), 'MMM d, yyyy') : ''}</span>
                    {sub.wantsEmail && (
                      <Badge variant="outline" className="text-[10px] py-0 gap-1">
                        <Mail className="w-3 h-3" /> Email
                      </Badge>
                    )}
                    {sub.wantsWhatsApp && (
                      <Badge variant="outline" className="text-[10px] py-0 gap-1 border-green-600/50 text-green-600">
                        <MessageCircle className="w-3 h-3" /> WhatsApp
                      </Badge>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => deleteMutation.mutate(sub.id)}
                  disabled={deleteMutation.isPending}
                  data-testid={`button-delete-subscriber-${sub.id}`}
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Admin() {
  const { data: user, isLoading } = useCurrentUser();
  const [activeTab, setActiveTab] = useState<Tab>("users");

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
    { id: "users" as Tab, label: "Users", icon: Users },
    { id: "events" as Tab, label: "Events", icon: CalendarDays },
    { id: "subscribers" as Tab, label: "Subscribers", icon: Mail },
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
          <p className="text-muted-foreground">Manage your app content and users</p>
        </div>
      </div>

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
        {activeTab === "users" && <UsersTab />}
        {activeTab === "events" && <EventsTab />}
        {activeTab === "subscribers" && <SubscribersTab />}
      </div>
    </div>
  );
}
