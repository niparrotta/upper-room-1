import { useState, useEffect, useRef, useMemo } from "react";
import { getTitleStyle } from "@/lib/badges";
import { ArrowLeft, ArrowRight, Book, Play, Pause, Search, Loader2, BookOpen, Volume2, Undo2, Redo2, CheckCircle2, ChevronDown, ChevronUp, Radio, BookMarked, ArrowUpRight, LocateFixed, ChevronsUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Link, useSearch } from "wouter";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { BIBLE_CURRICULUM, BookCurriculum } from "@/lib/bibleCurriculum";
import { getBookImage, getBookImagePosition } from "@/lib/bookImages";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { useListeningSession } from "@/contexts/ListeningSessionContext";
import { OpenMyRoomModal } from "@/components/OpenMyRoomModal";
import { ENABLE_ROOMS } from "@/lib/featureFlags";
import { estimateTimingData, getVerseAtTime, auditDrift, isLastChapter, type VerseTimingData } from "@/lib/verseTimingEngine";
import { useAuth } from "@/hooks/use-auth";
import { Slider } from "@/components/ui/slider";
import type { BookProgress as BookProgressType } from "@shared/schema";
import { SaveVerseSheet } from "@/components/SaveVerseSheet";

const BOOK_ALIASES: Record<string, string> = {
  'ge': 'Genesis', 'gen': 'Genesis',
  'ex': 'Exodus', 'exo': 'Exodus', 'exod': 'Exodus',
  'lev': 'Leviticus', 'lv': 'Leviticus',
  'num': 'Numbers', 'nm': 'Numbers', 'nb': 'Numbers',
  'deut': 'Deuteronomy', 'dt': 'Deuteronomy', 'deu': 'Deuteronomy',
  'josh': 'Joshua', 'jos': 'Joshua', 'jsh': 'Joshua',
  'jdg': 'Judges', 'judg': 'Judges', 'jg': 'Judges',
  'rth': 'Ruth', 'ru': 'Ruth',
  '1sa': '1 Samuel', '1sam': '1 Samuel', '1sm': '1 Samuel',
  '2sa': '2 Samuel', '2sam': '2 Samuel', '2sm': '2 Samuel',
  '1ki': '1 Kings', '1kgs': '1 Kings', '1kin': '1 Kings',
  '2ki': '2 Kings', '2kgs': '2 Kings', '2kin': '2 Kings',
  '1ch': '1 Chronicles', '1chr': '1 Chronicles', '1chron': '1 Chronicles',
  '2ch': '2 Chronicles', '2chr': '2 Chronicles', '2chron': '2 Chronicles',
  'ezra': 'Ezra', 'ezr': 'Ezra',
  'neh': 'Nehemiah', 'ne': 'Nehemiah',
  'esth': 'Esther', 'est': 'Esther',
  'job': 'Job', 'jb': 'Job',
  'ps': 'Psalms', 'psa': 'Psalms', 'psalm': 'Psalms', 'pss': 'Psalms', 'psm': 'Psalms',
  'prov': 'Proverbs', 'pro': 'Proverbs', 'prv': 'Proverbs', 'pr': 'Proverbs',
  'eccl': 'Ecclesiastes', 'ecc': 'Ecclesiastes', 'qoh': 'Ecclesiastes',
  'song': 'Song of Solomon', 'sos': 'Song of Solomon', 'sg': 'Song of Solomon', 'sol': 'Song of Solomon', 'ss': 'Song of Solomon',
  'isa': 'Isaiah', 'is': 'Isaiah',
  'jer': 'Jeremiah', 'je': 'Jeremiah',
  'lam': 'Lamentations', 'la': 'Lamentations',
  'ezek': 'Ezekiel', 'eze': 'Ezekiel', 'ezk': 'Ezekiel',
  'dan': 'Daniel', 'dn': 'Daniel',
  'hos': 'Hosea', 'ho': 'Hosea',
  'joel': 'Joel', 'jl': 'Joel',
  'amos': 'Amos', 'am': 'Amos',
  'obad': 'Obadiah', 'ob': 'Obadiah',
  'jon': 'Jonah',
  'mic': 'Micah', 'mi': 'Micah',
  'nah': 'Nahum', 'na': 'Nahum',
  'hab': 'Habakkuk',
  'zeph': 'Zephaniah', 'zep': 'Zephaniah', 'zph': 'Zephaniah',
  'hag': 'Haggai', 'hg': 'Haggai',
  'zech': 'Zechariah', 'zec': 'Zechariah', 'zch': 'Zechariah',
  'mal': 'Malachi', 'ml': 'Malachi',
  'matt': 'Matthew', 'mt': 'Matthew',
  'mk': 'Mark', 'mrk': 'Mark',
  'lk': 'Luke', 'lke': 'Luke',
  'jn': 'John', 'joh': 'John',
  'acts': 'Acts', 'ac': 'Acts',
  'rom': 'Romans', 'rm': 'Romans',
  '1cor': '1 Corinthians', '1co': '1 Corinthians',
  '2cor': '2 Corinthians', '2co': '2 Corinthians',
  'gal': 'Galatians', 'ga': 'Galatians',
  'eph': 'Ephesians',
  'phil': 'Philippians', 'php': 'Philippians',
  'col': 'Colossians',
  '1thess': '1 Thessalonians', '1th': '1 Thessalonians', '1ths': '1 Thessalonians',
  '2thess': '2 Thessalonians', '2th': '2 Thessalonians', '2ths': '2 Thessalonians',
  '1tim': '1 Timothy', '1ti': '1 Timothy',
  '2tim': '2 Timothy', '2ti': '2 Timothy',
  'tit': 'Titus', 'ti': 'Titus',
  'phm': 'Philemon', 'phlm': 'Philemon',
  'heb': 'Hebrews',
  'jas': 'James', 'jam': 'James', 'jm': 'James',
  '1pet': '1 Peter', '1pe': '1 Peter',
  '2pet': '2 Peter', '2pe': '2 Peter',
  '1jn': '1 John', '1jo': '1 John',
  '2jn': '2 John', '2jo': '2 John',
  '3jn': '3 John', '3jo': '3 John',
  'jude': 'Jude', 'jud': 'Jude',
  'rev': 'Revelation', 'revel': 'Revelation', 'rv': 'Revelation',
};

function resolveBookByAlias(input: string, allBooks: BookCurriculum[]): BookCurriculum | null {
  const noSpaces = input.trim().toLowerCase().replace(/\s+/g, '');
  if (BOOK_ALIASES[noSpaces]) {
    const target = BOOK_ALIASES[noSpaces];
    return allBooks.find(b => b.name === target) ?? null;
  }
  const withSpaces = input.trim().toLowerCase();
  for (const [alias, fullName] of Object.entries(BOOK_ALIASES)) {
    if (alias === withSpaces.replace(/\s+/g, '')) {
      return allBooks.find(b => b.name === fullName) ?? null;
    }
  }
  const exact = allBooks.find(b => b.name.toLowerCase() === input.trim().toLowerCase());
  if (exact) return exact;
  const prefix = allBooks.find(b => b.name.toLowerCase().startsWith(input.trim().toLowerCase()));
  return prefix ?? null;
}

function parseReference(query: string, allBooks: BookCurriculum[]): { book: BookCurriculum; chapter: number; verse?: number } | null {
  const m = query.trim().match(/^((?:[123]\s+)?[a-zA-Z]+(?:\s+[a-zA-Z]+){0,2})\s+(\d+)(?::(\d+))?$/i);
  if (!m) return null;
  const chapter = parseInt(m[2]);
  const verse = m[3] ? parseInt(m[3]) : undefined;
  if (isNaN(chapter) || chapter < 1) return null;
  const book = resolveBookByAlias(m[1], allBooks);
  if (!book) return null;
  if (chapter > book.totalChapters) return null;
  return { book, chapter, verse };
}

interface VerseSearchResult {
  id: string;
  reference: string;
  text: string;
  bookId?: string;
}

interface ChapterData {
  audioUrl: string | null;
  audioComingSoon?: boolean;
  textContent: string;
  verses: { v: string; t: string }[];
  bookId: string;
  bookName: string;
  chapter: number;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function AnimatedProgress({ value, className }: { value: number; className?: string }) {
  const [displayed, setDisplayed] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => setDisplayed(value), 60);
    return () => clearTimeout(id);
  }, [value]);
  return <Progress value={displayed} className={className} />;
}

const RANGE_SIZE = 25;

function SingleChapterPlayer({ 
  bookName, 
  chapter,
  totalChapters,
  onSelectChapter,
  onBack,
  completedChapters,
  onSelectBook,
  targetVerseNumber,
}: { 
  bookName: string; 
  chapter: number;
  totalChapters: number;
  onSelectChapter: (chapter: number) => void;
  onBack: () => void;
  completedChapters: Set<number>;
  onSelectBook?: (bookName: string, chapter: number) => void;
  targetVerseNumber?: number;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language?.split('-')[0] || 'en';
  const { isAuthenticated } = useAuth();
  const globalAudio = useGlobalAudio();
  const { role: sessionRole, code: sessionCode, participantCount, hostDisplayName, leaveSession } = useListeningSession();
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [currentTextContent, setCurrentTextContent] = useState<string>('');
  const continuousPlay = true;
  const [readAlongEnabled, setReadAlongEnabled] = useState(() => {
    if (targetVerseNumber !== undefined) return true;
    try { return localStorage.getItem('readAlong') === 'true'; } catch { return false; }
  });
  const [showChapterNav, setShowChapterNav] = useState(false);
  const [modalView, setModalView] = useState<'chapters' | 'books'>('chapters');
  const [selectedVerse, setSelectedVerse] = useState('');
  const [showSaveSheet, setShowSaveSheet] = useState(false);
  const [pendingShareFriendId, setPendingShareFriendId] = useState<string | null>(() => {
    try {
      const stored = sessionStorage.getItem('pendingShareFriend');
      if (stored) {
        const parsed = JSON.parse(stored);
        return parsed.friendId || null;
      }
    } catch {}
    return null;
  });
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasPlayingRef = useRef(false);
  const [expandedRange, setExpandedRange] = useState<number | null>(null);
  const [dragProgress, setDragProgress] = useState<number | null>(null);
  const pendingAutoPlay = useRef(false);
  const pendingResumeTime = useRef<number | undefined>(undefined);
  // Set to true when the user explicitly taps a chapter or book selector.
  // The savedPlaybackState effect checks this flag and skips restoring a saved
  // position when the selection is manual — manual plays always start at 0:00.
  const manualSelectRef = useRef(false);
  const chapterKey = `${bookName}-${chapter}`;
  const lastPlayedChapter = useRef<string>('');
  const chipScrollRef = useRef<HTMLDivElement>(null);
  const activeReadAlongRef = useRef<HTMLParagraphElement | null>(null);
  const prevReadAlongIdx = useRef(-1);
  const playerControlsRef = useRef<HTMLDivElement | null>(null);
  const prevReadAlongEnabled = useRef(false);
  const firstVerseRef = useRef<HTMLParagraphElement | null>(null);
  const [autoFollow, setAutoFollow] = useState(true);
  const [playerOutOfView, setPlayerOutOfView] = useState(false);
  const [targetHighlightIdx, setTargetHighlightIdx] = useState<number | null>(null);
  const targetVerseScrolledRef = useRef(false);
  const readAlongContainerRef = useRef<HTMLDivElement | null>(null);
  const isProgrammaticScrollRef = useRef(false);
  const programmaticScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const allBooksFlat = useMemo(() =>
    [...BIBLE_CURRICULUM["Old Testament"], ...BIBLE_CURRICULUM["New Testament"]],
    []
  );
  const currentBookIndex = allBooksFlat.findIndex(b => b.name === bookName);
  // Always compute the next book so nextBookChapter1Data is pre-fetched well before
  // we reach the last chapter — eliminates the book-boundary stall.
  const nextBookEntry = useMemo(() => {
    if (currentBookIndex < 0) return null;
    // When the last book (Revelation) finishes, wrap around to Genesis so
    // Audio Bible continues canonically through the full Bible cycle.
    if (currentBookIndex >= allBooksFlat.length - 1) return allBooksFlat[0];
    return allBooksFlat[currentBookIndex + 1];
  }, [currentBookIndex, allBooksFlat]);

  const { data: savedPlaybackState } = useQuery<{ bookName: string; chapter: number; timeSeconds: number } | null>({
    queryKey: ['/api/progress/playback-state'],
    enabled: isAuthenticated,
  });

  const { data: chapterViewAchievements } = useQuery<{ currentTitle?: string }>({
    queryKey: ['/api/achievements'],
    enabled: isAuthenticated,
    staleTime: 60000,
  });

  // Wrapper called by every user-initiated chapter selection inside this
  // component. Sets the manual flag so the savedPlaybackState effect below
  // knows to skip restoring a saved position (manual plays start at 0:00).
  const selectChapterManually = (ch: number) => {
    manualSelectRef.current = true;
    onSelectChapter(ch);
  };
  const selectBookManually = (book: string, ch: number) => {
    manualSelectRef.current = true;
    onSelectBook?.(book, ch);
  };

  useEffect(() => {
    // User explicitly tapped a chapter: ignore saved position, start fresh.
    if (manualSelectRef.current) {
      manualSelectRef.current = false;
      pendingResumeTime.current = undefined;
      return;
    }
    if (savedPlaybackState?.bookName === bookName && savedPlaybackState?.chapter === chapter) {
      pendingResumeTime.current = savedPlaybackState.timeSeconds;
    } else {
      pendingResumeTime.current = undefined;
    }
  }, [savedPlaybackState, bookName, chapter]);

  const { data: chapterData, isLoading: isFetching, error } = useQuery<ChapterData>({
    queryKey: ['/api/bible/chapter', bookName, chapter, language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/chapter/${encodeURIComponent(bookName)}/${chapter}?language=${language}`);
      if (!res.ok) throw new Error('Failed to fetch chapter');
      return res.json();
    },
    staleTime: 1000 * 60 * 60,
    retry: false,
  });

  const isThisChapterPlaying = globalAudio.currentTrack?.type === 'scripture' && 
    globalAudio.currentTrack?.bookName === bookName && 
    globalAudio.currentTrack?.chapter === chapter;
  
  const isPlaying = isThisChapterPlaying && globalAudio.isPlaying;
  const currentTime = isThisChapterPlaying ? globalAudio.currentTime : 0;
  const duration = isThisChapterPlaying ? globalAudio.duration : 0;
  const isLoading = isThisChapterPlaying && globalAudio.isLoading;

  useEffect(() => {
    if (targetVerseNumber !== undefined) {
      setReadAlongEnabled(true);
      targetVerseScrolledRef.current = false;
      setTargetHighlightIdx(null);
    }
  }, [targetVerseNumber]);

  useEffect(() => {
    if (chapterData?.textContent) {
      setCurrentTextContent(chapterData.textContent);
    }
  }, [chapterData?.textContent]);

  useEffect(() => {
    pendingAutoPlay.current = false;
    lastPlayedChapter.current = '';
  }, [bookName]);

  useEffect(() => {
    try { localStorage.setItem('readAlong', readAlongEnabled ? 'true' : 'false'); } catch {}
  }, [readAlongEnabled]);

  const readAlongText = (chapterData?.textContent || currentTextContent) ?? '';
  const readAlongParagraphs = useMemo(
    () => readAlongText.split('\n').filter(p => p.trim()),
    [readAlongText]
  );

  // Build timing data whenever book, chapter, verse list, or audio duration changes.
  // Duration is only available after the audio element reports it, so timing
  // recomputes once the track loads. On chapter transition all four deps change,
  // which resets timing without any explicit clear.
  const readAlongTiming = useMemo((): VerseTimingData | null => {
    if (duration <= 0 || readAlongParagraphs.length === 0) return null;
    const timing = estimateTimingData(bookName, chapter, readAlongParagraphs, duration, isLastChapter(bookName, chapter));
    console.log(
      `[ReadAlong] audio source loaded: ${bookName} ${chapter}, ` +
      `dur=${duration.toFixed(1)}s, verse1 starts at ${timing.preVerseEndSec.toFixed(1)}s`,
    );
    return timing;
  }, [bookName, chapter, readAlongParagraphs, duration]);

  // Map audio currentTime directly to a verse index — always re-derived from
  // the authoritative currentTime, so seek / pause / resume / speed changes all
  // re-anchor instantly with no additional logic needed.
  const activeReadAlongIdx = useMemo(() => {
    if (!isThisChapterPlaying || !readAlongTiming) return -1;
    const idx = getVerseAtTime(readAlongTiming, currentTime);
    return idx; // -1 = still in pre-verse intro, suppress highlighting
  }, [isThisChapterPlaying, currentTime, readAlongTiming]);

  const programmaticScrollTo = (el: HTMLElement | null, options?: ScrollIntoViewOptions) => {
    if (!el) return;
    isProgrammaticScrollRef.current = true;
    if (programmaticScrollTimerRef.current) clearTimeout(programmaticScrollTimerRef.current);
    el.scrollIntoView(options ?? { behavior: 'smooth', block: 'center' });
    programmaticScrollTimerRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 700);
  };

  useEffect(() => {
    if (!readAlongTiming || !isThisChapterPlaying) return;

    const { driftDetected } = auditDrift(
      readAlongTiming,
      currentTime,
      prevReadAlongIdx.current,
    );
    if (driftDetected) {
      console.log(`[ReadAlong] current highlighted verse: ${activeReadAlongIdx} at t=${currentTime.toFixed(2)}s`);
    }

    if (activeReadAlongIdx !== prevReadAlongIdx.current) {
      if (activeReadAlongIdx === -1) {
        activeReadAlongRef.current = null;
      } else if (activeReadAlongRef.current && autoFollow) {
        programmaticScrollTo(activeReadAlongRef.current, { behavior: 'smooth', block: 'center' });
      }
      prevReadAlongIdx.current = activeReadAlongIdx;
    }
  }, [activeReadAlongIdx, currentTime, readAlongTiming, isThisChapterPlaying, autoFollow]);

  useEffect(() => {
    const wasEnabled = prevReadAlongEnabled.current;
    prevReadAlongEnabled.current = readAlongEnabled;
    if (!readAlongEnabled || wasEnabled) return;
    setAutoFollow(true);
    const raf = requestAnimationFrame(() => {
      const target = activeReadAlongRef.current ?? firstVerseRef.current;
      if (target) programmaticScrollTo(target, { behavior: 'smooth', block: 'center' });
    });
    return () => cancelAnimationFrame(raf);
  }, [readAlongEnabled]);

  useEffect(() => {
    setAutoFollow(true);
  }, [bookName, chapter]);

  // Scroll to and highlight target verse after chapter data loads
  useEffect(() => {
    if (targetVerseNumber === undefined || targetVerseScrolledRef.current) return;
    if (readAlongParagraphs.length === 0) return;

    // Match common leading verse formats: "2 text", "[2] text", "2. text", "2) text"
    const versePattern = new RegExp(`^\\[?${targetVerseNumber}\\]?[.)]?[\\s\\u00a0]`);
    const idx = readAlongParagraphs.findIndex(p => versePattern.test(p.trim()));
    if (idx === -1) return;

    targetVerseScrolledRef.current = true;
    setTargetHighlightIdx(idx);

    // Scroll to it after a short delay to allow render; scope lookup to container
    const timer = setTimeout(() => {
      const container = readAlongContainerRef.current;
      const el = container
        ? (container.querySelector(`[data-verse-idx="${idx}"]`) as HTMLElement | null)
        : (document.querySelector(`[data-verse-idx="${idx}"]`) as HTMLElement | null);
      if (el) programmaticScrollTo(el, { behavior: 'smooth', block: 'center' });
    }, 350);

    // Fade out highlight after 3.5s
    const fadeTimer = setTimeout(() => {
      setTargetHighlightIdx(null);
    }, 3500);

    return () => { clearTimeout(timer); clearTimeout(fadeTimer); };
  }, [targetVerseNumber, readAlongParagraphs]);

  useEffect(() => {
    if (!readAlongEnabled) return;
    const onScroll = () => {
      if (!isProgrammaticScrollRef.current) {
        setAutoFollow(false);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [readAlongEnabled]);

  useEffect(() => {
    const el = playerControlsRef.current;
    if (!el || !readAlongEnabled) {
      setPlayerOutOfView(false);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        setPlayerOutOfView(!entry.isIntersecting);
      },
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [readAlongEnabled]);

  useEffect(() => {
    if (showChapterNav) {
      setModalView('chapters');
      setExpandedRange(Math.floor((chapter - 1) / RANGE_SIZE));
    }
  }, [showChapterNav, chapter]);

  const isLongBook = totalChapters > 20;
  const translatedBook = t(`bibleBooks.${bookName}`, bookName);
  const ranges = useMemo(() => {
    const rs: { start: number; end: number }[] = [];
    for (let i = 0; i < totalChapters; i += RANGE_SIZE) {
      rs.push({ start: i + 1, end: Math.min(i + RANGE_SIZE, totalChapters) });
    }
    return rs;
  }, [totalChapters]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!chipScrollRef.current) return;
      const container = chipScrollRef.current;
      const active = container.querySelector<HTMLElement>('[data-chapter-active="true"]');
      if (active) {
        const offset = active.offsetLeft - container.clientWidth / 2 + active.clientWidth / 2;
        container.scrollTo({ left: Math.max(0, offset), behavior: 'smooth' });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [chapter]);

  useEffect(() => {
    if (isThisChapterPlaying && globalAudio.hasEnded && continuousPlay && chapter < totalChapters) {
      globalAudio.clearEnded();
      pendingAutoPlay.current = true;
      lastPlayedChapter.current = '';
      onSelectChapter(chapter + 1);
    } else if (isThisChapterPlaying && globalAudio.hasEnded && chapter >= totalChapters && nextBookEntry && onSelectBook) {
      globalAudio.clearEnded();
      try { sessionStorage.setItem('__pending_autoplay_book', nextBookEntry.name); } catch {}
      onSelectBook(nextBookEntry.name, 1);
    } else if (isThisChapterPlaying && globalAudio.hasEnded) {
      globalAudio.clearEnded();
    }
  }, [isThisChapterPlaying, globalAudio.hasEnded, continuousPlay, chapter, totalChapters, onSelectChapter, onSelectBook, nextBookEntry]);

  useEffect(() => {
    if (!chapterData?.audioUrl || isFetching || isThisChapterPlaying) return;

    if (pendingAutoPlay.current) {
      // If the original context was Today's Reading ('/'), keep that route so the mini
      // player returns there. For Audio Bible context, update to the CURRENT chapter so
      // the mini player restores the user to the exact chapter that is now playing.
      const prevRoute = globalAudio.currentTrack?.sourceRoute;
      const preservedSource = (!prevRoute || prevRoute === '/')
        ? (prevRoute || '/')
        : `/library?book=${encodeURIComponent(bookName)}&chapter=${chapter}`;
      pendingAutoPlay.current = false;
      lastPlayedChapter.current = chapterKey;
      console.log(`[MiniPlayer] Playback started (auto-advance) context=${preservedSource} book=${bookName} chapter=${chapter}`);
      globalAudio.play({
        type: 'scripture',
        audioUrl: chapterData.audioUrl,
        title: `${t(`bibleBooks.${bookName}`, bookName)} ${chapter}`,
        subtitle: t('bible.audioNarration', 'Audio Bible'),
        bookName: bookName,
        chapter: chapter,
        sourceRoute: preservedSource,
      });
      return;
    }

    try {
      const pendingBook = sessionStorage.getItem('__pending_autoplay_book');
      if (pendingBook === bookName && chapter === 1) {
        const prevRoute = globalAudio.currentTrack?.sourceRoute;
        const preservedSource = (!prevRoute || prevRoute === '/')
          ? (prevRoute || '/')
          : `/library?book=${encodeURIComponent(bookName)}&chapter=${chapter}`;
        sessionStorage.removeItem('__pending_autoplay_book');
        lastPlayedChapter.current = chapterKey;
        console.log(`[MiniPlayer] Playback started (new book auto-advance) context=${preservedSource} book=${bookName} chapter=${chapter}`);
        globalAudio.play({
          type: 'scripture',
          audioUrl: chapterData.audioUrl,
          title: `${t(`bibleBooks.${bookName}`, bookName)} ${chapter}`,
          subtitle: t('bible.audioNarration', 'Audio Bible'),
          bookName: bookName,
          chapter: chapter,
          sourceRoute: preservedSource,
        });
      }
    } catch {}
  }, [chapterData?.audioUrl, isFetching, chapterKey, isThisChapterPlaying, globalAudio, bookName, chapter, t]);

  const { data: nextChapterData } = useQuery<ChapterData>({
    queryKey: ['/api/bible/chapter', bookName, chapter + 1, language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/chapter/${encodeURIComponent(bookName)}/${chapter + 1}?language=${language}`);
      if (!res.ok) throw new Error('Failed to fetch next chapter');
      return res.json();
    },
    enabled: chapter < totalChapters && continuousPlay,
    staleTime: 1000 * 60 * 60,
  });

  const { data: nextBookChapter1Data } = useQuery<ChapterData>({
    queryKey: ['/api/bible/chapter', nextBookEntry?.name ?? '_none_', 1, language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/chapter/${encodeURIComponent(nextBookEntry!.name)}/1?language=${language}`);
      if (!res.ok) throw new Error('Failed to fetch next book');
      return res.json();
    },
    enabled: !!nextBookEntry && continuousPlay,
    staleTime: 1000 * 60 * 60,
  });

  useEffect(() => {
    // If the original context was Today's Reading ('/'), keep that so the mini player
    // returns there. For Audio Bible, update to the next chapter's URL so tapping
    // the mini player restores to the chapter that will be playing.
    const prevRoute = globalAudio.currentTrack?.sourceRoute;
    const isTodayReading = !prevRoute || prevRoute === '/';
    if (isPlaying && continuousPlay && chapter < totalChapters && nextChapterData?.audioUrl) {
      const nextRoute = isTodayReading
        ? '/'
        : `/library?book=${encodeURIComponent(bookName)}&chapter=${chapter + 1}`;
      globalAudio.setAutoAdvanceTrack({
        type: 'scripture',
        audioUrl: nextChapterData.audioUrl,
        title: `${t(`bibleBooks.${bookName}`, bookName)} ${chapter + 1}`,
        subtitle: t('bible.audioNarration', 'Audio Bible'),
        bookName,
        chapter: chapter + 1,
        sourceRoute: nextRoute,
      });
    } else if (isPlaying && continuousPlay && chapter === totalChapters && nextBookEntry && nextBookChapter1Data?.audioUrl) {
      const nextRoute = isTodayReading
        ? '/'
        : `/library?book=${encodeURIComponent(nextBookEntry.name)}&chapter=1`;
      globalAudio.setAutoAdvanceTrack({
        type: 'scripture',
        audioUrl: nextBookChapter1Data.audioUrl,
        title: `${t(`bibleBooks.${nextBookEntry.name}`, nextBookEntry.name)} 1`,
        subtitle: t('bible.audioNarration', 'Audio Bible'),
        bookName: nextBookEntry.name,
        chapter: 1,
        sourceRoute: nextRoute,
      });
    } else if (!continuousPlay || (!globalAudio.isPlaying && isThisChapterPlaying)) {
      // Only clear the auto-advance when the user explicitly pauses the CURRENT chapter
      // (isThisChapterPlaying=true, isPlaying=false). During chapter transitions the track
      // moves to the next chapter first (isThisChapterPlaying becomes false) so we skip
      // the clear — the autoAdvanceTrack has already been consumed by handleEnded.
      globalAudio.setAutoAdvanceTrack(null);
    }
  }, [isPlaying, continuousPlay, chapter, totalChapters, nextChapterData?.audioUrl, nextBookEntry, nextBookChapter1Data?.audioUrl, bookName, globalAudio, t, isThisChapterPlaying]);

  // Pre-fetch the next 2 chapters' audio data as soon as the current chapter starts
  // playing. This gives a large enough buffer that the auto-advance URL is always
  // in the TanStack Query cache when the current chapter ends.
  useEffect(() => {
    if (!continuousPlay || !isPlaying) return;
    for (let lookahead = 1; lookahead <= 2; lookahead++) {
      const nextCh = chapter + lookahead;
      if (nextCh <= totalChapters) {
        queryClient.prefetchQuery({
          queryKey: ['/api/bible/chapter', bookName, nextCh, language],
          queryFn: async () => {
            const res = await fetch(`/api/bible/chapter/${encodeURIComponent(bookName)}/${nextCh}?language=${language}`);
            if (!res.ok) throw new Error('Failed to fetch chapter');
            return res.json();
          },
          staleTime: 1000 * 60 * 60,
        });
      }
    }
  }, [continuousPlay, isPlaying, bookName, chapter, totalChapters, language]);

  const togglePlay = async () => {
    if (!chapterData?.audioUrl) return;
    
    if (isPlaying) {
      globalAudio.pause();
    } else if (isThisChapterPlaying) {
      globalAudio.resume();
    } else {
      // User manually started a chapter in Library — context is audio_bible.
      // Use the specific book+chapter URL so the mini player can restore here.
      const librarySource = `/library?book=${encodeURIComponent(bookName)}&chapter=${chapter}`;
      console.log(`[MiniPlayer] Playback context set: audio_bible | book=${bookName} chapter=${chapter}`);
      globalAudio.setPlaybackContext('audio_bible');
      lastPlayedChapter.current = chapterKey;
      globalAudio.play({
        type: 'scripture',
        audioUrl: chapterData.audioUrl,
        title: `${t(`bibleBooks.${bookName}`, bookName)} ${chapter}`,
        subtitle: t('bible.audioNarration', 'Audio Bible'),
        bookName: bookName,
        chapter: chapter,
        sourceRoute: librarySource,
      });
      if (pendingResumeTime.current && pendingResumeTime.current > 0) {
        const seekTo = pendingResumeTime.current;
        pendingResumeTime.current = undefined;
        setTimeout(() => globalAudio.seek(seekTo), 500);
      }
    }
  };

  // Seek bar: show optimistic position while dragging, commit to audio on release.
  const handleSeekDrag = (value: number[]) => {
    setDragProgress(value[0]);
  };

  const handleSeekCommit = (value: number[]) => {
    setDragProgress(null);
    if (isThisChapterPlaying && duration > 0) {
      globalAudio.seek((value[0] / 100) * duration);
    }
  };

  // Sync UI when GlobalAudio auto-advances to the next chapter without going
  // through hasEnded (because setAutoAdvanceTrack plays directly in the context).
  useEffect(() => {
    const track = globalAudio.currentTrack;
    if (!track) return;
    if (track.bookName === bookName && track.chapter === chapter + 1 && globalAudio.isPlaying) {
      pendingAutoPlay.current = false;
      onSelectChapter(chapter + 1);
      return;
    }
    if (nextBookEntry && track.bookName === nextBookEntry.name && track.chapter === 1 && globalAudio.isPlaying && onSelectBook) {
      try { sessionStorage.removeItem('__pending_autoplay_book'); } catch {}
      onSelectBook(nextBookEntry.name, 1);
    }
  }, [globalAudio.currentTrack?.chapter, globalAudio.currentTrack?.bookName, globalAudio.isPlaying, bookName, chapter, nextBookEntry, onSelectBook, onSelectChapter]);

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bookImage = getBookImage(bookName);

  return (
    <div className={`w-full ${readAlongEnabled ? 'space-y-2' : 'space-y-4'}`}>
      {/* Back button — always visible but compact in reading mode */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        data-testid="button-back-to-book"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('bible.backToChapters', 'Back to Chapters')}
      </button>

      {/* Playing elsewhere indicator — hidden in reading mode to save space */}
      {!readAlongEnabled && (
        <div className="flex items-center justify-center min-h-[28px]">
          {globalAudio.isPlaying && !isThisChapterPlaying && globalAudio.currentTrack && (
            <div className="inline-flex items-center gap-2 text-[11px] text-muted-foreground/60 bg-muted/30 border border-border/40 rounded-full px-3 py-1">
              <Volume2 className="w-3 h-3 text-primary/50" />
              <span>
                Now playing: {globalAudio.currentTrack.bookName}
                {globalAudio.currentTrack.chapter ? ` ${globalAudio.currentTrack.chapter}` : ''}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Hero Image Card */}
      <div
        ref={playerControlsRef}
        className="relative rounded-2xl overflow-hidden shadow-xl"
        style={(() => {
          const heroTs = getTitleStyle(chapterViewAchievements?.currentTitle || 'Seeker');
          if (!heroTs.boxShadow) return undefined;
          return { boxShadow: `0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1), ${heroTs.boxShadow}` };
        })()}
      >
        <div className="relative w-full h-52">
          <img
            src={bookImage}
            alt={translatedBook}
            className="w-full h-full object-cover"
            style={{ objectPosition: getBookImagePosition(bookName) }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
        </div>

        {isFetching ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
            <p className="text-white/80 text-sm">{t('bible.loadingAudio', 'Loading audio...')}</p>
          </div>
        ) : error || !chapterData?.audioUrl ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6">
            <BookOpen className="w-10 h-10 text-white/50 mb-1" />
            <h2 className="text-xl font-display font-bold text-white text-center">{translatedBook}</h2>
            <p className="text-primary font-medium">{t('bible.chapter', 'Chapter')} {chapter}</p>
            <p className="text-white/60 text-sm mt-1">
              {chapterData?.audioComingSoon
                ? t('bible.audioComingSoon', 'Audio Coming Soon')
                : t('bible.audioNotAvailable', 'Audio not available')}
            </p>
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            {isLongBook && (
              <button
                onClick={() => setShowChapterNav(true)}
                className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full bg-black/25 text-white/70 hover:text-white transition-colors"
                data-testid="button-open-chapter-nav"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            )}

            {sessionRole === 'participant' && (
              <p className="text-[11px] text-primary/80 font-medium mb-1">
                Following {hostDisplayName || 'Host'}
              </p>
            )}
            <div className="flex items-center gap-5">
              <button
                onClick={() => globalAudio.seekRelative(-15)}
                disabled={isLoading || sessionRole === 'participant'}
                className="w-10 h-10 flex items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-40"
                data-testid="button-rewind-15"
              >
                <Undo2 className="w-5 h-5" />
              </button>

              <button
                onClick={sessionRole === 'participant' ? undefined : togglePlay}
                disabled={isLoading || sessionRole === 'participant'}
                className={`w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-primary flex items-center justify-center transition-all duration-300 disabled:opacity-60 ${
                  sessionRole === 'participant'
                    ? 'cursor-not-allowed'
                    : isPlaying
                    ? 'shadow-2xl shadow-primary/60 ring-4 ring-primary/30 scale-105 hover:scale-110'
                    : 'shadow-2xl shadow-primary/40 hover:scale-105 active:scale-95'
                }`}
                data-testid="button-play-audio"
                aria-disabled={sessionRole === 'participant'}
              >
                {isLoading ? (
                  <Loader2 className="w-7 h-7 text-primary-foreground animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-7 h-7 text-primary-foreground" />
                ) : (
                  <Play className="w-7 h-7 text-primary-foreground ml-0.5" />
                )}
              </button>

              <button
                onClick={() => globalAudio.seekRelative(15)}
                disabled={isLoading || sessionRole === 'participant'}
                className="w-10 h-10 flex items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-40"
                data-testid="button-forward-15"
              >
                <Redo2 className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Book + chapter label — compact in reading mode */}
      {chapterData?.audioUrl && !error && (
        <div className={`flex items-center justify-between px-1 ${readAlongEnabled ? 'pt-1 pb-0' : 'pt-3 pb-0'}`}>
          <div>
            <h2
              className="text-foreground"
              style={{ fontSize: readAlongEnabled ? '15px' : '19px', fontWeight: 600, lineHeight: 1.2, margin: 0 }}
              data-testid="text-library-book-title"
            >
              {translatedBook}
            </h2>
            <p
              className="text-primary"
              style={{ fontSize: '13px', fontWeight: 500, marginTop: '2px' }}
              data-testid="text-library-chapter"
            >
              {t('bible.chapter', 'Chapter')} {chapter}
              {duration > 0 && (
                <span className="text-muted-foreground font-normal ml-2">
                  &bull; {Math.round(progress)}%
                </span>
              )}
            </p>
          </div>
          {/* Read Along toggle inline with chapter title in reading mode */}
          {readAlongEnabled && !isFetching && (
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-medium text-primary/60 tracking-wide uppercase">
                {t('home.readAlong', 'Read Along')}
              </span>
              <Switch
                id="read-along-toggle-inline"
                checked={readAlongEnabled}
                onCheckedChange={setReadAlongEnabled}
                data-testid="switch-read-along"
              />
            </div>
          )}
        </div>
      )}

      {/* Seek Bar — always occupies space to prevent layout shift */}
      <div className="space-y-1.5 px-1 -mt-1">
        {chapterData?.audioUrl && !error ? (
          <>
            <Slider
              value={[dragProgress !== null ? dragProgress : progress]}
              onValueChange={sessionRole === 'participant' ? undefined : handleSeekDrag}
              onValueCommit={sessionRole === 'participant' ? undefined : handleSeekCommit}
              max={100}
              step={0.1}
              className={`transition-opacity duration-300 ${sessionRole === 'participant' ? 'opacity-40 pointer-events-none' : isPlaying ? 'cursor-pointer opacity-100' : 'cursor-pointer opacity-70'}`}
              data-testid="slider-audio-progress"
            />
            <div className="flex justify-between text-xs text-muted-foreground/60 tabular-nums">
              <span>{formatTime(dragProgress !== null ? (dragProgress / 100) * duration : currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </>
        ) : (
          <div className="h-[36px]" />
        )}
      </div>

      {/* Prev / Next chapter navigation — smaller buttons in reading mode */}
      <div className="flex items-center justify-between gap-3 px-1">
        <button
          onClick={() => chapter > 1 && selectChapterManually(chapter - 1)}
          disabled={chapter <= 1}
          className={`flex items-center gap-1.5 rounded-xl font-medium bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${readAlongEnabled ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'}`}
          data-testid="button-prev-chapter"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {t('bible.previousChapter', 'Prev')}
        </button>
        <span className="text-xs text-muted-foreground/50 tabular-nums">
          {chapter} / {totalChapters}
        </span>
        <button
          onClick={() => chapter < totalChapters && selectChapterManually(chapter + 1)}
          disabled={chapter >= totalChapters}
          className={`flex items-center gap-1.5 rounded-xl font-medium bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${readAlongEnabled ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'}`}
          data-testid="button-next-chapter"
        >
          {t('bible.nextChapter', 'Next')}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Session banner in Library player */}
      {ENABLE_ROOMS && (sessionRole === 'participant' || sessionRole === 'host') && sessionCode && (
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl mx-1"
          style={{ background: 'hsl(var(--primary) / 0.08)', border: '1px solid hsl(var(--primary) / 0.15)' }}
        >
          <Radio className="w-3.5 h-3.5 text-primary flex-shrink-0 animate-pulse" />
          <span className="text-xs text-primary/80 flex-1 truncate">
            {sessionRole === 'participant' ? `Listening with ${hostDisplayName || 'someone'}` : `Hosting room ${sessionCode}`}
          </span>
          <span className="text-xs text-muted-foreground">{participantCount} listening</span>
          {sessionRole === 'participant' && (
            <button onClick={leaveSession} className="text-xs text-red-400/70 hover:text-red-400 underline underline-offset-2 transition-colors" data-testid="button-leave-session-library">
              Leave
            </button>
          )}
        </div>
      )}

      {/* Open My Room button */}
      {ENABLE_ROOMS && chapterData?.audioUrl && sessionRole !== 'participant' && (
        <button
          onClick={() => setShowRoomModal(true)}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-medium transition-all active:scale-[0.98]"
          style={{
            background: sessionRole === 'host' ? 'rgba(74,222,128,0.06)' : 'rgba(212,175,55,0.05)',
            border: `1px solid ${sessionRole === 'host' ? 'rgba(74,222,128,0.20)' : 'rgba(212,175,55,0.18)'}`,
            color: sessionRole === 'host' ? 'rgba(74,222,128,0.85)' : 'rgba(212,175,55,0.75)',
          }}
          data-testid="button-open-my-room-library"
        >
          <Radio className={`w-3.5 h-3.5 ${sessionRole === 'host' ? 'animate-pulse' : ''}`} />
          {sessionRole === 'host' ? 'My Room' : 'Open My Room'}
        </button>
      )}

      {ENABLE_ROOMS && <OpenMyRoomModal isOpen={showRoomModal} onClose={() => setShowRoomModal(false)} />}

      {/* Chapter Chips - short books only (≤20 chapters), hidden in reading mode */}
      {!isLongBook && !readAlongEnabled && (
        <div
          className="overflow-x-auto w-full -mx-4 px-4 scrollbar-none"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          <div
            ref={chipScrollRef}
            className="flex gap-2 pb-1 shrink-0"
            data-testid="row-chapter-scroll"
          >
            {Array.from({ length: totalChapters }, (_, i) => i + 1).map((ch) => {
              const isComplete = completedChapters.has(ch);
              const isCurrent = ch === chapter;
              return (
                <button
                  key={ch}
                  data-chapter-active={isCurrent ? 'true' : 'false'}
                  onClick={() => selectChapterManually(ch)}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                    isCurrent
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : isComplete
                      ? 'bg-primary/15 text-primary/50'
                      : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                  data-testid={`button-chapter-chip-${ch}`}
                >
                  {ch}
                  {isComplete && !isCurrent && <CheckCircle2 className="inline w-2.5 h-2.5 ml-0.5 -mt-0.5" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Chapter Navigator Modal — long books */}
      <Dialog open={showChapterNav} onOpenChange={setShowChapterNav}>
        <DialogContent className="max-w-sm max-h-[85vh] flex flex-col gap-0 p-0 border-primary/20 overflow-hidden bg-background/95 backdrop-blur-xl">
          {modalView === 'books' ? (
            /* ── Book selector view ── */
            <>
              <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border/40">
                <button
                  onClick={() => setModalView('chapters')}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  data-testid="button-nav-back-to-chapters"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <span className="font-semibold text-foreground text-sm">{t('bible.selectBook', 'Select Book')}</span>
              </div>
              <div className="overflow-y-auto flex-1 py-2">
                {(['Old Testament', 'New Testament'] as const).map(testament => (
                  <div key={testament}>
                    <p className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest px-4 pt-3 pb-1.5">
                      {t(`bible.${testament === 'Old Testament' ? 'oldTestament' : 'newTestament'}`, testament)}
                    </p>
                    {BIBLE_CURRICULUM[testament].map(book => {
                      const isCurrent = book.name === bookName;
                      return (
                        <button
                          key={book.name}
                          onClick={() => {
                            setShowChapterNav(false);
                            selectBookManually(book.name, 1);
                          }}
                          className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                            isCurrent
                              ? 'text-primary font-semibold bg-primary/10'
                              : 'text-foreground/80 hover:bg-muted/50 hover:text-foreground'
                          }`}
                          data-testid={`button-nav-book-${book.name}`}
                        >
                          {t(`bibleBooks.${book.name}`, book.name)}
                          {isCurrent && <span className="ml-2 text-[10px] text-primary/60 font-normal">({t('bible.current', 'current')})</span>}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </>
          ) : (
            /* ── Chapter navigator view ── */
            <>
              {/* Book selector trigger */}
              <button
                onClick={() => setModalView('books')}
                className="flex items-center justify-between px-5 py-4 border-b border-border/40 hover:bg-muted/20 transition-colors group w-full text-left"
                data-testid="button-nav-open-books"
              >
                <div>
                  <p className="text-[10px] text-muted-foreground/50 uppercase tracking-widest mb-0.5">
                    {t('bible.book', 'Book')}
                  </p>
                  <p className="font-display font-bold text-foreground text-lg leading-tight">
                    {translatedBook}
                  </p>
                </div>
                <ChevronDown className="w-5 h-5 text-primary/50 group-hover:text-primary transition-colors rotate-[-90deg]" />
              </button>

              {/* Chapter ranges + expandable grids */}
              <div className="overflow-y-auto flex-1 px-4 py-3 space-y-2">
                {ranges.map((range, idx) => {
                  const isExpanded = expandedRange === idx;
                  const containsCurrent = chapter >= range.start && chapter <= range.end;
                  return (
                    <div key={idx}>
                      <button
                        onClick={() => setExpandedRange(isExpanded ? null : idx)}
                        className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 ${
                          containsCurrent
                            ? 'bg-primary/15 border border-primary/35 shadow-sm shadow-primary/10'
                            : 'bg-muted/40 border border-transparent hover:bg-muted/60'
                        }`}
                        data-testid={`button-nav-range-${range.start}`}
                      >
                        <span className={`text-sm font-semibold ${containsCurrent ? 'text-primary' : 'text-foreground/80'}`}>
                          {range.start}–{range.end}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-200 ${
                            containsCurrent ? 'text-primary/60' : 'text-muted-foreground/40'
                          } ${isExpanded ? 'rotate-180' : ''}`}
                        />
                      </button>

                      {isExpanded && (
                        <div className="mt-2 mb-1 grid grid-cols-5 gap-1.5 px-0.5">
                          {Array.from({ length: range.end - range.start + 1 }, (_, i) => range.start + i).map(ch => {
                            const isComplete = completedChapters.has(ch);
                            const isCurrent = ch === chapter;
                            return (
                              <button
                                key={ch}
                                onClick={() => { selectChapterManually(ch); setShowChapterNav(false); }}
                                className={`py-3 rounded-xl text-sm font-medium transition-all duration-150 ${
                                  isCurrent
                                    ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/40 ring-2 ring-primary/30 scale-105'
                                    : isComplete
                                    ? 'bg-primary/15 text-primary/80 hover:bg-primary/25'
                                    : 'bg-muted/60 text-foreground/70 hover:bg-muted hover:text-foreground'
                                }`}
                                data-testid={`button-nav-chapter-${ch}`}
                              >
                                {ch}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Read Along Toggle — only shown as standalone when read-along is OFF.
          When ON, the toggle lives inline next to the chapter title above. */}
      {!isFetching && !readAlongEnabled && (
        <div className="flex flex-col items-center gap-2 pt-1">
          <span className="text-xs font-medium text-muted-foreground/50 tracking-wide uppercase">
            {t('home.readAlong', 'Read Along')}
          </span>
          <Switch
            id="read-along-toggle"
            checked={readAlongEnabled}
            onCheckedChange={setReadAlongEnabled}
            data-testid="switch-read-along"
          />
        </div>
      )}

      {/* Read Along Text — full-screen, no artificial height cap.
          The text flows naturally from below the compact controls to
          the bottom of the page with safe-area padding for the mini player. */}
      {readAlongParagraphs.length > 0 && readAlongEnabled && (
        <>
          {!autoFollow && (
            <div
              className="fixed z-20 flex flex-col gap-2"
              style={{
                bottom: playerOutOfView
                  ? 'calc(var(--mobile-nav-height, 56px) + env(safe-area-inset-bottom, 0px) + 82px + 68px)'
                  : 'calc(var(--mobile-nav-height, 56px) + env(safe-area-inset-bottom, 0px) + 82px)',
                right: '14px',
                transition: 'bottom 0.25s ease',
              }}
            >
              {isThisChapterPlaying && activeReadAlongIdx >= 0 && (
                <button
                  onClick={() => {
                    setAutoFollow(true);
                    programmaticScrollTo(activeReadAlongRef.current, { behavior: 'smooth', block: 'center' });
                  }}
                  className="w-9 h-9 flex items-center justify-center rounded-full backdrop-blur-md transition-all active:scale-95"
                  style={{
                    background: 'hsl(var(--primary) / 0.15)',
                    border: '1px solid hsl(var(--primary) / 0.28)',
                    boxShadow: '0 2px 12px hsl(220 50% 5% / 0.35)',
                  }}
                  aria-label="Return to live verse"
                  data-testid="button-return-to-live-verse"
                >
                  <LocateFixed className="w-4 h-4" style={{ color: 'hsl(var(--primary) / 0.80)' }} />
                </button>
              )}
              <button
                onClick={() => programmaticScrollTo(playerControlsRef.current, { behavior: 'smooth', block: 'start' })}
                className="w-9 h-9 flex items-center justify-center rounded-full backdrop-blur-md transition-all active:scale-95"
                style={{
                  background: 'hsl(var(--card) / 0.70)',
                  border: '1px solid hsl(var(--border) / 0.22)',
                  boxShadow: '0 2px 12px hsl(220 50% 5% / 0.30)',
                }}
                aria-label="Go to top"
                data-testid="button-scroll-to-top"
              >
                <ChevronsUp className="w-4 h-4" style={{ color: 'hsl(var(--muted-foreground) / 0.55)' }} />
              </button>
            </div>
          )}

          {/* Floating playback controls — visible when player card is scrolled out of view */}
          {playerOutOfView && chapterData?.audioUrl && (
            <div
              className="animate-fade-in-up fixed z-20 left-0 right-0 flex items-center gap-3 px-4"
              style={{
                bottom: 'calc(var(--mobile-nav-height, 56px) + env(safe-area-inset-bottom, 0px) + 72px)',
              }}
              data-testid="bar-floating-playback-controls"
            >
              <div
                className="flex-1 flex items-center gap-3 px-3 py-2.5 rounded-2xl backdrop-blur-xl"
                style={{
                  background: 'hsl(var(--card) / 0.92)',
                  border: '1px solid hsl(var(--border) / 0.40)',
                  boxShadow: '0 4px 24px hsl(220 50% 5% / 0.35)',
                }}
              >
                <button
                  onClick={() => globalAudio.seekRelative(-15)}
                  disabled={isLoading || sessionRole === 'participant'}
                  className="w-8 h-8 flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors disabled:opacity-40 flex-shrink-0"
                  aria-label="Rewind 15 seconds"
                  data-testid="button-floating-rewind-15"
                >
                  <Undo2 className="w-4 h-4" />
                </button>

                <button
                  onClick={togglePlay}
                  disabled={isLoading || sessionRole === 'participant'}
                  className="w-9 h-9 flex items-center justify-center rounded-full bg-primary flex-shrink-0 transition-all disabled:opacity-60 active:scale-95"
                  style={{ boxShadow: '0 2px 12px hsl(var(--primary) / 0.40)' }}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  data-testid="button-floating-play"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 text-primary-foreground animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-4 h-4 text-primary-foreground" />
                  ) : (
                    <Play className="w-4 h-4 text-primary-foreground ml-0.5" />
                  )}
                </button>

                <button
                  onClick={() => globalAudio.seekRelative(15)}
                  disabled={isLoading || sessionRole === 'participant'}
                  className="w-8 h-8 flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors disabled:opacity-40 flex-shrink-0"
                  aria-label="Forward 15 seconds"
                  data-testid="button-floating-forward-15"
                >
                  <Redo2 className="w-4 h-4" />
                </button>

                <div className="flex-1 flex flex-col gap-0.5 min-w-0">
                  <Slider
                    value={[dragProgress !== null ? dragProgress : progress]}
                    onValueChange={sessionRole === 'participant' ? undefined : handleSeekDrag}
                    onValueCommit={sessionRole === 'participant' ? undefined : handleSeekCommit}
                    max={100}
                    step={0.1}
                    className={`transition-opacity duration-300 ${sessionRole === 'participant' ? 'opacity-40 pointer-events-none' : 'cursor-pointer opacity-100'}`}
                    data-testid="slider-floating-audio-progress"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground/50 tabular-nums px-0.5">
                    <span>{formatTime(dragProgress !== null ? (dragProgress / 100) * duration : currentTime)}</span>
                    <span>{formatTime(duration)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div ref={readAlongContainerRef} className="px-2 pb-32">
            {isAuthenticated && (
              <p className="text-[10px] text-muted-foreground/35 mb-3 leading-relaxed">Hold a verse to save or share</p>
            )}
            <div>
              {readAlongParagraphs.map((paragraph, i) => {
                const isActive = i === activeReadAlongIdx;
                const isTargetHighlighted = i === targetHighlightIdx;
                return (
                  <p
                    key={i}
                    data-verse-idx={i}
                    ref={el => {
                      if (isActive) activeReadAlongRef.current = el;
                      if (i === 0) firstVerseRef.current = el;
                    }}
                    className="leading-9 mb-5 text-[15px] relative pl-5 pb-1"
                    style={{
                      color: isActive ? 'hsl(var(--primary))' : 'hsl(var(--foreground) / 0.88)',
                      WebkitUserSelect: 'none',
                      userSelect: 'none',
                      borderRadius: '8px',
                      backgroundColor: isTargetHighlighted ? 'hsl(var(--primary) / 0.12)' : 'transparent',
                      boxShadow: isTargetHighlighted ? '0 0 0 2px hsl(var(--primary) / 0.25), 0 0 16px hsl(var(--primary) / 0.15)' : 'none',
                      transition: 'background-color 1.5s ease, box-shadow 1.5s ease, color 0.5s',
                    }}
                    onMouseDown={() => {
                      if (!isAuthenticated) return;
                      longPressTimer.current = setTimeout(() => {
                        if (globalAudio.isPlaying) { wasPlayingRef.current = true; globalAudio.pause(); }
                        setSelectedVerse(paragraph);
                        sessionStorage.removeItem('pendingShareFriend');
                        setShowSaveSheet(true);
                      }, 500);
                    }}
                    onMouseUp={() => { if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; } }}
                    onMouseLeave={() => { if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; } }}
                    onTouchStart={() => {
                      if (!isAuthenticated) return;
                      longPressTimer.current = setTimeout(() => {
                        if (globalAudio.isPlaying) { wasPlayingRef.current = true; globalAudio.pause(); }
                        setSelectedVerse(paragraph);
                        sessionStorage.removeItem('pendingShareFriend');
                        setShowSaveSheet(true);
                      }, 500);
                    }}
                    onTouchEnd={() => { if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; } }}
                    onTouchMove={() => { if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; } }}
                    onContextMenu={(e) => e.preventDefault()}
                    data-testid={`text-verse-${i}`}
                  >
                    {isActive && (
                      <Volume2
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          left: 0,
                          top: '0.55em',
                          width: '12px',
                          height: '12px',
                          color: 'hsl(var(--primary))',
                        }}
                      />
                    )}
                    {paragraph}
                    {isActive && <span key={`ul-lib-${i}`} className="verse-active-underline" aria-hidden="true" />}
                  </p>
                );
              })}
            </div>
          </div>
          {showSaveSheet && bookName && chapter && (
            <SaveVerseSheet
              open={showSaveSheet}
              onClose={() => {
                setShowSaveSheet(false);
                setPendingShareFriendId(null);
                if (wasPlayingRef.current) {
                  wasPlayingRef.current = false;
                  globalAudio.resume();
                }
              }}
              verseText={selectedVerse}
              bookName={bookName}
              chapter={chapter}
              verseReference={`${bookName} ${chapter}`}
              initialView={pendingShareFriendId ? 'send' : undefined}
              preselectedFriendId={pendingShareFriendId ?? undefined}
            />
          )}
        </>
      )}

    </div>
  );
}

function BookView({ book, totalChapters, onBack, onSelectChapter, completedChapters }: { 
  book: string; 
  totalChapters: number; 
  onBack: () => void;
  onSelectChapter: (chapter: number) => void;
  completedChapters: Set<number>;
}) {
  const { t } = useTranslation();
  const completedCount = completedChapters.size;
  const progressPercent = totalChapters > 0 ? Math.round((completedCount / totalChapters) * 100) : 0;
  const bookImage = getBookImage(book);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        data-testid="button-back-to-library"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('bible.backToBooks')}
      </button>

      {/* Book header with artwork */}
      <div className="relative rounded-2xl overflow-hidden h-52 shadow-lg">
        <img src={bookImage} alt={book} className="w-full h-full object-cover" style={{ objectPosition: getBookImagePosition(book) }} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-4">
          <h1 className="text-2xl md:text-3xl font-display font-bold text-white leading-tight">
            {t(`bibleBooks.${book}`, book)}
          </h1>
          <p className="text-white/60 text-sm mt-0.5">
            {totalChapters} {t('bible.chapters')} • {t('bible.selectChapter', 'Select a chapter')}
          </p>
          {completedCount > 0 && (
            <div className="mt-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-white/60">{completedCount} / {totalChapters}</span>
                <span className="text-xs font-medium text-primary">{progressPercent}%</span>
              </div>
              <Progress value={progressPercent} className="h-1 [&>div]:bg-primary" />
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
        {Array.from({ length: totalChapters }, (_, i) => i + 1).map((chapter) => {
          const isComplete = completedChapters.has(chapter);
          return (
            <Button
              key={chapter}
              variant="outline"
              onClick={() => onSelectChapter(chapter)}
              className={isComplete
                ? "bg-primary/15 border-primary/40 text-primary hover:bg-primary/25"
                : "bg-card/50 backdrop-blur-sm border-primary/15 hover:border-primary/40"
              }
              data-testid={`button-chapter-${chapter}`}
            >
              {isComplete ? (
                <span className="flex items-center gap-0.5">
                  {chapter}
                  <CheckCircle2 className="w-3 h-3 ml-0.5" />
                </span>
              ) : chapter}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

type Testament = "Old Testament" | "New Testament";


export default function Library() {
  const { t, i18n } = useTranslation();
  const searchString = useSearch();
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedBook, setSelectedBook] = useState<BookCurriculum | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);
  const [targetVerseNumber, setTargetVerseNumber] = useState<number | undefined>(undefined);
  const [activeTestament, setActiveTestament] = useState<Testament>("Old Testament");
  const userNavigatedBack = useRef(false);
  const { isAuthenticated } = useAuth();
  const { setSuppressMiniPlayer } = useGlobalAudio();

  // Hide the mini player when the full SingleChapterPlayer is visible.
  // Restore it when leaving that view or unmounting.
  useEffect(() => {
    const isFullPlayerOpen = selectedBook !== null && selectedChapter !== null;
    setSuppressMiniPlayer(isFullPlayerOpen);
    return () => {
      setSuppressMiniPlayer(false);
    };
  }, [selectedBook, selectedChapter, setSuppressMiniPlayer]);

  const { data: bookProgressData } = useQuery<BookProgressType[]>({
    queryKey: ['/api/progress/books'],
    enabled: isAuthenticated,
  });

  const { data: journeyData } = useQuery<{ bibleCompletions?: number } | null>({
    queryKey: ['/api/progress/journey'],
    enabled: isAuthenticated,
  });

  const bibleCompletions = journeyData?.bibleCompletions ?? 0;

  const { data: savedPlaybackState } = useQuery<{ bookName: string; chapter: number; timeSeconds: number } | null>({
    queryKey: ['/api/progress/playback-state'],
    enabled: isAuthenticated,
  });

  const bookProgressMap = useMemo(() => {
    const map = new Map<string, BookProgressType>();
    if (bookProgressData) {
      for (const bp of bookProgressData) {
        map.set(bp.bookName, bp);
      }
    }
    return map;
  }, [bookProgressData]);

  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(searchQuery), 450);
    return () => clearTimeout(id);
  }, [searchQuery]);

  const allBooksFlat = useMemo(() =>
    [...BIBLE_CURRICULUM["Old Testament"], ...BIBLE_CURRICULUM["New Testament"]],
    []
  );

  const parsedRef = useMemo(() =>
    searchQuery.trim().length >= 2 ? parseReference(searchQuery, allBooksFlat) : null,
    [searchQuery, allBooksFlat]
  );

  const isLikelyReference = parsedRef !== null;
  const verseSearchEnabled = !isLikelyReference && debouncedQuery.trim().length >= 3;

  const { data: verseResults, isFetching: verseSearchLoading } = useQuery<{ verses?: VerseSearchResult[] }>({
    queryKey: ['/api/bible/search', debouncedQuery, i18n.language],
    queryFn: async () => {
      const res = await fetch(`/api/bible/search?q=${encodeURIComponent(debouncedQuery)}&language=${i18n.language}`);
      if (!res.ok) return { verses: [] };
      return res.json();
    },
    enabled: verseSearchEnabled,
    staleTime: 30000,
  });

  const getCompletedChaptersSet = (bookName: string): Set<number> => {
    const bp = bookProgressMap.get(bookName);
    return bp ? new Set(bp.completedChapters) : new Set();
  };

  const getLastChapterForBook = (book: BookCurriculum): number | null => {
    if (savedPlaybackState?.bookName === book.name) return savedPlaybackState.chapter;
    const bp = bookProgressMap.get(book.name);
    if (!bp || bp.completedChapters.length === 0) return null;
    const maxCompleted = Math.max(...bp.completedChapters);
    return Math.min(maxCompleted + 1, book.totalChapters);
  };


  useEffect(() => {
    if (searchString) {
      const params = new URLSearchParams(searchString);
      const bookName = params.get('book');
      const chapterParam = params.get('chapter');
      const startParam = params.get('start');
      
      if (bookName) {
        const allBooks = [...BIBLE_CURRICULUM["Old Testament"], ...BIBLE_CURRICULUM["New Testament"]];
        const book = allBooks.find(b => b.name === bookName);
        
        if (book) {
          setSelectedBook(book);
          const chapter = chapterParam ? parseInt(chapterParam) : (startParam ? parseInt(startParam) : null);
          if (chapter && chapter >= 1 && chapter <= book.totalChapters) {
            setSelectedChapter(chapter);
          }
        }
      }
    }
  }, [searchString]);

  const bookSearchResults = useMemo(() => {
    if (!searchQuery) return null;
    const q = searchQuery.toLowerCase();
    const nameMatches = allBooksFlat.filter(b => b.name.toLowerCase().includes(q));
    const aliasResolved = resolveBookByAlias(searchQuery, allBooksFlat);
    if (aliasResolved && !nameMatches.find(b => b.name === aliasResolved.name)) {
      return [aliasResolved, ...nameMatches];
    }
    return nameMatches.length > 0 ? nameMatches : null;
  }, [searchQuery, allBooksFlat]);

  if (selectedBook && selectedChapter) {
    return (
      <SingleChapterPlayer 
        bookName={selectedBook.name}
        chapter={selectedChapter}
        totalChapters={selectedBook.totalChapters}
        targetVerseNumber={targetVerseNumber}
        onSelectChapter={(ch) => { userNavigatedBack.current = false; setTargetVerseNumber(undefined); setSelectedChapter(ch); }}
        onBack={() => { userNavigatedBack.current = true; setTargetVerseNumber(undefined); setSelectedChapter(null); }}
        completedChapters={getCompletedChaptersSet(selectedBook.name)}
        onSelectBook={(bookName, ch) => {
          const book = allBooksFlat.find(b => b.name === bookName);
          if (book) {
            userNavigatedBack.current = false;
            setTargetVerseNumber(undefined);
            setSelectedBook(book);
            setSelectedChapter(ch);
          }
        }}
      />
    );
  }

  if (selectedBook) {
    return (
      <BookView 
        book={selectedBook.name} 
        totalChapters={selectedBook.totalChapters}
        onBack={() => { userNavigatedBack.current = true; setSelectedBook(null); }}
        onSelectChapter={(ch) => { userNavigatedBack.current = false; setSelectedChapter(ch); }}
        completedChapters={getCompletedChaptersSet(selectedBook.name)}
      />
    );
  }

  return (
    <div className="max-w-4xl mx-auto animate-fade-in pb-10">

      {/* Header */}
      <header className="pt-1 pb-5">
        <p className="text-[10px] font-semibold text-primary/60 uppercase tracking-[0.2em] mb-1">
          {t('bible.audioBible')}
        </p>
        <h1 className="text-2xl font-display font-semibold text-foreground/85">
          {t('bible.listenToScripture')}
        </h1>
        {bibleCompletions > 0 && (
          <p className="text-xs text-primary/60 mt-1" data-testid="text-bible-completions">
            {bibleCompletions === 1
              ? t('bible.completedOnce', 'Completed 1 time')
              : t('bible.completedTimes', { count: bibleCompletions, defaultValue: `Completed ${bibleCompletions} times` })}
          </p>
        )}
        <Link
          href="/"
          data-testid="link-back-home"
          className="inline-flex items-center gap-1 mt-2.5 text-xs text-muted-foreground/45 hover:text-muted-foreground/75 transition-colors"
        >
          <ArrowLeft className="w-3 h-3" />
          {t('nav.todaysReading')}
        </Link>
      </header>

      {/* Testament Toggle — primary nav control */}
      <div
        className="flex rounded-xl overflow-hidden p-1 gap-1 mb-6"
        style={{ background: 'hsl(var(--card) / 0.55)', border: '1px solid hsl(var(--border) / 0.25)' }}
      >
        <button
          onClick={() => setActiveTestament("Old Testament")}
          className={`flex-1 flex items-center justify-center gap-2 h-12 rounded-lg text-sm font-semibold transition-all duration-200 ${
            activeTestament === "Old Testament"
              ? "bg-primary text-primary-foreground shadow-lg shadow-primary/35"
              : "text-muted-foreground/50 hover:text-foreground/70"
          }`}
          data-testid="button-old-testament"
        >
          <Book className="w-4 h-4" />
          {t('bible.oldTestament')}
        </button>
        <button
          onClick={() => setActiveTestament("New Testament")}
          className={`flex-1 flex items-center justify-center gap-2 h-12 rounded-lg text-sm font-semibold transition-all duration-200 ${
            activeTestament === "New Testament"
              ? "bg-primary text-primary-foreground shadow-lg shadow-primary/35"
              : "text-muted-foreground/50 hover:text-foreground/70"
          }`}
          data-testid="button-new-testament"
        >
          <Book className="w-4 h-4" />
          {t('bible.newTestament')}
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/60" />
        <Input
          type="text"
          placeholder={t('bible.searchBarPlaceholder')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9 pr-9 h-11 text-sm bg-card/90 border-border/70 placeholder:text-muted-foreground/40 focus:border-primary/50 focus:bg-card"
          data-testid="input-search-books"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/40 hover:text-muted-foreground/70 transition-colors"
            data-testid="button-clear-search"
          >
            <span className="text-base leading-none">&times;</span>
          </button>
        )}
      </div>

      {/* Smart Search Results */}
      {searchQuery && (
        <div className="space-y-3">
          {parsedRef && (
            <button
              onClick={() => {
                userNavigatedBack.current = false;
                setSelectedBook(parsedRef.book);
                setSelectedChapter(parsedRef.chapter);
                setTargetVerseNumber(parsedRef.verse);
                setSearchQuery("");
              }}
              className="w-full text-left"
              data-testid="button-jump-to-reference"
            >
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-primary/40 bg-primary/8 hover:bg-primary/14 hover:border-primary/60 transition-all duration-150 shadow-sm">
                <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0">
                  <ArrowUpRight className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-primary/70 uppercase tracking-wider mb-0.5">Jump to</p>
                  <p className="text-sm font-semibold text-foreground/90">
                    {t(`bibleBooks.${parsedRef.book.name}`, parsedRef.book.name)} {parsedRef.chapter}{parsedRef.verse ? `:${parsedRef.verse}` : ""}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground/40 flex-shrink-0">{parsedRef.book.totalChapters} ch</span>
              </div>
            </button>
          )}

          {bookSearchResults && bookSearchResults.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider mb-2 px-0.5">Books</p>
              <div className="space-y-1.5">
                {bookSearchResults.slice(0, 5).map(book => {
                  const bp = bookProgressMap.get(book.name);
                  const completed = bp ? bp.completedChapters.length : 0;
                  const pct = bp ? bp.percentComplete : 0;
                  return (
                    <button
                      key={book.name}
                      onClick={() => { userNavigatedBack.current = false; setSelectedBook(book); setSearchQuery(""); }}
                      className="w-full text-left flex items-center gap-3 px-3.5 py-2.5 rounded-lg bg-card/60 border border-border/30 hover:border-primary/35 hover:bg-card/90 transition-all duration-150"
                      data-testid={`button-search-book-${book.name.toLowerCase().replace(/\s/g, '-')}`}
                    >
                      <BookOpen className="w-4 h-4 text-primary/60 flex-shrink-0" />
                      <span className="flex-1 text-sm font-medium text-foreground/85">{t(`bibleBooks.${book.name}`, book.name)}</span>
                      <span className="text-xs text-muted-foreground/45">{book.totalChapters} ch</span>
                      {completed > 0 && <span className="text-[10px] font-semibold text-primary/60">{Math.round(pct)}%</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {verseSearchEnabled && (
            <div>
              <div className="flex items-center gap-2 mb-2 px-0.5">
                <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider">Verses</p>
                {verseSearchLoading && <Loader2 className="w-3 h-3 text-primary/50 animate-spin" />}
              </div>
              {!verseSearchLoading && verseResults?.verses && verseResults.verses.length > 0 ? (
                <div className="space-y-1.5">
                  {verseResults.verses.slice(0, 8).map(verse => {
                    const refParsed = parseReference(verse.reference, allBooksFlat);
                    return (
                      <button
                        key={verse.id}
                        onClick={() => {
                          if (refParsed) {
                            userNavigatedBack.current = false;
                            setSelectedBook(refParsed.book);
                            setSelectedChapter(refParsed.chapter);
                            setTargetVerseNumber(refParsed.verse);
                            setSearchQuery("");
                          }
                        }}
                        className="w-full text-left px-3.5 py-2.5 rounded-lg bg-card/60 border border-border/30 hover:border-primary/35 hover:bg-card/90 transition-all duration-150 space-y-1"
                        data-testid={`button-verse-${verse.id}`}
                      >
                        <p className="text-[10px] font-semibold text-primary/70">{verse.reference}</p>
                        <p className="text-xs text-foreground/70 leading-relaxed line-clamp-2" dangerouslySetInnerHTML={{ __html: verse.text }} />
                      </button>
                    );
                  })}
                </div>
              ) : !verseSearchLoading && debouncedQuery === searchQuery && debouncedQuery.length >= 3 ? (
                <p className="text-xs text-muted-foreground/40 px-0.5">{t('bible.noVersesFound', { query: searchQuery })}</p>
              ) : null}
            </div>
          )}

          {!parsedRef && !bookSearchResults?.length && !verseSearchEnabled && (
            <p className="text-xs text-muted-foreground/40 px-0.5">
              Try a book name, abbreviation (e.g. "Ps"), or a reference like "John 3:16"
            </p>
          )}
        </div>
      )}


      {/* ── All Books grid — flat, no category headers ────────────────────── */}
      {!searchQuery && (
        <section>
          <p className="text-[10px] font-semibold text-muted-foreground/40 uppercase tracking-[0.20em] mb-4 px-0.5">
            {t('bible.allBooks', 'All Books')}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {BIBLE_CURRICULUM[activeTestament].map(book => {
              const bp = bookProgressMap.get(book.name);
              const completed = bp ? bp.completedChapters.length : 0;
              const pct = bp ? bp.percentComplete : 0;
              const isComplete = completed >= book.totalChapters && completed > 0;
              const isCurrent = savedPlaybackState?.bookName === book.name;
              const inProgress = (completed > 0 || isCurrent) && !isComplete;
              const lastCh = getLastChapterForBook(book);

              return (
                <button
                  key={book.name}
                  onClick={() => { userNavigatedBack.current = false; setSelectedBook(book); }}
                  className="text-left active:scale-[0.96] active:opacity-90 transition-all duration-100"
                  data-testid={`button-book-${book.name.toLowerCase().replace(/\s/g, '-')}`}
                >
                  {isComplete && (
                    <div
                      className="rounded-xl px-3.5 py-3.5 opacity-50 hover:opacity-65 transition-opacity"
                      style={{ background: 'hsl(var(--card) / 0.35)', border: '1px solid hsl(var(--border) / 0.13)' }}
                    >
                      <div className="flex items-start justify-between gap-1 mb-1">
                        <h3 className="font-semibold text-sm text-foreground/65 leading-snug truncate">
                          {t(`bibleBooks.${book.name}`, book.name)}
                        </h3>
                        <CheckCircle2 className="w-3 h-3 text-primary/40 flex-shrink-0 mt-0.5" />
                      </div>
                      <p className="text-[11px] text-muted-foreground/38">{book.totalChapters} {t('bible.chapters')}</p>
                    </div>
                  )}

                  {inProgress && (
                    <div
                      className="rounded-xl px-3.5 py-3.5"
                      style={{ background: 'hsl(var(--primary) / 0.07)', border: '1px solid hsl(var(--primary) / 0.30)' }}
                    >
                      <h3 className="font-semibold text-sm text-foreground truncate leading-snug mb-0.5">
                        {t(`bibleBooks.${book.name}`, book.name)}
                      </h3>
                      <p className="text-[11px] text-muted-foreground/50 mb-2">{book.totalChapters} {t('bible.chapters')}</p>
                      <Progress value={pct} className="h-0.5 mb-1.5 [&>div]:bg-primary" />
                      <p className="text-[11px] font-semibold text-primary/70">
                        {lastCh !== null ? `Ch. ${lastCh}` : `${Math.round(pct)}%`}
                      </p>
                    </div>
                  )}

                  {!isComplete && !inProgress && (
                    <div
                      className="rounded-xl px-3.5 py-3.5 hover:border-border/35 transition-colors"
                      style={{ background: 'hsl(var(--card) / 0.38)', border: '1px solid hsl(var(--border) / 0.16)' }}
                    >
                      <h3 className="font-semibold text-sm text-foreground/80 truncate leading-snug mb-0.5">
                        {t(`bibleBooks.${book.name}`, book.name)}
                      </h3>
                      <p className="text-[11px] text-muted-foreground/42">{book.totalChapters} {t('bible.chapters')}</p>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

    </div>
  );
}
