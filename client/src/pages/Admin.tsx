import { useState } from "react";
import { useCurrentUser } from "@/hooks/use-user";
import {
  useAdminUsers,
  useUpdateAdminUser,
  useAdminMeditations,
  useCreateAdminMeditation,
  useUpdateAdminMeditation,
  useDeleteAdminMeditation,
  useGenerateMeditationAudio,
  useUploadMeditationAudio,
  useSendAdminMessage,
  useAdminVoiceProfiles,
  useDeleteVoiceProfile,
  useResetVoiceAttempts,
  useQuickAddMeditation,
} from "@/hooks/use-admin";
import { Redirect } from "wouter";
import { 
  Users, Sparkles, MessageSquare, Loader2, 
  Plus, Trash2, Edit, Mail, Phone, Shield, ShieldCheck,
  Eye, EyeOff, ArrowLeft, Volume2, Upload, Mic, MicOff, RotateCcw, CheckCircle, Clock, XCircle
} from "lucide-react";
import { useRef } from "react";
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

type Tab = "users" | "meditations";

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

function MeditationsTab() {
  const { data: meditations, isLoading } = useAdminMeditations();
  const createMeditation = useCreateAdminMeditation();
  const updateMeditation = useUpdateAdminMeditation();
  const deleteMeditation = useDeleteAdminMeditation();
  const generateAudio = useGenerateMeditationAudio();
  const uploadAudio = useUploadMeditationAudio();
  const quickAddMeditation = useQuickAddMeditation();
  const { toast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [generatingAudioId, setGeneratingAudioId] = useState<number | null>(null);
  const [uploadingAudioId, setUploadingAudioId] = useState<number | null>(null);
  const [quickAddData, setQuickAddData] = useState({
    title: "",
    script: "",
    category: "peace",
    publishAll: true,
  });
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    script: "",
    category: "",
    gender: "neutral",
    language: "en",
    isPublished: false,
  });
  const audioInputRefs = useRef<{ [key: number]: HTMLInputElement | null }>({});

  const handleCreate = async () => {
    try {
      await createMeditation.mutateAsync(formData);
      toast({ title: "Meditation created successfully!" });
      setIsCreateOpen(false);
      setFormData({ title: "", description: "", script: "", category: "", gender: "neutral", language: "en", isPublished: false });
    } catch {
      toast({ title: "Failed to create meditation", variant: "destructive" });
    }
  };

  const handleQuickAdd = async () => {
    try {
      const result = await quickAddMeditation.mutateAsync(quickAddData);
      toast({ 
        title: "Success!", 
        description: result.message || "Created 6 meditation variants (3 languages × 2 genders)"
      });
      setIsQuickAddOpen(false);
      setQuickAddData({ title: "", script: "", category: "peace", publishAll: true });
    } catch {
      toast({ title: "Failed to create meditations", variant: "destructive" });
    }
  };

  const togglePublish = async (id: number, currentStatus: boolean) => {
    try {
      await updateMeditation.mutateAsync({ id, data: { isPublished: !currentStatus } });
      toast({ title: `Meditation ${!currentStatus ? "published" : "unpublished"}` });
    } catch {
      toast({ title: "Failed to update meditation", variant: "destructive" });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteMeditation.mutateAsync(id);
      toast({ title: "Meditation deleted" });
    } catch {
      toast({ title: "Failed to delete meditation", variant: "destructive" });
    }
  };

  const handleGenerateAudio = async (id: number) => {
    setGeneratingAudioId(id);
    try {
      await generateAudio.mutateAsync({ id });
      toast({ title: "Audio generated successfully!" });
    } catch (error: any) {
      toast({ 
        title: "Failed to generate audio", 
        description: error?.message || "Please ensure ElevenLabs is configured",
        variant: "destructive" 
      });
    } finally {
      setGeneratingAudioId(null);
    }
  };

  const handleUploadAudio = async (id: number, file: File) => {
    setUploadingAudioId(id);
    try {
      await uploadAudio.mutateAsync({ id, file });
      toast({ title: "Audio uploaded successfully!" });
    } catch (error: any) {
      toast({ 
        title: "Failed to upload audio", 
        description: error?.message,
        variant: "destructive" 
      });
    } finally {
      setUploadingAudioId(null);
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
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-xl font-display font-bold">Meditation Scripts ({meditations?.length || 0})</h2>
        <div className="flex gap-2">
          <Dialog open={isQuickAddOpen} onOpenChange={setIsQuickAddOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-quick-add-meditation">
                <Sparkles className="w-4 h-4 mr-2" />
                Quick Add (Auto-Translate)
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Quick Add Meditation</DialogTitle>
              </DialogHeader>
              <p className="text-sm text-muted-foreground mb-4">
                Just enter the title and English script. The system will automatically create 6 versions: 
                English, Spanish, and Italian for both male and female users.
              </p>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="quick-title">Title (English)</Label>
                  <Input
                    id="quick-title"
                    value={quickAddData.title}
                    onChange={(e) => setQuickAddData({ ...quickAddData, title: e.target.value })}
                    placeholder="e.g., Finding Peace in Anxiety"
                    data-testid="input-quick-meditation-title"
                  />
                </div>
                <div>
                  <Label htmlFor="quick-category">Category</Label>
                  <Select value={quickAddData.category} onValueChange={(v) => setQuickAddData({ ...quickAddData, category: v })}>
                    <SelectTrigger data-testid="select-quick-meditation-category">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="peace">Peace</SelectItem>
                      <SelectItem value="anxiety">Anxiety</SelectItem>
                      <SelectItem value="gratitude">Gratitude</SelectItem>
                      <SelectItem value="faith">Faith</SelectItem>
                      <SelectItem value="healing">Healing</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="quick-script">Meditation Script (English)</Label>
                  <Textarea
                    id="quick-script"
                    value={quickAddData.script}
                    onChange={(e) => setQuickAddData({ ...quickAddData, script: e.target.value })}
                    placeholder="Enter the full meditation script in English..."
                    rows={10}
                    data-testid="input-quick-meditation-script"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="quick-publish">Publish all versions immediately</Label>
                  <Switch
                    id="quick-publish"
                    checked={quickAddData.publishAll}
                    onCheckedChange={(v) => setQuickAddData({ ...quickAddData, publishAll: v })}
                    data-testid="switch-quick-meditation-publish"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsQuickAddOpen(false)}>Cancel</Button>
                <Button 
                  onClick={handleQuickAdd} 
                  disabled={quickAddMeditation.isPending || !quickAddData.title || !quickAddData.script}
                  data-testid="button-save-quick-meditation"
                >
                  {quickAddMeditation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating 6 versions...
                    </>
                  ) : (
                    "Create All Versions"
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="button-add-meditation">
                <Plus className="w-4 h-4 mr-2" />
                Manual Add
              </Button>
            </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create New Meditation Script</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g., Finding Peace in Anxiety"
                  data-testid="input-meditation-title"
                />
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Input
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="A brief description..."
                  data-testid="input-meditation-description"
                />
              </div>
              <div>
                <Label htmlFor="category">Category</Label>
                <Select value={formData.category} onValueChange={(v) => setFormData({ ...formData, category: v })}>
                  <SelectTrigger data-testid="select-meditation-category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="peace">Peace</SelectItem>
                    <SelectItem value="anxiety">Anxiety</SelectItem>
                    <SelectItem value="gratitude">Gratitude</SelectItem>
                    <SelectItem value="faith">Faith</SelectItem>
                    <SelectItem value="healing">Healing</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="gender">Gender (for personalization)</Label>
                  <Select value={formData.gender} onValueChange={(v) => setFormData({ ...formData, gender: v })}>
                    <SelectTrigger data-testid="select-meditation-gender">
                      <SelectValue placeholder="Select gender" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="neutral">Neutral (All)</SelectItem>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="language">Language</Label>
                  <Select value={formData.language} onValueChange={(v) => setFormData({ ...formData, language: v })}>
                    <SelectTrigger data-testid="select-meditation-language">
                      <SelectValue placeholder="Select language" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="es">Español</SelectItem>
                      <SelectItem value="it">Italiano</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label htmlFor="script">Meditation Script</Label>
                <Textarea
                  id="script"
                  value={formData.script}
                  onChange={(e) => setFormData({ ...formData, script: e.target.value })}
                  placeholder="Enter the full meditation script..."
                  rows={8}
                  data-testid="input-meditation-script"
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="published">Publish immediately</Label>
                <Switch
                  id="published"
                  checked={formData.isPublished}
                  onCheckedChange={(v) => setFormData({ ...formData, isPublished: v })}
                  data-testid="switch-meditation-publish"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
              <Button 
                onClick={handleCreate} 
                disabled={createMeditation.isPending || !formData.title || !formData.script}
                data-testid="button-save-meditation"
              >
                {createMeditation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create Meditation"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <div className="grid gap-4">
        {meditations?.map((meditation) => (
          <Card key={meditation.id} className="bg-card border-border">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <h3 className="font-medium text-foreground">{meditation.title}</h3>
                    <Badge variant={meditation.isPublished ? "default" : "secondary"}>
                      {meditation.isPublished ? "Published" : "Draft"}
                    </Badge>
                    {meditation.category && (
                      <Badge variant="outline">{meditation.category}</Badge>
                    )}
                    {meditation.gender && meditation.gender !== "neutral" && (
                      <Badge variant="outline" className="capitalize">{meditation.gender}</Badge>
                    )}
                    {meditation.language && (
                      <Badge variant="outline">
                        {meditation.language === "en" ? "EN" : meditation.language === "es" ? "ES" : "IT"}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">{meditation.description || meditation.script.slice(0, 100)}...</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Created {format(new Date(meditation.createdAt!), "MMM d, yyyy")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    ref={(el) => { audioInputRefs.current[meditation.id] = el; }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleUploadAudio(meditation.id, file);
                      e.target.value = '';
                    }}
                    data-testid={`input-upload-audio-${meditation.id}`}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => audioInputRefs.current[meditation.id]?.click()}
                    disabled={uploadingAudioId === meditation.id}
                    title="Upload default audio file"
                    data-testid={`button-upload-audio-${meditation.id}`}
                  >
                    {uploadingAudioId === meditation.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className={`w-4 h-4 ${meditation.audioUrl ? "text-green-500" : ""}`} />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleGenerateAudio(meditation.id)}
                    disabled={generatingAudioId === meditation.id}
                    title={meditation.audioUrl ? "Regenerate Audio with AI" : "Generate Audio with AI"}
                    data-testid={`button-generate-audio-${meditation.id}`}
                  >
                    {generatingAudioId === meditation.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Volume2 className={`w-4 h-4 ${meditation.audioUrl ? "text-green-500" : ""}`} />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => togglePublish(meditation.id, meditation.isPublished || false)}
                    data-testid={`button-toggle-publish-${meditation.id}`}
                  >
                    {meditation.isPublished ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(meditation.id)}
                    className="text-destructive hover:text-destructive"
                    data-testid={`button-delete-meditation-${meditation.id}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {meditations?.length === 0 && (
          <Card className="bg-card border-border">
            <CardContent className="p-8 text-center">
              <Sparkles className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No meditation scripts yet. Create your first one!</p>
            </CardContent>
          </Card>
        )}
      </div>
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
    { id: "meditations" as Tab, label: "Meditations", icon: Sparkles },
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
        {activeTab === "meditations" && <MeditationsTab />}
      </div>
    </div>
  );
}
