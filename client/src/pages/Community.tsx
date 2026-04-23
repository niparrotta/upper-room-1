import { useMessages, useSendMessage } from "@/hooks/use-community";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, MessageCircle, User, Loader2, Users } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { formatDistanceToNow } from "date-fns";
import { enUS, es, it } from "date-fns/locale";
import { useAuth } from "@/hooks/use-auth";
import { useTranslation } from "react-i18next";

export default function Community() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';
  const dateFnsLocale = lang.startsWith('es') ? es : lang.startsWith('it') ? it : enUS;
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
    <div className="flex flex-col h-[calc(100vh-8rem)] max-w-4xl mx-auto animate-fade-in">
      <div className="mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/15 flex items-center justify-center flex-shrink-0">
            <Users className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground" data-testid="text-community-heading">{t('community.heading')}</h1>
            <p className="text-sm text-muted-foreground/70">{t('community.encourageSubtitle')}</p>
          </div>
        </div>
      </div>

      <div className="flex-1 bg-card rounded-2xl border border-border overflow-hidden flex flex-col shadow-sm">
        <div className="p-4 border-b border-border/40 bg-muted/30 flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-primary" />
          <span className="font-medium text-sm text-foreground">{t('community.generalChat')}</span>
          <span className="ml-auto text-xs text-muted-foreground bg-background/80 px-2.5 py-1 rounded-full">
            {t('community.messageCount', { count: messages?.length || 0 })}
          </span>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5 bg-background/50">
          {isLoading ? (
             <div className="flex justify-center py-10">
               <Loader2 className="w-8 h-8 animate-spin text-primary/30" />
             </div>
          ) : messages?.length === 0 ? (
             <div className="text-center py-20 text-muted-foreground italic">
               {t('community.chatEmptyState')}
             </div>
          ) : (
            messages?.map((msg) => {
              const isMe = msg.username === user?.firstName || msg.userId === user?.id;
              return (
                <div key={msg.id} className={`flex gap-3 ${isMe ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold ${isMe ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                    {msg.username?.[0] || 'U'}
                  </div>
                  <div className={`max-w-[75%] space-y-1 ${isMe ? 'items-end flex flex-col' : ''}`}>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
                      <span className="font-bold text-foreground">{msg.username}</span>
                      <span>·</span>
                      <span>{msg.createdAt && formatDistanceToNow(new Date(msg.createdAt), { locale: dateFnsLocale, addSuffix: true })}</span>
                    </div>
                    <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                      isMe 
                        ? 'bg-primary text-primary-foreground rounded-tr-sm' 
                        : 'bg-card border border-border rounded-tl-sm'
                    }`}>
                      {msg.content}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-3 sm:p-4 bg-card border-t border-border/40">
          <form onSubmit={handleSend} className="flex gap-2 sm:gap-3">
             <Input
               value={content}
               onChange={(e) => setContent(e.target.value)}
               placeholder={t('community.messagePlaceholder')}
               className="flex-1 bg-background border-border/60 rounded-xl"
               disabled={sendMutation.isPending}
               data-testid="input-community-message"
             />
             <Button 
               type="submit" 
               size="icon" 
               className="rounded-xl shrink-0"
               disabled={!content.trim() || sendMutation.isPending}
               data-testid="button-send-message"
             >
               {sendMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 ml-0.5" />}
             </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
