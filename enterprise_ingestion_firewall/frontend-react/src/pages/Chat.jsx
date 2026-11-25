import { useContext, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bot,
  Check,
  CircleStop,
  Copy,
  MessageCircle,
  Send,
  Sparkles,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { BackendContext } from "../App.jsx";
import { api } from "../lib/api.js";

const promptSuggestions = [
  "Where is my order?",
  "My payment was deducted twice.",
  "What is your refund policy?",
];

function IntentDetails({ result }) {
  if (!result) return null;
  const rows = [
    ["Intent", result.intent],
    ["Risk profile", result.risk_profile],
    ["Priority", result.priority],
    ["Requires action", result.requires_action ? "Yes" : "No"],
    ["Summary", result.summary],
  ];

  return (
    <details className="intent-card">
      <summary><Sparkles size={15} /> Detected intent</summary>
      <dl>
        {rows.map(([label, value]) => (
          <div className="intent-row" key={label}>
            <dt>{label}</dt><dd>{value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function Message({ item }) {
  const isUser = item.role === "user";
  return (
    <article className={`message-row ${isUser ? "from-user" : "from-assistant"}`}>
      {!isUser && <span className="message-avatar"><Bot size={17} /></span>}
      <div className="message-content">
        {!isUser && <span className="message-author">AI Assistant</span>}
        <div className={`message-bubble ${isUser ? "user-bubble" : "assistant-bubble"} ${item.error ? "has-error" : ""}`}>
          {item.pending ? (
            <span className="thinking"><span /><span /><span /> Thinking</span>
          ) : isUser ? (
            <p>{item.content}</p>
          ) : (
            <div className="markdown-answer">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{item.content || ""}</ReactMarkdown>
            </div>
          )}
        </div>
        {!isUser && <IntentDetails result={item.analysis} />}
      </div>
    </article>
  );
}

export default function Chat() {
  const { sessionId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { health, online } = useContext(BackendContext);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(Boolean(sessionId));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    let active = true;
    setError("");

    if (!sessionId) {
      setMessages([]);
      setLoading(false);
      setDraft(location.state?.initialPrompt || "");
      return () => { active = false; };
    }

    setLoading(true);
    api.messages(sessionId)
      .then((result) => {
        if (active) {
          setMessages((result.items || []).map((item, index) => ({
            id: `${sessionId}-${index}`,
            role: item.role,
            content: item.content,
          })));
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [location.key, location.state, sessionId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function sendMessage(event) {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    const userId = `user-${Date.now()}`;
    const assistantId = `assistant-${Date.now()}`;
    setDraft("");
    setError("");
    setSending(true);
    setMessages((current) => [
      ...current,
      { id: userId, role: "user", content: text },
      { id: assistantId, role: "assistant", content: "", pending: true },
    ]);

    try {
      const result = await api.analyze(text, sessionId);
      setMessages((current) => current.map((item) =>
        item.id === assistantId
          ? {
              ...item,
              content: result.response_markdown,
              analysis: {
                intent: result.intent,
                risk_profile: result.risk_profile,
                priority: result.priority,
                requires_action: result.requires_action,
                summary: result.summary,
              },
              pending: false,
            }
          : item,
      ));

      if (!sessionId) {
        navigate(`/chat/${result.session_id}`, { replace: true, state: null });
      }
    } catch (requestError) {
      setMessages((current) => current.map((item) =>
        item.id === assistantId
          ? { ...item, content: requestError.message, pending: false, error: true }
          : item,
      ));
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }

  async function copyConversationLink() {
    await navigator.clipboard.writeText(window.location.href);
    setError("Conversation link copied");
    window.setTimeout(() => setError(""), 2500);
  }

  function exportConversation() {
    const text = messages.map((item) =>
      `${item.role === "user" ? "You" : "AI Assistant"}\n${item.content}`,
    ).join("\n\n");
    const blob = new Blob([text], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `conversation-${sessionId || "new"}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="chat-page">
      <header className="chat-page-header">
        <Link className="back-link" to="/"><ArrowLeft size={17} /> Dashboard</Link>
        <div className="chat-page-title">
          <span className="chat-title-icon"><MessageCircle size={17} /></span>
          <span><strong>{sessionId ? "Conversation" : "New conversation"}</strong><small>{sessionId ? `ID ${sessionId.slice(0, 8)}` : "Your messages are saved to this workspace"}</small></span>
        </div>
        <div className="chat-header-actions">
          {sessionId && <button className="icon-button" type="button" onClick={copyConversationLink} aria-label="Copy conversation link"><Copy size={17} /></button>}
          {messages.length > 0 && <button className="export-button" type="button" onClick={exportConversation}>Export chat</button>}
          <span className={`model-chip ${online ? "is-online" : "is-offline"}`} title={online ? "Backend connected" : "Backend unavailable"}>
            <span className="status-dot" />{health?.model || (online ? "AI online" : "Offline")}
          </span>
        </div>
      </header>

      <section className={`chat-transcript ${messages.length ? "has-messages" : ""}`} aria-live="polite">
        {loading ? (
          <div className="chat-state"><span className="spinner" /> Loading conversation...</div>
        ) : error && messages.length === 0 ? (
          <div className="chat-state error-state">{error}</div>
        ) : messages.length === 0 ? (
          <div className="chat-empty-state">
            <span className="welcome-orb"><Sparkles size={25} /></span>
            <span className="eyebrow">Customer support assistant</span>
            <h1>How can I assist you today?</h1>
            <p>Ask a question to classify its intent and get a helpful response.</p>
            <div className="chat-starters">
              {promptSuggestions.map((prompt) => (
                <button key={prompt} type="button" onClick={() => setDraft(prompt)}>{prompt}<ArrowLeft className="starter-reply-icon" size={15} /></button>
              ))}
            </div>
          </div>
        ) : (
          <div className="message-list">
            {messages.map((item) => <Message key={item.id} item={item} />)}
            <div ref={bottomRef} />
          </div>
        )}
      </section>

      {error && messages.length > 0 && <p className="chat-notice" role="status">{error}</p>}

      <form className="chat-composer" onSubmit={sendMessage}>
        <textarea
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              sendMessage();
            }
          }}
          placeholder="Ask a question..."
          aria-label="Message"
          rows={1}
          maxLength={5000}
          disabled={sending || loading}
        />
        <button className="send-button" type="submit" disabled={!draft.trim() || sending || loading} aria-label="Send message">
          {sending ? <CircleStop size={18} /> : <Send size={18} />}
        </button>
        <span className="composer-caption">Enter to send · Shift+Enter for a new line</span>
      </form>

      {error === "Conversation link copied" && <div className="toast"><Check size={16} />{error}</div>}
    </div>
  );
}
