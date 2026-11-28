import React, { useState, useEffect, useRef } from 'react';
import type { ConversationItem, MessageItem, DocumentItem, CitationItem } from '../lib/types';
import { api } from '../lib/api';
import { useAuth } from '../lib/AuthContext';
import { 
  Plus, 
  Trash2, 
  Send, 
  Sparkles, 
  MessageSquare, 
  FileText, 
  Clock,
  ChevronRight,
  Database,
  Search,
  FileCheck2,
  Lightbulb,
  Lock,
  LogIn
} from 'lucide-react';

const DISCOVERY_TIPS = [
  'Cross-referencing multiple paragraphs across all workspace documents...',
  'Exact source citations and page numbers will be attached to each fact.',
  'Strict grounding active: preventing hallucinations by only citing stored files.',
  'Tip: Select a specific document from the scope dropdown to narrow your query.'
];

interface ChatViewProps {
  documents: DocumentItem[];
  preselectedDocId?: string | null;
  onClearPreselectedDoc: () => void;
  onOpenAuth?: () => void;
}

export const ChatView: React.FC<ChatViewProps> = ({
  documents,
  preselectedDocId,
  onClearPreselectedDoc,
  onOpenAuth,
}) => {
  const { workspace, isAuthenticated, login } = useAuth();
  const [demoLoading, setDemoLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [inputContent, setInputContent] = useState('');
  const [filterDocId, setFilterDocId] = useState<string | null>(preselectedDocId || null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamedCitations, setStreamedCitations] = useState<CitationItem[]>([]);
  const [expandedCitationIdx, setExpandedCitationIdx] = useState<number | null>(null);

  // ChatGPT Typewriter state
  const [displayedText, setDisplayedText] = useState('');
  const targetTextRef = useRef('');
  const displayedLengthRef = useRef(0);

  useEffect(() => {
    displayedLengthRef.current = displayedText.length;
  }, [displayedText]);

  // Processing & progress states for long queries
  const [searchElapsed, setSearchElapsed] = useState(0);
  const [searchPhase, setSearchPhase] = useState<'searching' | 'analyzing' | 'synthesizing'>('searching');
  const [tipIndex, setTipIndex] = useState(0);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);


  // Load conversations on mount or workspace change
  useEffect(() => {
    loadConversations();
  }, [workspace?.id]);

  useEffect(() => {
    if (preselectedDocId) {
      setFilterDocId(preselectedDocId);
    }
  }, [preselectedDocId]);

  const loadConversations = async () => {
    try {
      const list = await api.listConversations(workspace?.id);
      setConversations(list);
      if (list.length > 0 && !activeConvId) {
        setActiveConvId(list[0].id);
      }
    } catch (e) {
      console.error('Failed to load conversations:', e);
    }
  };

  // Load messages when active conversation changes
  useEffect(() => {
    if (activeConvId) {
      loadMessages(activeConvId);
    } else {
      setMessages([]);
    }
  }, [activeConvId]);

  // Typewriter effect ticker: smoothly types targetTextRef into displayedText
  useEffect(() => {
    if (!isStreaming && displayedText.length >= targetTextRef.current.length) {
      return;
    }

    const interval = setInterval(() => {
      const target = targetTextRef.current;
      setDisplayedText((curr) => {
        if (curr.length < target.length) {
          const lag = target.length - curr.length;
          // Dynamic acceleration so it keeps pace with fast token bursts
          const step = lag > 50 ? 5 : lag > 20 ? 3 : lag > 6 ? 2 : 1;
          const nextText = target.slice(0, curr.length + step);
          return nextText;
        }
        return curr;
      });
      scrollToBottom();
    }, 14);

    return () => clearInterval(interval);
  }, [isStreaming, displayedText.length]);

  // Loading phase & elapsed timer while waiting for initial tokens
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    let tipTimer: ReturnType<typeof setInterval> | null = null;

    if (isStreaming && displayedText.length === 0) {
      const startTime = Date.now();
      timer = setInterval(() => {
        const elapsed = (Date.now() - startTime) / 1000;
        setSearchElapsed(elapsed);
        if (elapsed < 1.4) {
          setSearchPhase('searching');
        } else if (elapsed < 2.8) {
          setSearchPhase('analyzing');
        } else {
          setSearchPhase('synthesizing');
        }
      }, 100);

      tipTimer = setInterval(() => {
        setTipIndex((prev) => (prev + 1) % DISCOVERY_TIPS.length);
      }, 3000);
    } else if (!isStreaming) {
      setSearchElapsed(0);
      setSearchPhase('searching');
    }

    return () => {
      if (timer) clearInterval(timer);
      if (tipTimer) clearInterval(tipTimer);
    };
  }, [isStreaming, displayedText.length]);

  const loadMessages = async (convId: string) => {
    try {
      const msgs = await api.getMessages(convId);
      setMessages(msgs);
      scrollToBottom();
    } catch (e) {
      console.error('Failed to load messages:', e);
    }
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const handleCreateConversation = async () => {
    try {
      const newConv = await api.createConversation('New Query', workspace?.id);
      setConversations([newConv, ...conversations]);
      setActiveConvId(newConv.id);
      setMessages([]);
    } catch (e) {
      console.error('Failed to create conversation:', e);
    }
  };

  const handleDeleteConversation = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await api.deleteConversation(id);
      const remaining = conversations.filter((c) => c.id !== id);
      setConversations(remaining);
      if (activeConvId === id) {
        setActiveConvId(remaining.length > 0 ? remaining[0].id : null);
      }
    } catch (e) {
      console.error('Failed to delete conversation:', e);
    }
  };

  const handleSendMessage = async (customQuery?: string) => {
    const textToSend = customQuery || inputContent.trim();
    if (!textToSend || isStreaming) return;

    let convId = activeConvId;
    if (!convId) {
      // Auto-create conversation
      try {
        const newConv = await api.createConversation('New Query', workspace?.id);
        convId = newConv.id;
        setActiveConvId(convId);
        setConversations([newConv, ...conversations]);
      } catch (e) {
        console.error('Could not create conversation:', e);
        return;
      }
    }

    // Append optimistic user message
    const userMsg: MessageItem = {
      id: `temp-${Date.now()}`,
      conversation_id: convId,
      role: 'user',
      content: textToSend,
      citations: [],
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputContent('');
    setIsStreaming(true);
    targetTextRef.current = '';
    setDisplayedText('');
    setSearchElapsed(0);
    setSearchPhase('searching');
    setStreamedCitations([]);
    scrollToBottom();

    // Execute SSE stream
    await api.sendMessageStream(
      convId,
      textToSend,
      filterDocId || undefined,
      workspace?.id,
      (token) => {
        targetTextRef.current += token;
      },
      (meta) => {
        // BUG-05: Update conversation title immediately if provided in meta
        if (meta?.title && convId) {
          setConversations((prev) =>
            prev.map((c) => (c.id === convId ? { ...c, title: meta.title! } : c))
          );
        }

        // BUG-04: Wait until typewriter catches up using ref to avoid stale closure
        const checkDone = setInterval(() => {
          if (displayedLengthRef.current >= targetTextRef.current.length) {
            clearInterval(checkDone);
            setIsStreaming(false);
            targetTextRef.current = '';
            setDisplayedText('');
            if (convId) loadMessages(convId);
            loadConversations();
          }
        }, 50);

        // Safety timeout so user is never stuck
        setTimeout(() => {
          clearInterval(checkDone);
          setIsStreaming(false);
          targetTextRef.current = '';
          setDisplayedText('');
          if (convId) loadMessages(convId);
          loadConversations();
        }, 800);
      },
      (err) => {
        setIsStreaming(false);
        targetTextRef.current = '';
        setDisplayedText('');
        console.error('Query stream error:', err);
      }

    );
  };

  const activeDocName = documents.find((d) => d.id === filterDocId)?.filename;

  return (
    <div className="w-full px-4 sm:px-8">
      <div className="h-[760px] bg-white rounded-[28px] border border-border-light flex overflow-hidden shadow-card-soft relative">
        
        {/* Chat Layout (Sidebar + Main Area) with blur when unauthenticated */}
        <div className={`flex-1 flex overflow-hidden transition-all duration-300 ${!isAuthenticated ? 'filter blur-[10px] opacity-25 select-none pointer-events-none scale-[0.99]' : ''}`}>
          
          {/* Sidebar: Conversations List */}
          <div className="w-72 border-r border-border-light flex flex-col bg-bg-canvas/40">
            <div className="p-4 border-b border-border-light flex items-center justify-between">
              <span className="text-xs uppercase font-extrabold tracking-wider text-text-muted">
                Conversations
              </span>
            <button
              onClick={handleCreateConversation}
              className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full bg-text-main hover:bg-black text-white transition-colors shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 text-accent-lime" />
              <span>New</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
            {conversations.length === 0 ? (
              <div className="p-5 text-center text-xs text-text-muted font-medium">
                No conversations yet. Ask a question to begin.
              </div>
            ) : (
              conversations.map((c) => {
                const isActive = activeConvId === c.id;

                return (
                  <div
                    key={c.id}
                    onClick={() => setActiveConvId(c.id)}
                    className={`group flex items-center justify-between p-3 rounded-full text-xs cursor-pointer transition-all ${
                      isActive
                        ? 'bg-white text-text-main font-bold shadow-sm border border-border-light'
                        : 'text-text-muted hover:text-text-main hover:bg-white/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-text-main' : 'text-text-muted'}`} />
                      <span className="truncate">{c.title}</span>
                    </div>
                    <button
                      onClick={(e) => handleDeleteConversation(e, c.id)}
                      title="Delete chat"
                      className="opacity-0 group-hover:opacity-100 p-1 text-text-muted hover:text-status-warning transition-opacity rounded-full hover:bg-red-50"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col bg-white">
          {/* Chat Header / Document Scope Filter */}
          <div className="px-6 py-3.5 border-b border-border-light flex items-center justify-between bg-white">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold text-text-muted">Scope:</span>
              <div className="relative">
                <select
                  value={filterDocId || ''}
                  onChange={(e) => {
                    setFilterDocId(e.target.value || null);
                    if (!e.target.value) onClearPreselectedDoc();
                  }}
                  className="bg-bg-canvas text-text-main text-xs font-bold rounded-full px-4 py-1.5 border border-border-light focus:outline-none focus:ring-2 focus:ring-accent-lime pr-8 cursor-pointer"
                >
                  <option value="">All Documents in Workspace (Global Search)</option>
                  {documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      Only: {d.filename}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filterDocId && (
              <span className="text-[11px] font-extrabold text-text-main bg-accent-lime px-3 py-1 rounded-full shadow-sm">
                Target: {activeDocName}
              </span>
            )}
          </div>

          {/* Message Thread */}
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">
            {messages.length === 0 && !isStreaming ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto">
                <div className="w-14 h-14 rounded-full bg-accent-lime text-text-main flex items-center justify-center mb-4 shadow-sm">
                  <Sparkles className="w-7 h-7 fill-text-main" />
                </div>
                <h3 className="font-heading font-extrabold text-xl text-text-main mb-1 tracking-tight">
                  Ask Groundwork AI
                </h3>
                <p className="text-xs sm:text-sm text-text-muted mb-8 font-medium">
                  Queries are strictly grounded in your workspace documents. Responses include structured citations and source document page numbers.
                </p>

                {/* Sample Prompts as Bento Pills (BUG-12: only render domain prompts if workspace has documents) */}
                {documents.length > 0 ? (
                  <div className="w-full space-y-2.5 text-left">
                    <div className="text-[11px] uppercase tracking-wider text-text-muted font-extrabold mb-1">
                      Try asking:
                    </div>
                    <button
                      onClick={() => handleSendMessage('How many vacation and sick leave days do employees get annually?')}
                      className="w-full text-xs p-3.5 rounded-2xl bg-bg-canvas border border-border-light text-text-main hover:border-text-main/40 font-medium text-left transition-all flex items-center justify-between shadow-card-soft group"
                    >
                      <span>"How many vacation and sick leave days do employees get annually?"</span>
                      <ChevronRight className="w-3.5 h-3.5 text-text-muted group-hover:translate-x-1 transition-transform" />
                    </button>
                    <button
                      onClick={() => handleSendMessage('What is the daily meal allowance and hotel cap for business travel?')}
                      className="w-full text-xs p-3.5 rounded-2xl bg-bg-canvas border border-border-light text-text-main hover:border-text-main/40 font-medium text-left transition-all flex items-center justify-between shadow-card-soft group"
                    >
                      <span>"What is the daily meal allowance and hotel cap for business travel?"</span>
                      <ChevronRight className="w-3.5 h-3.5 text-text-muted group-hover:translate-x-1 transition-transform" />
                    </button>
                    <button
                      onClick={() => handleSendMessage('What is the home office setup stipend and monthly internet allowance?')}
                      className="w-full text-xs p-3.5 rounded-2xl bg-bg-canvas border border-border-light text-text-main hover:border-text-main/40 font-medium text-left transition-all flex items-center justify-between shadow-card-soft group"
                    >
                      <span>"What is the home office setup stipend and monthly internet allowance?"</span>
                      <span className="text-[10px] font-extrabold text-text-main bg-accent-lime px-2 py-0.5 rounded-full">
                        Suggested Question
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="w-full p-6 rounded-2xl bg-bg-canvas border border-border-light text-center space-y-2">
                    <p className="text-xs font-semibold text-text-main">
                      No documents in this workspace yet
                    </p>
                    <p className="text-[11px] text-text-muted leading-relaxed">
                      Upload your PDF, DOCX, or TXT/MD files in the Documents tab to start chatting with verified citations.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  {/* Message Bubble */}
                  <div
                    className={`max-w-[85%] rounded-[24px] p-4 sm:p-5 text-xs sm:text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-text-main text-white font-medium rounded-tr-sm shadow-md'
                        : 'bg-bg-canvas text-text-main rounded-tl-sm border border-border-light shadow-sm'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{m.content}</div>

                    {/* Latency & Token Badge for Assistant */}
                    {m.role === 'assistant' && (m.latency_ms || m.token_usage) && (
                      <div className="mt-3 pt-2.5 border-t border-border-light flex items-center gap-3 text-[10px] text-text-muted font-medium">
                        {m.latency_ms && (
                          <span className="flex items-center gap-1 text-text-main font-semibold">
                            <Clock className="w-3 h-3 text-accent-lime fill-text-main" />
                            {m.latency_ms}ms
                          </span>
                        )}
                        {m.token_usage && (
                          <span>
                            {m.token_usage.prompt_tokens} prompt / {m.token_usage.completion_tokens} completion tokens (estimated)
                          </span>
                        )}
                      </div>
                    )}

                  </div>

                  {/* Structured Citations Cards */}
                  {m.role === 'assistant' && m.citations && m.citations.length > 0 && (
                    <div className="mt-3 w-full max-w-[85%] space-y-2">
                      <div className="text-[11px] font-extrabold text-text-muted uppercase tracking-wider flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-text-main" />
                        Verified Sources & Citations ({m.citations.length}):
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {m.citations.map((c, idx) => {
                          const isExpanded = expandedCitationIdx === idx;
                          return (
                            <div
                              key={idx}
                              onClick={() => setExpandedCitationIdx(isExpanded ? null : idx)}
                              className="bg-white p-3.5 rounded-2xl border border-border-light hover:border-text-main/40 cursor-pointer transition-all shadow-card-soft"
                            >
                              <div className="flex items-center justify-between text-xs font-bold text-text-main">
                                <span className="truncate flex items-center gap-1.5">
                                  <FileText className="w-3.5 h-3.5 text-text-main shrink-0" />
                                  {c.filename}
                                </span>
                                {c.page_number && (
                                  <span className="text-[10px] bg-accent-lavender text-text-main font-extrabold px-2 py-0.5 rounded-full ml-1 shrink-0">
                                    p. {c.page_number}
                                  </span>
                                )}
                              </div>

                              <p className="text-[11px] text-text-muted mt-1.5 line-clamp-2 italic font-medium">
                                "{c.excerpt}"
                              </p>

                              {isExpanded && (
                                <div className="mt-3 pt-2.5 border-t border-border-light text-[11px] text-text-main">
                                  <div className="font-extrabold text-text-main mb-1">Full Source Excerpt:</div>
                                  <div className="p-3 rounded-xl bg-bg-canvas text-xs font-mono border border-border-light">
                                    {c.excerpt}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}

            {/* Active Assistant Streaming / Typing / Thinking Bubble */}
            {isStreaming && (
              <div className="flex flex-col items-start w-full">
                {displayedText.length === 0 ? (
                  /* Phase 1: Engaging Thinking, Searching & Progress State */
                  <div className="max-w-[85%] w-full sm:w-[480px] rounded-[26px] rounded-tl-sm p-5 bg-white border border-border-light shadow-card-soft">
                    
                    {/* Animated Gradient Shimmer Progress Bar */}
                    <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden mb-4">
                      <div 
                        className="h-full rounded-full animate-shimmer transition-all duration-300" 
                        style={{ 
                          width: searchPhase === 'searching' ? '35%' : searchPhase === 'analyzing' ? '72%' : '95%' 
                        }}
                      />
                    </div>

                    {/* Dynamic Staged Status with Spinner/Pulse */}
                    <div className="flex items-center justify-between mb-3.5">
                      <div className="flex items-center gap-2.5">
                        {searchPhase === 'searching' && (
                          <div className="w-8 h-8 rounded-xl bg-accent-lime/20 text-text-main flex items-center justify-center shadow-xs">
                            <Search className="w-4 h-4 text-text-main animate-pulse" />
                          </div>
                        )}
                        {searchPhase === 'analyzing' && (
                          <div className="w-8 h-8 rounded-xl bg-accent-lavender/30 text-text-main flex items-center justify-center shadow-xs">
                            <FileCheck2 className="w-4 h-4 text-text-main animate-bounce" />
                          </div>
                        )}
                        {searchPhase === 'synthesizing' && (
                          <div className="w-8 h-8 rounded-xl bg-accent-lime text-text-main flex items-center justify-center shadow-xs">
                            <Sparkles className="w-4 h-4 text-text-main animate-spin" />
                          </div>
                        )}

                        <div>
                          <div className="text-xs font-heading font-extrabold text-text-main tracking-tight">
                            {searchPhase === 'searching' && 'Searching knowledge base...'}
                            {searchPhase === 'analyzing' && 'Matching relevant sections & pages...'}
                            {searchPhase === 'synthesizing' && 'Synthesizing verified answer...'}
                          </div>
                          <div className="text-[11px] text-text-muted font-medium">
                            {searchPhase === 'searching' && 'Scanning document sections'}
                            {searchPhase === 'analyzing' && 'Checking source citations'}
                            {searchPhase === 'synthesizing' && 'Writing grounded response'}
                          </div>
                        </div>
                      </div>

                      {/* Live Elapsed Badge */}
                      <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-bg-canvas border border-border-light text-[11px] font-bold text-text-main shadow-xs">
                        <span className="w-2 h-2 rounded-full bg-accent-lime animate-ping" />
                        <span>{searchElapsed.toFixed(1)}s</span>
                      </div>
                    </div>

                    {/* Shimmer skeleton bars simulating incoming answer */}
                    <div className="space-y-2 py-2">
                      <div className="h-3 w-11/12 rounded-full animate-shimmer-subtle" />
                      <div className="h-3 w-4/5 rounded-full animate-shimmer-subtle" />
                      <div className="h-3 w-3/5 rounded-full animate-shimmer-subtle" />
                    </div>

                    {/* Insightful rotating tip pill */}
                    <div className="mt-3.5 pt-3 border-t border-border-light/70 flex items-start gap-2 text-[11px] text-text-muted">
                      <Lightbulb className="w-3.5 h-3.5 text-accent-lime shrink-0 mt-0.5" />
                      <span className="leading-snug transition-all duration-300 font-medium">
                        {DISCOVERY_TIPS[tipIndex]}
                      </span>
                    </div>
                  </div>
                ) : (
                  /* Phase 2: ChatGPT Typewriter Stream Bubble with Blinking Caret */
                  <div className="max-w-[85%] rounded-[24px] rounded-tl-sm p-4 sm:p-5 text-xs sm:text-sm leading-relaxed bg-bg-canvas text-text-main border-2 border-accent-lime/60 shadow-card-soft">
                    <div className="whitespace-pre-wrap font-normal">
                      {displayedText}
                      {/* ChatGPT Blinking Caret Cursor */}
                      <span className="inline-block w-2 h-4.5 bg-text-main ml-1 align-text-bottom rounded-[1px] animate-caret shadow-xs" />
                    </div>

                    {/* Sleek bottom typing indicator */}
                    <div className="mt-3 pt-2.5 border-t border-border-light/70 flex items-center justify-between text-[10px] text-text-muted font-medium">
                      <div className="flex items-center gap-1.5 text-text-main font-semibold">
                        <span className="inline-block w-2 h-2 rounded-full bg-accent-lime animate-ping" />
                        <span>Assistant typing response...</span>
                      </div>
                      <span className="text-text-muted">Grounded in verified files</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <div className="p-4 sm:p-5 border-t border-border-light bg-white">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={inputContent}
                onChange={(e) => setInputContent(e.target.value)}
                placeholder={
                  filterDocId
                    ? `Ask a grounded question about "${activeDocName}"...`
                    : 'Ask a grounded question across all workspace documents...'
                }
                className="flex-1 bg-bg-canvas text-text-main placeholder:text-text-muted text-xs sm:text-sm font-medium rounded-full px-6 py-3.5 border border-border-light focus:outline-none focus:ring-2 focus:ring-accent-lime transition-all"
              />

              <button
                type="submit"
                disabled={isStreaming || !inputContent.trim()}
                className="p-3.5 rounded-full bg-accent-lime hover:bg-accent-lime-hover text-text-main font-black transition-transform active:scale-95 disabled:opacity-40 shadow-sm"
              >
                <Send className="w-4 h-4 stroke-[2.5]" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Sign In Required Overlay when unauthenticated */}
      {!isAuthenticated && (
        <div className="absolute inset-0 z-30 bg-black/15 backdrop-blur-md flex items-center justify-center p-4 sm:p-8">
          <div className="bg-white/95 backdrop-blur-xl border border-border-light rounded-[32px] p-8 sm:p-10 max-w-md w-full text-center shadow-2xl space-y-6">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-accent-charcoal text-accent-lime flex items-center justify-center shadow-lg relative">
              <Lock className="w-8 h-8 stroke-[2.2]" />
              <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-accent-lime rounded-full ring-2 ring-white flex items-center justify-center shadow-sm">
                <Sparkles className="w-3 h-3 text-text-main fill-text-main" />
              </span>
            </div>

            <div>
              <h3 className="text-2xl font-heading font-extrabold text-text-main tracking-tight">
                Sign In to Start Chatting
              </h3>
              <p className="text-xs sm:text-sm text-text-muted mt-2 font-medium leading-relaxed">
                Sign in to ask questions, explore private knowledge documents, and receive answers with verified source citations.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3 pt-1">
              {/* Google Sign In */}
              <button
                type="button"
                onClick={() => window.location.href = api.getGoogleAuthUrl()}
                className="w-full py-3.5 px-4 rounded-full bg-white border border-border-light text-text-main font-heading font-bold text-xs flex items-center justify-center gap-3 hover:bg-gray-50 hover:border-text-main/30 transition-all shadow-sm active:scale-95"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              {/* Quick Demo Sign In */}
              <button
                type="button"
                onClick={async () => {
                  setDemoLoading(true);
                  setAuthError(null);
                  try {
                    await login('demo@groundwork.ai', 'DemoPassword123!');
                  } catch (e: any) {
                    setAuthError(e.message || 'Demo login failed');
                  } finally {
                    setDemoLoading(false);
                  }
                }}
                disabled={demoLoading}
                className="w-full py-3.5 px-4 rounded-full bg-text-main hover:bg-black text-white font-heading font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md active:scale-95 disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 text-accent-lime fill-accent-lime" />
                <span>{demoLoading ? 'Signing in...' : 'Sign In with Demo Account'}</span>
              </button>
            </div>

            {authError && (
              <div className="text-xs text-status-warning font-semibold bg-status-warning/10 rounded-full py-1.5 px-3">
                {authError}
              </div>
            )}

            {/* Email / Password Option */}
            <div className="pt-2 border-t border-border-light text-center">
              <button
                type="button"
                onClick={onOpenAuth}
                className="text-xs font-bold text-text-muted hover:text-text-main transition-colors underline underline-offset-4"
              >
                Or sign in with email & password
              </button>
            </div>

            {/* Trust Badges */}
            <div className="flex items-center justify-center gap-4 text-[11px] text-text-muted font-medium pt-1">
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-accent-lime"></span>
                Grounded Citations
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-accent-lavender"></span>
                Private Data
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                Fast Streaming
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  </div>
  );
};
