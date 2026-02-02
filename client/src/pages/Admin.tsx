import { useState } from "react";
import { useCurrentUser } from "@/hooks/use-user";
import {
  useAdminUsers,
  useUpdateAdminUser,
  useAdminMeditations,
  useCreateAdminMeditation,
  useUpdateAdminMeditation,
  useDeleteAdminMeditation,
  useGenerateMeditationVariants,
  useAdminVideos,
  useCreateAdminVideo,
  useUpdateAdminVideo,
  useDeleteAdminVideo,
  useSendAdminMessage,
  useReadingPlans,
  useCreateReadingPlan,
  useUpdateReadingPlan,
  useChapterVideos,
  useCreateChapterVideo,
  useUpdateChapterVideo,
  useDeleteChapterVideo,
} from "@/hooks/use-admin";
import { Redirect } from "wouter";
import { 
  Users, Sparkles, Video, MessageSquare, Loader2, 
  Plus, Trash2, Edit, Mail, Phone, Shield, ShieldCheck,
  Eye, EyeOff, ArrowLeft, BookOpen, Calendar, Languages
} from "lucide-react";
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

type Tab = "users" | "meditations" | "videos" | "reading";

function UsersTab() {
  const { data: users, isLoading } = useAdminUsers();
  const updateUser = useUpdateAdminUser();
  const sendMessage = useSendAdminMessage();
  const { toast } = useToast();
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [messageOpen, setMessageOpen] = useState(false);
  const [messageSubject, setMessageSubject] = useState("");
  const [messageContent, setMessageContent] = useState("");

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
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-foreground truncate">
                        {user.firstName} {user.lastName}
                      </p>
                      {user.isAdmin && (
                        <Badge variant="secondary" className="text-xs">
                          <ShieldCheck className="w-3 h-3 mr-1" />
                          Admin
                        </Badge>
                      )}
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
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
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
  const generateVariants = useGenerateMeditationVariants();
  const { toast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    script: "",
    category: "",
    gender: "neutral",
    language: "en",
    isPublished: false,
  });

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

  const handleGenerateVariants = async (id: number) => {
    try {
      toast({ title: "Generating variants...", description: "This may take a minute." });
      const result = await generateVariants.mutateAsync(id);
      toast({ 
        title: "Variants generated!", 
        description: `Created ${result.variants?.length || 0} language/gender versions.` 
      });
    } catch {
      toast({ title: "Failed to generate variants", variant: "destructive" });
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
        <h2 className="text-xl font-display font-bold">Meditation Scripts ({meditations?.length || 0})</h2>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-meditation">
              <Plus className="w-4 h-4 mr-2" />
              Add Meditation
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
                  {meditation.isOriginal !== false && !meditation.parentId && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleGenerateVariants(meditation.id)}
                      disabled={generateVariants.isPending}
                      data-testid={`button-generate-variants-${meditation.id}`}
                    >
                      {generateVariants.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <Languages className="w-4 h-4 mr-1" />
                          Generate All
                        </>
                      )}
                    </Button>
                  )}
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

function VideosTab() {
  const { data: videos, isLoading } = useAdminVideos();
  const createVideo = useCreateAdminVideo();
  const updateVideo = useUpdateAdminVideo();
  const deleteVideo = useDeleteAdminVideo();
  const { toast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    url: "",
    category: "",
    isPublished: false,
  });

  const handleCreate = async () => {
    try {
      await createVideo.mutateAsync(formData);
      toast({ title: "Video added successfully!" });
      setIsCreateOpen(false);
      setFormData({ title: "", description: "", url: "", category: "", isPublished: false });
    } catch {
      toast({ title: "Failed to add video", variant: "destructive" });
    }
  };

  const togglePublish = async (id: number, currentStatus: boolean) => {
    try {
      await updateVideo.mutateAsync({ id, data: { isPublished: !currentStatus } });
      toast({ title: `Video ${!currentStatus ? "published" : "unpublished"}` });
    } catch {
      toast({ title: "Failed to update video", variant: "destructive" });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteVideo.mutateAsync(id);
      toast({ title: "Video deleted" });
    } catch {
      toast({ title: "Failed to delete video", variant: "destructive" });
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
        <h2 className="text-xl font-display font-bold">Videos ({videos?.length || 0})</h2>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-video">
              <Plus className="w-4 h-4 mr-2" />
              Add Video
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Video</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="video-title">Title</Label>
                <Input
                  id="video-title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Video title"
                  data-testid="input-video-title"
                />
              </div>
              <div>
                <Label htmlFor="video-url">Video URL (YouTube or hosted)</Label>
                <Input
                  id="video-url"
                  value={formData.url}
                  onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                  placeholder="https://youtube.com/watch?v=..."
                  data-testid="input-video-url"
                />
              </div>
              <div>
                <Label htmlFor="video-description">Description</Label>
                <Textarea
                  id="video-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="A brief description..."
                  data-testid="input-video-description"
                />
              </div>
              <div>
                <Label htmlFor="video-category">Category</Label>
                <Select value={formData.category} onValueChange={(v) => setFormData({ ...formData, category: v })}>
                  <SelectTrigger data-testid="select-video-category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="teaching">Teaching</SelectItem>
                    <SelectItem value="worship">Worship</SelectItem>
                    <SelectItem value="testimony">Testimony</SelectItem>
                    <SelectItem value="meditation">Meditation</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="video-published">Publish immediately</Label>
                <Switch
                  id="video-published"
                  checked={formData.isPublished}
                  onCheckedChange={(v) => setFormData({ ...formData, isPublished: v })}
                  data-testid="switch-video-publish"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
              <Button 
                onClick={handleCreate} 
                disabled={createVideo.isPending || !formData.title || !formData.url}
                data-testid="button-save-video"
              >
                {createVideo.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add Video"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {videos?.map((video) => (
          <Card key={video.id} className="bg-card border-border">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex gap-4 flex-1">
                  <div className="w-24 h-16 bg-sidebar-accent rounded-lg flex items-center justify-center flex-shrink-0">
                    <Video className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-medium text-foreground">{video.title}</h3>
                      <Badge variant={video.isPublished ? "default" : "secondary"}>
                        {video.isPublished ? "Published" : "Draft"}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-1">{video.description || video.url}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Added {format(new Date(video.createdAt!), "MMM d, yyyy")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => togglePublish(video.id, video.isPublished || false)}
                    data-testid={`button-toggle-video-publish-${video.id}`}
                  >
                    {video.isPublished ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(video.id)}
                    className="text-destructive hover:text-destructive"
                    data-testid={`button-delete-video-${video.id}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {videos?.length === 0 && (
          <Card className="bg-card border-border">
            <CardContent className="p-8 text-center">
              <Video className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No videos yet. Add your first one!</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function ReadingPlanTab() {
  const { data: plans, isLoading: plansLoading } = useReadingPlans();
  const createPlan = useCreateReadingPlan();
  const updatePlan = useUpdateReadingPlan();
  const { toast } = useToast();
  
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newPlanTitle, setNewPlanTitle] = useState("");
  const [newPlanStartDate, setNewPlanStartDate] = useState("");
  
  const { data: chapters, isLoading: chaptersLoading } = useChapterVideos(selectedPlanId);
  const createChapter = useCreateChapterVideo();
  const updateChapter = useUpdateChapterVideo();
  const deleteChapter = useDeleteChapterVideo();
  
  const [chapterOpen, setChapterOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<any>(null);
  const [chapterForm, setChapterForm] = useState({
    dayNumber: 1,
    chapterOrder: 1,
    bookName: "",
    chapterNumber: 1,
    title: "",
    videoUrl: "",
  });

  const handleCreatePlan = async () => {
    if (!newPlanTitle || !newPlanStartDate) return;
    try {
      const plan = await createPlan.mutateAsync({
        title: newPlanTitle,
        startDate: newPlanStartDate,
        isActive: true,
      });
      toast({ title: "Reading plan created!" });
      setCreateOpen(false);
      setNewPlanTitle("");
      setNewPlanStartDate("");
      setSelectedPlanId(plan.id);
    } catch {
      toast({ title: "Failed to create plan", variant: "destructive" });
    }
  };

  const toggleActive = async (planId: number, currentStatus: boolean) => {
    try {
      await updatePlan.mutateAsync({ id: planId, data: { isActive: !currentStatus } });
      toast({ title: currentStatus ? "Plan deactivated" : "Plan activated" });
    } catch {
      toast({ title: "Failed to update plan", variant: "destructive" });
    }
  };

  const handleSaveChapter = async () => {
    if (!selectedPlanId || !chapterForm.bookName || !chapterForm.title) return;
    try {
      if (editingChapter) {
        await updateChapter.mutateAsync({
          id: editingChapter.id,
          planId: selectedPlanId,
          data: chapterForm,
        });
        toast({ title: "Chapter updated!" });
      } else {
        await createChapter.mutateAsync({
          ...chapterForm,
          planId: selectedPlanId,
        });
        toast({ title: "Chapter added!" });
      }
      setChapterOpen(false);
      setEditingChapter(null);
      setChapterForm({
        dayNumber: 1,
        chapterOrder: 1,
        bookName: "",
        chapterNumber: 1,
        title: "",
        videoUrl: "",
      });
    } catch {
      toast({ title: "Failed to save chapter", variant: "destructive" });
    }
  };

  const handleDeleteChapter = async (chapterId: number) => {
    if (!selectedPlanId) return;
    try {
      await deleteChapter.mutateAsync({ id: chapterId, planId: selectedPlanId });
      toast({ title: "Chapter deleted" });
    } catch {
      toast({ title: "Failed to delete chapter", variant: "destructive" });
    }
  };

  const openEditChapter = (chapter: any) => {
    setEditingChapter(chapter);
    setChapterForm({
      dayNumber: chapter.dayNumber,
      chapterOrder: chapter.chapterOrder,
      bookName: chapter.bookName,
      chapterNumber: chapter.chapterNumber,
      title: chapter.title,
      videoUrl: chapter.videoUrl || "",
    });
    setChapterOpen(true);
  };

  if (plansLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const selectedPlan = plans?.find(p => p.id === selectedPlanId);
  const groupedChapters = chapters?.reduce((acc, ch) => {
    if (!acc[ch.dayNumber]) acc[ch.dayNumber] = [];
    acc[ch.dayNumber].push(ch);
    return acc;
  }, {} as Record<number, typeof chapters>);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-xl font-display font-bold">Reading Plans ({plans?.length || 0})</h2>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-plan">
              <Plus className="w-4 h-4 mr-2" />
              New Plan
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Reading Plan</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Plan Title</Label>
                <Input
                  placeholder="Bible in a Year 2026"
                  value={newPlanTitle}
                  onChange={(e) => setNewPlanTitle(e.target.value)}
                  data-testid="input-plan-title"
                />
              </div>
              <div className="space-y-2">
                <Label>Start Date (Day 1)</Label>
                <Input
                  type="date"
                  value={newPlanStartDate}
                  onChange={(e) => setNewPlanStartDate(e.target.value)}
                  data-testid="input-plan-start-date"
                />
              </div>
            </div>
            <DialogFooter>
              <Button onClick={handleCreatePlan} disabled={createPlan.isPending} data-testid="button-save-plan">
                {createPlan.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create Plan"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {plans?.map((plan) => (
          <Card 
            key={plan.id} 
            className={`bg-card border-border cursor-pointer transition-colors ${selectedPlanId === plan.id ? 'ring-2 ring-primary' : ''}`}
            onClick={() => setSelectedPlanId(plan.id)}
          >
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-foreground">{plan.title}</h3>
                  <p className="text-sm text-muted-foreground flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    Starts: {format(new Date(plan.startDate), "MMM d, yyyy")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={plan.isActive ? "default" : "secondary"}>
                    {plan.isActive ? "Active" : "Inactive"}
                  </Badge>
                  <Switch
                    checked={plan.isActive}
                    onCheckedChange={() => toggleActive(plan.id, plan.isActive)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {selectedPlan && (
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center justify-between flex-wrap gap-2">
              <span>Chapters for: {selectedPlan.title}</span>
              <Dialog open={chapterOpen} onOpenChange={setChapterOpen}>
                <DialogTrigger asChild>
                  <Button 
                    size="sm"
                    onClick={() => {
                      setEditingChapter(null);
                      setChapterForm({
                        dayNumber: 1,
                        chapterOrder: 1,
                        bookName: "",
                        chapterNumber: 1,
                        title: "",
                        videoUrl: "",
                      });
                    }}
                    data-testid="button-add-chapter"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Chapter
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingChapter ? "Edit Chapter" : "Add Chapter"}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Day Number</Label>
                        <Input
                          type="number"
                          min={1}
                          value={chapterForm.dayNumber}
                          onChange={(e) => setChapterForm({...chapterForm, dayNumber: parseInt(e.target.value) || 1})}
                          data-testid="input-day-number"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Order (1-5)</Label>
                        <Input
                          type="number"
                          min={1}
                          max={5}
                          value={chapterForm.chapterOrder}
                          onChange={(e) => setChapterForm({...chapterForm, chapterOrder: parseInt(e.target.value) || 1})}
                          data-testid="input-chapter-order"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Book Name</Label>
                        <Input
                          placeholder="Genesis"
                          value={chapterForm.bookName}
                          onChange={(e) => setChapterForm({...chapterForm, bookName: e.target.value})}
                          data-testid="input-book-name"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Chapter #</Label>
                        <Input
                          type="number"
                          min={1}
                          value={chapterForm.chapterNumber}
                          onChange={(e) => setChapterForm({...chapterForm, chapterNumber: parseInt(e.target.value) || 1})}
                          data-testid="input-chapter-number"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Display Title</Label>
                      <Input
                        placeholder="Genesis 1"
                        value={chapterForm.title}
                        onChange={(e) => setChapterForm({...chapterForm, title: e.target.value})}
                        data-testid="input-chapter-title"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Video URL (YouTube or hosted)</Label>
                      <Input
                        placeholder="https://youtube.com/watch?v=..."
                        value={chapterForm.videoUrl}
                        onChange={(e) => setChapterForm({...chapterForm, videoUrl: e.target.value})}
                        data-testid="input-video-url"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={handleSaveChapter} disabled={createChapter.isPending || updateChapter.isPending} data-testid="button-save-chapter">
                      {(createChapter.isPending || updateChapter.isPending) ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Chapter"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {chaptersLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            ) : chapters?.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No chapters added yet. Click "Add Chapter" to start building your reading plan.</p>
            ) : (
              <div className="space-y-6">
                {Object.entries(groupedChapters || {}).sort(([a], [b]) => Number(a) - Number(b)).map(([day, dayChapters]) => (
                  <div key={day} className="space-y-2">
                    <h4 className="font-bold text-primary flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      Day {day}
                    </h4>
                    <div className="grid gap-2">
                      {dayChapters?.sort((a, b) => a.chapterOrder - b.chapterOrder).map((chapter) => (
                        <div key={chapter.id} className="flex items-center justify-between p-3 bg-sidebar-accent/50 rounded-lg">
                          <div className="flex items-center gap-3">
                            <Badge variant="outline">{chapter.chapterOrder}</Badge>
                            <div>
                              <p className="font-medium">{chapter.title}</p>
                              <p className="text-xs text-muted-foreground">{chapter.videoUrl ? "Video linked" : "No video"}</p>
                            </div>
                          </div>
                          <div className="flex gap-1">
                            <Button size="icon" variant="ghost" onClick={() => openEditChapter(chapter)} data-testid={`button-edit-chapter-${chapter.id}`}>
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => handleDeleteChapter(chapter.id)} data-testid={`button-delete-chapter-${chapter.id}`}>
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {plans?.length === 0 && (
        <Card className="bg-card border-border">
          <CardContent className="p-8 text-center">
            <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No reading plans yet. Create your first one!</p>
          </CardContent>
        </Card>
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
    { id: "reading" as Tab, label: "Reading Plan", icon: BookOpen },
    { id: "meditations" as Tab, label: "Meditations", icon: Sparkles },
    { id: "videos" as Tab, label: "Videos", icon: Video },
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
        {activeTab === "reading" && <ReadingPlanTab />}
        {activeTab === "meditations" && <MeditationsTab />}
        {activeTab === "videos" && <VideosTab />}
      </div>
    </div>
  );
}
