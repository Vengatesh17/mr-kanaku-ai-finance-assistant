import React, { useState, useEffect, useRef } from "react";
import {
  Sparkles,
  Send,
  Bot,
  User,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  AlertTriangle,
  Lightbulb,
  Target,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Clock,
  Loader2,
  Check,
  X
} from "lucide-react";
import { generateAIResponse, generateAIStreamResponse } from "../services/aiService";
import { transactionService } from "../services/transactionService";
import { budgetService } from "../services/budgetService";
import { goalService } from "../services/goalService";

export default function Chatbot() {
  // Chat state
  const [messages, setMessages] = useState([
    {
      id: "msg_init_1",
      sender: "ai",
      text: "Hi! I’m your MR Kanaku AI Advisor.\nI can help you understand your income, expenses, budget, savings goals, and financial plans.",
      timestamp: "Just now"
    },
    {
      id: "msg_init_2",
      sender: "user",
      text: "How can I save more money this month?",
      timestamp: "Just now"
    },
    {
      id: "msg_init_3",
      sender: "ai",
      text: "Based on your current income and expenses, you may be able to increase your savings by reducing your shopping and entertainment expenses. Aiming for an extra ₹2,000 savings per month will boost your savings rate significantly!",
      timestamp: "Just now"
    }
  ]);

  const [inputPrompt, setInputPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorState, setErrorState] = useState(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState("");

  const chatBottomRef = useRef(null);
  const inputRef = useRef(null);
  const isSubmittingRef = useRef(false);
  const typewriterTimerRef = useRef(null);

  // Financial Overview data state
  const [financialData, setFinancialData] = useState({
    monthlyIncome: 30000,
    monthlyExpenses: 18000,
    available: 12000,
    savingsRate: 40,
    hasActualData: false
  });

  // Calculate dynamic financial overview and financial context for AI Advisor
  const getFinancialContext = () => {
    try {
      const currentYM = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
      const txs = transactionService.getTransactions() || [];
      const currentMonthTxs = txs.filter(t => (t.date || '').startsWith(currentYM));
      const relevantTxs = currentMonthTxs.length > 0 ? currentMonthTxs : txs;

      let income = 0;
      let expenses = 0;
      const categorySpending = {};

      relevantTxs.forEach(t => {
        const amt = parseFloat(t.amount) || 0;
        if (t.type === 'income') {
          income += amt;
        } else if (t.type === 'expense') {
          expenses += amt;
          const cat = t.category || 'Other';
          categorySpending[cat] = (categorySpending[cat] || 0) + amt;
        }
      });

      const budgetData = budgetService.getMonthlyBudget(currentYM);
      const goals = goalService.getGoals() || [];

      // Check whether user has actual transactions or configured income
      const hasActualTxs = txs.length > 0;
      const hasConfiguredBudget = Boolean(budgetData && budgetData.monthlyIncome > 0);
      const hasActualData = hasActualTxs || hasConfiguredBudget;

      const finalIncome = income > 0 ? income : (budgetData?.monthlyIncome || 0);
      const available = Math.max(0, finalIncome - expenses);
      const savingsRate = finalIncome > 0 ? Math.round((available / finalIncome) * 100) : 0;

      return {
        monthlyIncome: finalIncome,
        monthlyExpenses: expenses,
        available,
        savingsRate,
        hasData: hasActualData,
        categorySpending,
        budgets: budgetData?.categories?.map(c => ({
          name: c.name,
          budget: c.budget || 0,
          planned: c.planned || 0,
          spent: categorySpending[c.name] || 0
        })) || [],
        goals: goals.map(g => ({
          name: g.name,
          category: g.category,
          targetAmount: g.targetAmount,
          currentAmount: g.currentAmount,
          targetDate: g.targetDate
        })),
        recentTransactions: txs.slice(0, 8).map(t => ({
          date: t.date || '',
          type: t.type || 'expense',
          category: t.category || 'Other',
          amount: parseFloat(t.amount) || 0,
          description: t.description || ''
        }))
      };
    } catch (err) {
      console.error("Error gathering financial context:", err);
      return null;
    }
  };

  // Keep Financial Overview card synced with real data
  useEffect(() => {
    const calculateOverview = () => {
      try {
        const ctx = getFinancialContext();
        if (ctx) {
          setFinancialData({
            monthlyIncome: ctx.monthlyIncome,
            monthlyExpenses: ctx.monthlyExpenses,
            available: ctx.available,
            savingsRate: ctx.savingsRate,
            hasActualData: ctx.hasData
          });
        }
      } catch (err) {
        console.error("Error calculating financial overview:", err);
      }
    };

    calculateOverview();
    const unsubTx = transactionService.subscribe(calculateOverview);
    const unsubBudget = budgetService.subscribe(calculateOverview);
    const unsubGoals = goalService.subscribe(calculateOverview);

    return () => {
      unsubTx();
      unsubBudget();
      unsubGoals();
      if (typewriterTimerRef.current) {
        clearInterval(typewriterTimerRef.current);
      }
    };
  }, []);

  // Auto-scroll to bottom of chat when new messages arrive
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Quick Questions
  const quickQuestions = [
    "Suggest a monthly budget",
    "How to control my budget?",
    "Recommend 50/30/20 breakdown",
    "How much can I save?",
    "Where am I overspending?"
  ];

  // Send message handler with instant real-time streaming
  const handleSendMessage = async (textToSend, isRetry = false) => {
    const query = (textToSend !== undefined ? textToSend : inputPrompt).trim();
    if (!query || loading || isSubmittingRef.current) return;

    // Synchronous lock to prevent duplicate submissions on double-click or rapid Enter
    isSubmittingRef.current = true;
    setErrorState(null);
    setInputPrompt("");

    // Add user message to UI only if it's a new submission, NOT during retry
    if (!isRetry) {
      const userMessage = {
        id: `msg_user_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        sender: "user",
        text: query,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };
      setMessages((prev) => [...prev, userMessage]);
    }

    setLoading(true);

    try {
      const financialContext = getFinancialContext();
      const newMsgId = `msg_ai_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
      const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      let messageInserted = false;

      // Real-time token streaming from Gemini Flash model (~1s TTFT)
      const aiResponse = await generateAIStreamResponse(query, financialContext, (currentText) => {
        if (!messageInserted) {
          messageInserted = true;
          // First token received from Gemini! Immediately clear loading state
          setLoading(false);
          setMessages((prev) => [
            ...prev,
            {
              id: newMsgId,
              sender: "ai",
              text: currentText,
              timestamp
            }
          ]);
        } else {
          // Live token updates as they arrive
          setMessages((prev) =>
            prev.map((m) => (m.id === newMsgId ? { ...m, text: currentText } : m))
          );
        }
      });

      // Ensure complete final response is committed
      setLoading(false);
      isSubmittingRef.current = false;

      if (!messageInserted) {
        setMessages((prev) => [
          ...prev,
          {
            id: newMsgId,
            sender: "ai",
            text: aiResponse,
            timestamp
          }
        ]);
      } else {
        setMessages((prev) =>
          prev.map((m) => (m.id === newMsgId ? { ...m, text: aiResponse } : m))
        );
      }

    } catch (err) {
      console.error("Chatbot response error:", err);
      setLastFailedPrompt(query);
      setErrorState(err.message || "Sorry, I couldn't process your request right now. Please try again.");
    } finally {
      setLoading(false);
      isSubmittingRef.current = false;
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent?.isComposing) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleRetry = () => {
    if (lastFailedPrompt && !loading && !isSubmittingRef.current) {
      // isRetry=true ensures the user message is NOT added a second time!
      handleSendMessage(lastFailedPrompt, true);
    }
  };

  const handleClearChat = () => {
    if (typewriterTimerRef.current) {
      clearInterval(typewriterTimerRef.current);
    }
    setMessages([]);
    setErrorState(null);
  };

  return (
    <div className="container page-container animate-fade-in" style={{ paddingBottom: "40px" }}>
      {/* 1. PAGE HEADER */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "16px",
          marginBottom: "28px"
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
            <h1
              style={{
                fontSize: "clamp(1.75rem, 2.5vw, 2.2rem)",
                fontWeight: 800,
                letterSpacing: "-0.02em",
                margin: 0,
                color: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                gap: "10px"
              }}
            >
              <Sparkles size={28} color="var(--primary-gold)" />
              <span>AI Advisor</span>
            </h1>
          </div>
          <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.95rem" }}>
            Your personal financial assistant for smarter money decisions.
          </p>
        </div>

        {/* Small Status Indicator: ● AI Assistant Online */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 16px",
            background: "rgba(34, 197, 94, 0.08)",
            border: "1px solid rgba(34, 197, 94, 0.25)",
            borderRadius: "30px",
            fontSize: "0.85rem",
            fontWeight: 600,
            color: "#4ADE80",
            boxShadow: "0 2px 12px rgba(34, 197, 94, 0.1)"
          }}
        >
          <span
            style={{
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              backgroundColor: "#22C55E",
              boxShadow: "0 0 10px #22C55E",
              display: "inline-block"
            }}
          />
          <span>AI Assistant Online</span>
        </div>
      </div>

      {/* MAIN 2-COLUMN GRID (Chat Interface & Financial Context Widgets) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 520px), 1fr))",
          gap: "24px",
          alignItems: "start"
        }}
      >
        {/* ========================================================= */}
        {/* LEFT / PRIMARY COLUMN: CHAT INTERFACE CARD */}
        {/* ========================================================= */}
        <div
          className="glass glass-card"
          style={{
            display: "flex",
            flexDirection: "column",
            height: "680px",
            padding: "0",
            backgroundColor: "rgba(14, 18, 24, 0.85)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "20px",
            overflow: "hidden",
            boxShadow: "0 12px 40px rgba(0, 0, 0, 0.45)"
          }}
        >
          {/* Chat Header Bar */}
          <div
            style={{
              padding: "18px 24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
              backgroundColor: "rgba(19, 22, 28, 0.6)"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "12px",
                  background: "linear-gradient(135deg, rgba(223, 167, 82, 0.25), rgba(212, 157, 79, 0.08))",
                  border: "1px solid rgba(223, 167, 82, 0.35)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}
              >
                <Bot size={22} color="var(--primary-gold)" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "#FFFFFF" }}>
                  AI Advisor
                </h3>
                <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                  MR Kanaku Smart Assistant
                </span>
              </div>
            </div>

            {messages.length > 0 && (
              <button
                onClick={handleClearChat}
                style={{
                  background: "transparent",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  borderRadius: "8px",
                  padding: "6px 12px",
                  color: "var(--text-secondary)",
                  fontSize: "0.8rem",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  transition: "all 0.2s"
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.color = "#FFFFFF";
                  e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.2)";
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.color = "var(--text-secondary)";
                  e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.08)";
                }}
              >
                <RefreshCw size={12} />
                <span>Reset Chat</span>
              </button>
            )}
          </div>

          {/* Chat Messages Container */}
          <div
            style={{
              flex: 1,
              padding: "24px",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "20px",
              minHeight: 0
            }}
          >
            {/* 9. EMPTY STATE (When no messages in chat) */}
            {messages.length === 0 && (
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                  padding: "32px 16px"
                }}
              >
                <div
                  style={{
                    width: "64px",
                    height: "64px",
                    borderRadius: "20px",
                    background: "rgba(223, 167, 82, 0.12)",
                    border: "1px solid rgba(223, 167, 82, 0.3)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: "16px",
                    boxShadow: "0 0 24px rgba(223, 167, 82, 0.15)"
                  }}
                >
                  <Sparkles size={32} color="var(--primary-gold)" />
                </div>
                <h3 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#FFFFFF", marginBottom: "6px" }}>
                  Ask MR Kanaku
                </h3>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", maxWidth: "340px", marginBottom: "20px" }}>
                  Get personalized insights, smart savings tips, and financial guidance about your money.
                </p>
              </div>
            )}

            {/* Conversation Messages */}
            {messages.map((msg) => {
              const isAi = msg.sender === "ai";
              return (
                <div
                  key={msg.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: isAi ? "flex-start" : "flex-end",
                    gap: "4px"
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "10px",
                      flexDirection: isAi ? "row" : "row-reverse",
                      maxWidth: "88%"
                    }}
                  >
                    {/* Avatar Icon */}
                    <div
                      style={{
                        width: "32px",
                        height: "32px",
                        borderRadius: "10px",
                        flexShrink: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: isAi
                          ? "linear-gradient(135deg, rgba(223, 167, 82, 0.2), rgba(212, 157, 79, 0.08))"
                          : "rgba(255, 255, 255, 0.1)",
                        border: isAi
                          ? "1px solid rgba(223, 167, 82, 0.3)"
                          : "1px solid rgba(255, 255, 255, 0.15)"
                      }}
                    >
                      {isAi ? (
                        <Bot size={16} color="var(--primary-gold)" />
                      ) : (
                        <User size={16} color="#FFFFFF" />
                      )}
                    </div>

                    {/* Message Bubble */}
                    <div
                      style={{
                        padding: "14px 18px",
                        borderRadius: isAi ? "4px 18px 18px 18px" : "18px 4px 18px 18px",
                        background: isAi
                          ? "rgba(255, 255, 255, 0.04)"
                          : "linear-gradient(135deg, rgba(223, 167, 82, 0.22), rgba(212, 157, 79, 0.12))",
                        border: isAi
                          ? "1px solid rgba(255, 255, 255, 0.08)"
                          : "1px solid rgba(223, 167, 82, 0.35)",
                        color: "#FFFFFF",
                        fontSize: "0.93rem",
                        lineHeight: 1.6,
                        overflowWrap: "break-word",
                        wordBreak: "break-word",
                        whiteSpace: "pre-wrap",
                        boxShadow: isAi
                          ? "0 4px 20px rgba(0,0,0,0.2)"
                          : "0 4px 20px rgba(223, 167, 82, 0.1)"
                      }}
                    >
                      {msg.text}
                    </div>
                  </div>

                  {/* Timestamp */}
                  <span
                    style={{
                      fontSize: "0.72rem",
                      color: "var(--text-muted)",
                      padding: "0 42px"
                    }}
                  >
                    {msg.timestamp}
                  </span>
                </div>
              );
            })}

            {/* 7. LOADING STATE */}
            {loading && (
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                  maxWidth: "85%"
                }}
              >
                <div
                  style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "10px",
                    background: "rgba(223, 167, 82, 0.15)",
                    border: "1px solid rgba(223, 167, 82, 0.35)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0
                  }}
                >
                  <Sparkles size={16} color="var(--primary-gold)" />
                </div>
                <div
                  style={{
                    padding: "12px 18px",
                    borderRadius: "4px 18px 18px 18px",
                    background: "rgba(255, 255, 255, 0.04)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px"
                  }}
                >
                  <Loader2 size={15} color="var(--primary-gold)" style={{ animation: "spin 1s linear infinite", flexShrink: 0 }} />
                  <span style={{ fontSize: "0.88rem", color: "var(--primary-gold)", fontWeight: 500 }}>
                    AI Advisor is thinking...
                  </span>
                </div>
              </div>
            )}

            {/* 8. ERROR STATE */}
            {errorState && (
              <div
                style={{
                  padding: "16px 20px",
                  borderRadius: "14px",
                  background: "rgba(239, 68, 68, 0.08)",
                  border: "1px solid rgba(239, 68, 68, 0.3)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  flexWrap: "wrap"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <AlertTriangle size={20} color="#EF4444" style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: "0.88rem", color: "#FCA5A5" }}>
                    {errorState}
                  </span>
                </div>
                <button
                  onClick={handleRetry}
                  style={{
                    background: "rgba(239, 68, 68, 0.2)",
                    border: "1px solid rgba(239, 68, 68, 0.4)",
                    color: "#FFFFFF",
                    padding: "6px 14px",
                    borderRadius: "8px",
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "all 0.2s"
                  }}
                  onMouseOver={(e) => (e.currentTarget.style.background = "rgba(239, 68, 68, 0.3)")}
                  onMouseOut={(e) => (e.currentTarget.style.background = "rgba(239, 68, 68, 0.2)")}
                >
                  Try Again
                </button>
              </div>
            )}

            <div ref={chatBottomRef} />
          </div>

          {/* 3. MESSAGE INPUT & 4. QUICK QUESTIONS FOOTER */}
          <div
            style={{
              padding: "16px 20px 20px",
              borderTop: "1px solid rgba(255, 255, 255, 0.06)",
              backgroundColor: "rgba(19, 22, 28, 0.8)",
              display: "flex",
              flexDirection: "column",
              gap: "12px"
            }}
          >
            {/* Input Row: [ Ask anything about your finances... ] [ ➤ ] */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                position: "relative"
              }}
            >
              <input
                ref={inputRef}
                type="text"
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask anything about your finances..."
                disabled={loading}
                style={{
                  flex: 1,
                  padding: "14px 18px",
                  borderRadius: "14px",
                  backgroundColor: "rgba(10, 14, 20, 0.8)",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  color: "#FFFFFF",
                  fontSize: "0.95rem",
                  outline: "none",
                  transition: "all 0.2s ease"
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = "var(--primary-gold)";
                  e.target.style.boxShadow = "0 0 0 3px rgba(223, 167, 82, 0.18)";
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = "rgba(255, 255, 255, 0.12)";
                  e.target.style.boxShadow = "none";
                }}
              />

              <button
                onClick={() => {
                  if (!loading && !isSubmittingRef.current) {
                    handleSendMessage();
                  }
                }}
                disabled={!inputPrompt.trim() || loading}
                aria-label="Send message"
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "14px",
                  border: "none",
                  backgroundColor: !inputPrompt.trim() || loading ? "rgba(255, 255, 255, 0.06)" : "var(--primary-gold)",
                  color: !inputPrompt.trim() || loading ? "var(--text-muted)" : "#06080A",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: !inputPrompt.trim() || loading ? "not-allowed" : "pointer",
                  transition: "all 0.2s ease",
                  flexShrink: 0,
                  boxShadow: !inputPrompt.trim() || loading ? "none" : "0 4px 14px rgba(223, 167, 82, 0.35)"
                }}
                onMouseOver={(e) => {
                  if (inputPrompt.trim() && !loading) {
                    e.currentTarget.style.backgroundColor = "var(--primary-hover)";
                    e.currentTarget.style.transform = "translateY(-1px)";
                  }
                }}
                onMouseOut={(e) => {
                  if (inputPrompt.trim() && !loading) {
                    e.currentTarget.style.backgroundColor = "var(--primary-gold)";
                    e.currentTarget.style.transform = "translateY(0)";
                  }
                }}
              >
                <Send size={18} />
              </button>
            </div>

            {/* 4. QUICK QUESTIONS SUGGESTION BUTTONS */}
            <div>
              <div
                style={{
                  display: "flex",
                  gap: "8px",
                  overflowX: "auto",
                  paddingBottom: "4px",
                  scrollbarWidth: "none"
                }}
              >
                {quickQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      if (!loading && !isSubmittingRef.current) {
                        handleSendMessage(q);
                      }
                    }}
                    disabled={loading}
                    style={{
                      background: "rgba(255, 255, 255, 0.04)",
                      border: "1px solid rgba(255, 255, 255, 0.08)",
                      borderRadius: "20px",
                      padding: "6px 14px",
                      color: "var(--text-secondary)",
                      fontSize: "0.8rem",
                      fontWeight: 500,
                      cursor: loading ? "not-allowed" : "pointer",
                      whiteSpace: "nowrap",
                      transition: "all 0.2s ease",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px"
                    }}
                    onMouseOver={(e) => {
                      if (!loading) {
                        e.currentTarget.style.color = "var(--primary-gold)";
                        e.currentTarget.style.borderColor = "rgba(223, 167, 82, 0.35)";
                        e.currentTarget.style.backgroundColor = "rgba(223, 167, 82, 0.08)";
                      }
                    }}
                    onMouseOut={(e) => {
                      if (!loading) {
                        e.currentTarget.style.color = "var(--text-secondary)";
                        e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.08)";
                        e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.04)";
                      }
                    }}
                  >
                    <span>{q}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* RIGHT COLUMN: FINANCIAL OVERVIEW & AI INSIGHTS */}
        {/* ========================================================= */}
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          {/* 5. FINANCIAL CONTEXT CARD */}
          <div
            className="glass glass-card"
            style={{
              padding: "24px",
              backgroundColor: "rgba(14, 18, 24, 0.85)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              borderRadius: "20px",
              boxShadow: "0 10px 30px rgba(0, 0, 0, 0.35)"
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "20px"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "10px",
                    background: "rgba(223, 167, 82, 0.12)",
                    border: "1px solid rgba(223, 167, 82, 0.3)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}
                >
                  <Wallet size={18} color="var(--primary-gold)" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: "#FFFFFF" }}>
                    Your Financial Overview
                  </h3>
                  <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                    Real-time financial profile
                  </span>
                </div>
              </div>
            </div>

            {/* Overview Metric Rows */}
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {/* Monthly Income */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "12px 16px",
                  background: "rgba(255, 255, 255, 0.02)",
                  borderRadius: "12px",
                  border: "1px solid rgba(255, 255, 255, 0.04)"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <TrendingUp size={16} color="#22C55E" />
                  <span style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                    Monthly Income
                  </span>
                </div>
                <span
                  className="font-numeric"
                  style={{
                    fontSize: "1.05rem",
                    fontWeight: 700,
                    color: "#22C55E",
                    fontVariantNumeric: "tabular-nums"
                  }}
                >
                  ₹{financialData.monthlyIncome.toLocaleString("en-IN")}
                </span>
              </div>

              {/* Monthly Expenses */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "12px 16px",
                  background: "rgba(255, 255, 255, 0.02)",
                  borderRadius: "12px",
                  border: "1px solid rgba(255, 255, 255, 0.04)"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <TrendingDown size={16} color="#EF4444" />
                  <span style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                    Monthly Expenses
                  </span>
                </div>
                <span
                  className="font-numeric"
                  style={{
                    fontSize: "1.05rem",
                    fontWeight: 700,
                    color: "#EF4444",
                    fontVariantNumeric: "tabular-nums"
                  }}
                >
                  ₹{financialData.monthlyExpenses.toLocaleString("en-IN")}
                </span>
              </div>

              {/* Available */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "12px 16px",
                  background: "rgba(223, 167, 82, 0.06)",
                  borderRadius: "12px",
                  border: "1px solid rgba(223, 167, 82, 0.2)"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <PiggyBank size={16} color="var(--primary-gold)" />
                  <span style={{ fontSize: "0.9rem", color: "#FFFFFF", fontWeight: 600 }}>
                    Available
                  </span>
                </div>
                <span
                  className="font-numeric"
                  style={{
                    fontSize: "1.1rem",
                    fontWeight: 800,
                    color: "var(--primary-gold)",
                    fontVariantNumeric: "tabular-nums"
                  }}
                >
                  ₹{financialData.available.toLocaleString("en-IN")}
                </span>
              </div>

              {/* Savings Rate */}
              <div
                style={{
                  padding: "14px 16px",
                  background: "rgba(255, 255, 255, 0.02)",
                  borderRadius: "12px",
                  border: "1px solid rgba(255, 255, 255, 0.04)"
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "8px"
                  }}
                >
                  <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                    Savings Rate
                  </span>
                  <span
                    className="font-numeric"
                    style={{
                      fontSize: "0.92rem",
                      fontWeight: 700,
                      color: "#22C55E",
                      fontVariantNumeric: "tabular-nums"
                    }}
                  >
                    {financialData.savingsRate}%
                  </span>
                </div>
                <div
                  style={{
                    width: "100%",
                    height: "6px",
                    background: "rgba(255, 255, 255, 0.08)",
                    borderRadius: "4px",
                    overflow: "hidden"
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(0, financialData.savingsRate))}%`,
                      height: "100%",
                      background: "linear-gradient(90deg, #22C55E, #10B981)",
                      borderRadius: "4px",
                      transition: "width 0.5s ease"
                    }}
                  />
                </div>
              </div>
            </div>
          </div>


        </div>
      </div>
    </div>
  );
}