import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  History,
  MessageSquarePlus,
  RefreshCw,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX
} from 'lucide-react';
import { generateAIStreamResponse } from '../services/aiService';
import { transactionService } from '../services/transactionService';
import { budgetService } from '../services/budgetService';
import { goalService } from '../services/goalService';
import AiSparkleIcon from '../components/AiSparkleIcon';
import AiFinancialAnalysisPanel from '../components/AiFinancialAnalysisPanel';
import SafeMarkdown from '../components/SafeMarkdown';
import ModalPortal from '../components/ModalPortal';

const QUICK_PROMPTS = [
  'Suggest a monthly budget',
  'Where am I overspending?',
  'How can I save 20% this month?',
  'Review my financial goals'
];

function getStorageKey() {
  try {
    const email = (localStorage.getItem('mr_kanaku_user_email') || '').trim().toLowerCase();
    return `mr_kanaku_ai_chats_${email || 'anonymous'}`;
  } catch {
    return 'mr_kanaku_ai_chats_anonymous';
  }
}

function loadUserConversations() {
  try {
    const raw = localStorage.getItem(getStorageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUserConversations(list) {
  try {
    localStorage.setItem(getStorageKey(), JSON.stringify(list.slice(0, 30)));
  } catch {
    // ignore storage quota errors
  }
}

function createConversation() {
  return {
    id: `conv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: 'New Conversation',
    updatedAt: new Date().toISOString(),
    messages: []
  };
}

function buildFinancialContext() {
  try {
    const now = new Date();
    const currentYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const txs = transactionService.getTransactions() || [];
    const monthTxs = txs.filter((t) => (t.date || '').startsWith(currentYM));
    const relevant = monthTxs.length > 0 ? monthTxs : txs;

    let income = 0;
    let expenses = 0;
    const categorySpending = {};

    for (const t of relevant) {
      const amt = parseFloat(t.amount) || 0;
      if (t.type === 'income') income += amt;
      else if (t.type === 'expense') {
        expenses += amt;
        const cat = t.category || 'Other';
        categorySpending[cat] = (categorySpending[cat] || 0) + amt;
      }
    }

    const budgetData = budgetService.getMonthlyBudget(currentYM);
    const goals = goalService.getGoals() || [];
    const hasData = txs.length > 0 || Boolean(budgetData?.monthlyIncome > 0);
    const finalIncome = income > 0 ? income : budgetData?.monthlyIncome || 0;
    const available = Math.max(0, finalIncome - expenses);
    const savingsRate = finalIncome > 0 ? Math.round((available / finalIncome) * 100) : 0;

    return {
      monthlyIncome: finalIncome,
      monthlyExpenses: expenses,
      available,
      savingsRate,
      hasData,
      categorySpending,
      budgets: (budgetData?.categories || []).map((c) => ({
        name: c.name,
        budget: c.budget || 0,
        planned: c.planned || 0,
        spent: categorySpending[c.name] || 0
      })),
      goals: goals.map((g) => ({
        name: g.name,
        category: g.category,
        targetAmount: g.targetAmount || 0,
        currentAmount: g.currentAmount || 0,
        targetDate: g.targetDate || ''
      }))
    };
  } catch {
    return { hasData: false };
  }
}

export default function Chatbot() {
  const [conversations, setConversations] = useState(() => {
    const existing = loadUserConversations();
    return existing.length > 0 ? existing : [createConversation()];
  });
  const [activeId, setActiveId] = useState(() => {
    const existing = loadUserConversations();
    return existing.length > 0 ? existing[0].id : null;
  });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [showAnalysisPanel, setShowAnalysisPanel] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [speakingId, setSpeakingId] = useState('');
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const scrollRef = useRef(null);
  const textareaRef = useRef(null);
  const abortRef = useRef(null);
  const submittingRef = useRef(false);
  const stickToBottomRef = useRef(true);

  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const activeConversation = useMemo(() => {
    return conversations.find((c) => c.id === activeId) || conversations[0] || null;
  }, [conversations, activeId]);

  useEffect(() => {
    if (!activeId && conversations[0]) {
      setActiveId(conversations[0].id);
    }
  }, [activeId, conversations]);

  useEffect(() => {
    saveUserConversations(conversations);
  }, [conversations]);

  // Cancel active speech & stream on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (canSpeak) window.speechSynthesis.cancel();
    };
  }, [canSpeak]);

  // Auto-resize multiline composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draft]);

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distance < 100;
    stickToBottomRef.current = nearBottom;
    setShowScrollBottom(!nearBottom && el.scrollHeight > el.clientHeight + 80);
  };

  useEffect(() => {
    if (stickToBottomRef.current) {
      scrollToBottom('auto');
    }
  }, [activeConversation?.messages, thinking, scrollToBottom]);

  const updateActiveMessages = useCallback(
    (convId, updater) => {
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c;
          const nextMessages = updater(c.messages);
          const firstUser = nextMessages.find((m) => m.sender === 'user');
          const nextTitle =
            c.title === 'New Conversation' && firstUser
              ? firstUser.text.slice(0, 42) + (firstUser.text.length > 42 ? '…' : '')
              : c.title;
          return {
            ...c,
            title: nextTitle,
            updatedAt: new Date().toISOString(),
            messages: nextMessages
          };
        })
      );
    },
    []
  );

  const handleStopGenerating = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setThinking(false);
    setStreaming(false);
    submittingRef.current = false;
  };

  const sendPrompt = async (rawText, { isRegenerate = false, targetConvId } = {}) => {
    const text = String(rawText ?? '').trim();
    if (!text || submittingRef.current) return;

    const convId = targetConvId || activeConversation?.id;
    if (!convId) return;

    submittingRef.current = true;
    setErrorMsg('');

    const preservedDraft = draft;
    if (!isRegenerate) {
      setDraft('');
      const userMsg = {
        id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sender: 'user',
        text,
        timestamp: new Date().toISOString()
      };
      updateActiveMessages(convId, (msgs) => [...msgs, userMsg]);
    }

    stickToBottomRef.current = true;
    setTimeout(() => scrollToBottom('smooth'), 20);

    const aiMsgId = `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const controller = new AbortController();
    abortRef.current = controller;

    setThinking(true);
    setStreaming(true);

    let inserted = false;
    try {
      const context = buildFinancialContext();
      const finalText = await generateAIStreamResponse(
        text,
        context,
        (chunkOrAccumulated) => {
          if (!inserted) {
            inserted = true;
            setThinking(false);
            updateActiveMessages(convId, (msgs) => [
              ...msgs,
              {
                id: aiMsgId,
                sender: 'ai',
                text: chunkOrAccumulated,
                timestamp: new Date().toISOString(),
                prompt: text,
                feedback: null
              }
            ]);
          } else {
            updateActiveMessages(convId, (msgs) =>
              msgs.map((m) => (m.id === aiMsgId ? { ...m, text: chunkOrAccumulated } : m))
            );
          }
        },
        { signal: controller.signal }
      );

      if (!inserted && finalText) {
        updateActiveMessages(convId, (msgs) => [
          ...msgs,
          {
            id: aiMsgId,
            sender: 'ai',
            text: finalText,
            timestamp: new Date().toISOString(),
            prompt: text,
            feedback: null
          }
        ]);
      } else if (finalText) {
        updateActiveMessages(convId, (msgs) =>
          msgs.map((m) => (m.id === aiMsgId ? { ...m, text: finalText } : m))
        );
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        if (inserted) {
          updateActiveMessages(convId, (msgs) =>
            msgs.map((m) => (m.id === aiMsgId ? { ...m, stopped: true } : m))
          );
        }
      } else {
        // Preserve draft if request failed on a new message
        if (!isRegenerate) {
          setDraft(preservedDraft || text);
        }
        setErrorMsg(err?.message || 'Unable to generate a response. Please try again.');
      }
    } finally {
      setThinking(false);
      setStreaming(false);
      abortRef.current = null;
      submittingRef.current = false;
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!streaming && draft.trim()) {
        sendPrompt(draft);
      }
    }
  };

  const handleCopy = async (msg) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(''), 1800);
    } catch {
      setErrorMsg('Clipboard access denied.');
    }
  };

  const handleRegenerate = (msg) => {
    if (streaming || !activeConversation) return;
    const promptText = msg.prompt || [...activeConversation.messages].reverse().find((m) => m.sender === 'user')?.text;
    if (!promptText) return;
    updateActiveMessages(activeConversation.id, (msgs) => msgs.filter((m) => m.id !== msg.id));
    sendPrompt(promptText, { isRegenerate: true, targetConvId: activeConversation.id });
  };

  const handleFeedback = (msgId, value) => {
    if (!activeConversation) return;
    updateActiveMessages(activeConversation.id, (msgs) =>
      msgs.map((m) => (m.id === msgId ? { ...m, feedback: m.feedback === value ? null : value } : m))
    );
  };

  const handleSpeak = (msg) => {
    if (!canSpeak) return;
    if (speakingId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingId('');
      return;
    }
    window.speechSynthesis.cancel();
    const plain = String(msg.text || '').replace(/[#*_`>|]/g, ' ');
    const utterance = new SpeechSynthesisUtterance(plain);
    utterance.onend = () => setSpeakingId('');
    utterance.onerror = () => setSpeakingId('');
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  const handleNewChat = () => {
    handleStopGenerating();
    const next = createConversation();
    setConversations((prev) => [next, ...prev]);
    setActiveId(next.id);
    setErrorMsg('');
    setHistoryOpen(false);
    textareaRef.current?.focus();
  };

  const confirmDeleteConversation = () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setDeleteTarget(null);
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== targetId);
      if (remaining.length === 0) {
        const fresh = createConversation();
        setActiveId(fresh.id);
        return [fresh];
      }
      if (activeId === targetId) {
        setActiveId(remaining[0].id);
      }
      return remaining;
    });
  };

  const messages = activeConversation?.messages || [];

  return (
    <div className="container page-container ai-page-wrap animate-fade-in">
      {/* Compact AI Advisor Header (custom four-point sparkle logo) */}
      <div className="ai-top-bar">
        <div className="ai-top-brand">
          <div className="ai-header-logo">
            <AiSparkleIcon size={22} title="MR Kanaku AI Advisor" />
          </div>
          <div>
            <h1 className="ai-top-title">AI Advisor</h1>
            <p className="ai-top-sub">Personalized guidance from your recorded MR Kanaku data</p>
          </div>
        </div>

        <div className="ai-top-actions">
          <button
            type="button"
            className="ai-util-btn"
            onClick={() => setShowAnalysisPanel((v) => !v)}
          >
            {showAnalysisPanel ? 'Hide Analysis' : 'Health Analysis'}
          </button>
          <button
            type="button"
            className={`ai-util-btn ${historyOpen ? 'is-active' : ''}`}
            onClick={() => setHistoryOpen((v) => !v)}
            aria-label="Conversation history"
          >
            <History size={15} />
            <span>History</span>
          </button>
          <button type="button" className="ai-new-chat-btn" onClick={handleNewChat}>
            <MessageSquarePlus size={15} />
            <span>New Chat</span>
          </button>
        </div>
      </div>

      {/* Collapsible Structured Financial Health Analysis Panel (Phase 3 Step 5) */}
      {showAnalysisPanel && (
        <div style={{ marginBottom: '16px' }}>
          <AiFinancialAnalysisPanel />
        </div>
      )}

      {/* Conversational Workspace */}
      <div className="ai-workspace">
        {/* Optional User-Scoped Conversation History Drawer */}
        {historyOpen && (
          <aside className="ai-history-panel" aria-label="Saved conversations">
            <div className="ai-history-header">
              <span>Your Conversations</span>
              <span className="ai-history-count">{conversations.length}</span>
            </div>
            <div className="ai-history-list">
              {conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`ai-history-item ${conv.id === activeConversation?.id ? 'is-active' : ''}`}
                >
                  <button
                    type="button"
                    className="ai-history-select"
                    onClick={() => {
                      handleStopGenerating();
                      setActiveId(conv.id);
                      setErrorMsg('');
                      setHistoryOpen(false);
                    }}
                  >
                    <span className="ai-history-title">{conv.title}</span>
                  </button>
                  <button
                    type="button"
                    className="ai-history-del"
                    onClick={() => setDeleteTarget(conv)}
                    aria-label={`Delete conversation ${conv.title}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </aside>
        )}

        {/* Main Chat Column */}
        <section className="ai-chat-shell" aria-label="AI conversation">
          <div className="ai-chat-scroll" ref={scrollRef} onScroll={handleScroll}>
            {messages.length === 0 ? (
              <div className="ai-empty-hero">
                <div className="ai-empty-logo">
                  <AiSparkleIcon size={28} title="MR Kanaku AI" />
                </div>
                <h2>How can I help with your finances?</h2>
                <p>Ask about your spending, savings rate, budgets, or goals. Responses are informational and never alter records without approval.</p>
                <div className="ai-prompt-grid">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="ai-prompt-chip"
                      onClick={() => sendPrompt(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="ai-messages-thread">
                {messages.map((msg) =>
                  msg.sender === 'user' ? (
                    <div key={msg.id} className="ai-msg-row is-user">
                      <div className="ai-user-bubble">{msg.text}</div>
                    </div>
                  ) : (
                    <div key={msg.id} className="ai-msg-row is-ai">
                      <div className="ai-avatar-mark">
                        <AiSparkleIcon size={17} title="AI Advisor" />
                      </div>
                      <div className="ai-response-open">
                        <SafeMarkdown content={msg.text} />
                        {msg.stopped && (
                          <span className="ai-stopped-note">Response stopped</span>
                        )}
                        {!streaming && (
                          <div className="ai-msg-actions">
                            <button
                              type="button"
                              className="ai-msg-action-btn"
                              onClick={() => handleCopy(msg)}
                              aria-label="Copy response"
                              title="Copy"
                            >
                              {copiedId === msg.id ? <Check size={14} /> : <Copy size={14} />}
                            </button>
                            <button
                              type="button"
                              className="ai-msg-action-btn"
                              onClick={() => handleRegenerate(msg)}
                              aria-label="Regenerate response"
                              title="Regenerate"
                            >
                              <RefreshCw size={14} />
                            </button>
                            <button
                              type="button"
                              className={`ai-msg-action-btn ${msg.feedback === 'up' ? 'is-selected' : ''}`}
                              onClick={() => handleFeedback(msg.id, 'up')}
                              aria-label="Helpful"
                              title="Thumbs up"
                            >
                              <ThumbsUp size={14} />
                            </button>
                            <button
                              type="button"
                              className={`ai-msg-action-btn ${msg.feedback === 'down' ? 'is-selected' : ''}`}
                              onClick={() => handleFeedback(msg.id, 'down')}
                              aria-label="Not helpful"
                              title="Thumbs down"
                            >
                              <ThumbsDown size={14} />
                            </button>
                            {canSpeak && (
                              <button
                                type="button"
                                className={`ai-msg-action-btn ${speakingId === msg.id ? 'is-selected' : ''}`}
                                onClick={() => handleSpeak(msg)}
                                aria-label={speakingId === msg.id ? 'Stop reading' : 'Read aloud'}
                                title={speakingId === msg.id ? 'Stop reading' : 'Read aloud'}
                              >
                                {speakingId === msg.id ? <VolumeX size={14} /> : <Volume2 size={14} />}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                )}

                {thinking && (
                  <div className="ai-msg-row is-ai" role="status" aria-live="polite">
                    <div className="ai-avatar-mark is-thinking">
                      <AiSparkleIcon size={17} title="Thinking" />
                    </div>
                    <div className="ai-thinking-label">Thinking…</div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Floating Scroll to Bottom Button */}
          {showScrollBottom && (
            <button
              type="button"
              className="ai-scroll-bottom-btn"
              onClick={() => {
                stickToBottomRef.current = true;
                scrollToBottom('smooth');
              }}
              aria-label="Scroll to bottom"
            >
              <ArrowDown size={16} />
            </button>
          )}

          {/* Error Notice (preserves draft) */}
          {errorMsg && (
            <div className="ai-error-bar" role="alert">
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Modern Rounded Composer */}
          <div className="ai-composer-wrap">
            <div className="ai-composer-box">
              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about your budget, expenses, savings, or goals…"
                aria-label="Message AI Advisor"
                className="ai-composer-input"
                maxLength={1500}
              />
              {streaming ? (
                <button
                  type="button"
                  className="ai-stop-btn"
                  onClick={handleStopGenerating}
                  aria-label="Stop generating"
                  title="Stop generating"
                >
                  <Square size={13} fill="currentColor" />
                </button>
              ) : (
                <button
                  type="button"
                  className="ai-send-btn"
                  disabled={!draft.trim()}
                  onClick={() => sendPrompt(draft)}
                  aria-label="Send message"
                  title="Send"
                >
                  <ArrowUp size={17} strokeWidth={2.5} />
                </button>
              )}
            </div>
            <p className="ai-composer-hint">
              Enter to send · Shift + Enter for new line · Only anonymized summaries are processed by Gemini.
            </p>
          </div>
        </section>
      </div>

      {/* Delete Conversation Confirmation Modal (Portal + mobile scroll-safe) */}
      {deleteTarget && (
        <ModalPortal>
          <div className="security-modal-overlay" role="dialog" aria-modal="true" onClick={() => setDeleteTarget(null)}>
            <div className="security-modal-card" style={{ maxWidth: '400px' }} onClick={(e) => e.stopPropagation()}>
              <div className="security-modal-header">
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Delete Conversation?</h3>
              </div>
              <div className="security-modal-body">
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  Remove <strong>{deleteTarget.title}</strong> from your local conversation history? This cannot be undone.
                </p>
              </div>
              <div className="security-modal-footer">
                <button type="button" className="security-btn-secondary" onClick={() => setDeleteTarget(null)}>
                  Cancel
                </button>
                <button type="button" className="security-btn-danger" onClick={confirmDeleteConversation}>
                  Delete
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
