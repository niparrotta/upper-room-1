import { useState } from "react";
import { useCurrentUser } from "@/hooks/use-user";
import {
  useAdminUsers,
  useUpdateAdminUser,
  useSendAdminMessage,
  useAdminVoiceProfiles,
  useDeleteVoiceProfile,
  useResetVoiceAttempts,
} from "@/hooks/use-admin";
import { Redirect } from "wouter";
import { 
  Users, Loader2, 
  Trash2, Mail, Phone, Shield, ShieldCheck,
  ArrowLeft, Mic, MicOff, RotateCcw, CheckCircle, Clock, XCircle, MessageSquare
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

type Tab = "users";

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
      </div>
    </div>
  );
}
