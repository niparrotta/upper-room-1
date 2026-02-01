import { useMessages, useSendMessage } from "@/hooks/use-community";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, MessageCircle, User, Loader2 } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { formatDistanceToNow } from "date-fns";
import { useAuth } from "@/hooks/use-auth";

export default function Community() {
  const { data: messages, isLoading } = useMessages();
  const sendMutation = useSendMessage();
  const [content, setContent] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    
    try {
      await sendMutation.mutateAsync({ content });
      setContent("");
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] max-w-4xl mx-auto">
      <div className="mb-6">
         <h1 className="text-3xl font-display font-bold mb-2">Community</h1>
         <p className="text-muted-foreground font-serif">Encourage one another and build each other up.</p>
      </div>

      <div className="flex-1 bg-white rounded-3xl shadow-xl shadow-stone-200/50 border border-white/50 overflow-hidden flex flex-col">
        {/* Chat Header */}
        <div className="p-4 border-b border-border/40 bg-secondary/30 flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-primary" />
          <span className="font-medium text-sm">General Chat</span>
          <span className="ml-auto text-xs text-muted-foreground bg-white/50 px-2 py-1 rounded-full">
            {messages?.length || 0} messages
          </span>
        </div>

        {/* Messages List */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 bg-stone-50/30">
          {isLoading ? (
             <div className="flex justify-center py-10">
               <Loader2 className="w-8 h-8 animate-spin text-primary/30" />
             </div>
          ) : messages?.length === 0 ? (
             <div className="text-center py-20 text-muted-foreground italic font-serif">
               Be the first to share a word of encouragement...
             </div>
          ) : (
            messages?.map((msg) => {
              const isMe = msg.username === user?.firstName || msg.userId === user?.id; // Simple check, ideally use ID
              return (
                <div key={msg.id} className={`flex gap-3 ${isMe ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold ${isMe ? 'bg-primary text-white' : 'bg-stone-200 text-stone-600'}`}>
                    {msg.username?.[0] || 'U'}
                  </div>
                  <div className={`max-w-[75%] space-y-1 ${isMe ? 'items-end flex flex-col' : ''}`}>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
                      <span className="font-bold text-foreground">{msg.username}</span>
                      <span>•</span>
                      <span>{msg.createdAt && formatDistanceToNow(new Date(msg.createdAt))} ago</span>
                    </div>
                    <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                      isMe 
                        ? 'bg-primary text-primary-foreground rounded-tr-none shadow-md shadow-primary/20' 
                        : 'bg-white border border-border/60 rounded-tl-none shadow-sm'
                    }`}>
                      {msg.content}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Input Area */}
        <div className="p-4 bg-white border-t border-border/40">
          <form onSubmit={handleSend} className="flex gap-3">
             <Input
               value={content}
               onChange={(e) => setContent(e.target.value)}
               placeholder="Type an encouraging message..."
               className="flex-1 bg-stone-50 border-border/60 focus:border-primary/50 focus:ring-primary/10 rounded-xl"
               disabled={sendMutation.isPending}
             />
             <Button 
               type="submit" 
               size="icon" 
               className="rounded-xl bg-primary hover:bg-primary/90 shadow-lg shadow-primary/20 shrink-0 h-10 w-10"
               disabled={!content.trim() || sendMutation.isPending}
             >
               {sendMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 ml-0.5" />}
             </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
