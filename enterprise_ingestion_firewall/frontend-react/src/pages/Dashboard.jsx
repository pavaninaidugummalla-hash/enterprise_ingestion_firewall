import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArrowRight,
  Bot,
  Check,
  Clock3,
  Database,
  FileText,
  MessageSquare,
  MoreVertical,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Undo2,
  X,
  Pencil,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { BackendContext } from "../App.jsx";
import { api } from "../lib/api.js";
import { formatTime, getConversationGroup, greetingForNow } from "../lib/time.js";

const starters = [
  {
    category: "Payments",
    prompt: "My payment was deducted twice. What should I do?",
    icon: Database,
    tone: "violet",
  },
  {
    category: "Orders",
    prompt: "I want to check my order status.",
    icon: ArrowRight,
    tone: "blue",
  },
  {
    category: "Account",
    prompt: "How can I reset my password?",
    icon: Shield,
    tone: "green",
  },
  {
    category: "Refunds",
    prompt: "What are your refund policies?",
    icon: FileText,
    tone: "amber",
  },
];

const groupOrder = ["Today", "Yesterday", "Last 7 days", "Earlier"];

function SessionCard({ session, archived, onOpen, onOptions, onRestore }) {
  const updatedAt = session.updated_at || session.archived_at;
  return (
    <article className="session-card">
      <button className="session-open" type="button" onClick={onOpen} disabled={archived}>
        <span className="session-icon"><MessageSquare size={18} /></span>
        <span className="session-body">
          <span className="session-title-row">
            <strong>{session.title || "New conversation"}</strong>
            <time>{formatTime(updatedAt)}</time>
          </span>
          <span className="session-preview">{session.preview || (archived ? "Archived conversation" : "No messages yet")}</span>
          <span className="session-meta">
            <span className="session-tag">{archived ? "Archived" : "Conversation"}</span>
            {updatedAt && <span>{getConversationGroup(updatedAt)}</span>}
          </span>
        </span>
      </button>
      {archived ? (
        <button
          className="icon-button session-menu"
          type="button"
          onClick={onRestore}
          aria-label={`Restore ${session.title || "conversation"}`}
          title="Restore conversation"
        >
          <Undo2 size={17} />
        </button>
      ) : (
        <button
          className="icon-button session-menu"
          type="button"
          onClick={onOptions}
          aria-label={`Options for ${session.title || "conversation"}`}
          title="Conversation options"
        >
          <MoreVertical size={18} />
        </button>
      )}
    </article>
  );
}

export default function Dashboard() {
  const { health, online } = useContext(BackendContext);
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [archived, setArchived] = useState([]);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState(null);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [saving, setSaving] = useState(false);

  const refreshConversations = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [activeResult, archivedResult] = await Promise.all([
        api.conversations(),
        api.archivedConversations(),
      ]);
      setConversations(activeResult.items || []);
      setArchived(archivedResult.items || []);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshConversations();
  }, [refreshConversations]);

  const visibleSessions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return (showArchived ? archived : conversations).filter((session) =>
      `${session.title || ""} ${session.preview || ""}`.toLocaleLowerCase().includes(query),
    );
  }, [archived, conversations, search, showArchived]);

  const groupedSessions = useMemo(() => {
    const groups = new Map(groupOrder.map((group) => [group, []]));
    for (const session of visibleSessions) {
      const time = showArchived ? session.archived_at : session.updated_at;
      const group = getConversationGroup(time);
      groups.get(group).push(session);
    }
    return groupOrder
      .map((label) => ({ label, items: groups.get(label) }))
      .filter((group) => group.items.length > 0);
  }, [showArchived, visibleSessions]);

  const startNewChat = useCallback((initialPrompt = "") => {
    navigate("/chat", {
      state: { draftKey: Date.now(), initialPrompt },
    });
  }, [navigate]);

  useEffect(() => {
    function handleShortcut(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        startNewChat();
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [startNewChat]);

  async function handleRename(event) {
    event.preventDefault();
    if (!selected || !renameValue.trim()) return;
    setSaving(true);
    setError("");
    try {
      await api.rename(selected.session_id, renameValue.trim());
      await refreshConversations();
      setNotice("Conversation renamed");
      setRenameOpen(false);
      setSelected(null);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive() {
    if (!selected) return;
    setSaving(true);
    setError("");
    try {
      await api.archive(selected.session_id);
      await refreshConversations();
      setNotice("Conversation archived");
      setSelected(null);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!selected || !window.confirm(`Permanently delete "${selected.title}"?`)) return;
    setSaving(true);
    setError("");
    try {
      await api.remove(selected.session_id);
      await refreshConversations();
      setNotice("Conversation deleted");
      setSelected(null);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleRestore(session) {
    setError("");
    try {
      await api.restore(session.session_id);
      await refreshConversations();
      setNotice("Conversation restored");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <div className="dashboard-page">
      <section className="welcome-panel">
        <div className="ambient ambient-violet" />
        <div className="ambient ambient-blue" />
        <div className="welcome-copy">
          <div className="eyebrow"><Sparkles size={15} /> Workspace ready</div>
          <h1>{greetingForNow()}, welcome back</h1>
          <p>Analyze a customer message or pick up a recent conversation.</p>
        </div>
        <div className={`service-pill ${online ? "is-online" : "is-offline"}`}>
          <span className="status-dot" />
          {online ? "AI service online" : "AI service unavailable"}
        </div>
      </section>

      <section className="telemetry-strip" aria-label="Workspace status">
        <div className="stat-item">
          <MessageSquare size={17} />
          <span><strong>{conversations.length}</strong><small>Active chats</small></span>
        </div>
        <div className="stat-item">
          <Sparkles size={17} />
          <span><strong>6</strong><small>Intent categories</small></span>
        </div>
        <div className="stat-item">
          <Database size={17} />
          <span><strong>{health?.database || "Checking"}</strong><small>Database</small></span>
        </div>
        <div className="stat-item model-stat">
          <Bot size={17} />
          <span><strong>{health?.model || "Checking"}</strong><small>AI model</small></span>
        </div>
      </section>

      <button className="new-conversation" type="button" onClick={() => startNewChat()}>
        <span className="new-conversation-label"><Plus size={19} /> New Conversation</span>
        <span className="shortcut"><kbd>Ctrl</kbd><kbd>K</kbd></span>
      </button>

      <section className="starter-section">
        <div className="section-heading">
          <div><Sparkles size={16} /><h2>Starter prompts</h2></div>
          <span>Choose a prompt to begin</span>
        </div>
        <div className="starter-grid">
          {starters.map(({ category, prompt, icon: Icon, tone }) => (
            <button
              className="starter-card"
              type="button"
              key={prompt}
              onClick={() => startNewChat(prompt)}
            >
              <span className={`starter-category ${tone}`}><Icon size={13} />{category}</span>
              <span className="starter-prompt">{prompt}</span>
              <ArrowRight className="starter-arrow" size={16} />
            </button>
          ))}
        </div>
      </section>

      <section className="sessions-section">
        <div className="sessions-heading">
          <div>
            <span className="eyebrow"><Clock3 size={14} /> Your workspace</span>
            <h2>{showArchived ? "Archived conversations" : "Recent conversations"}</h2>
          </div>
          <button
            className={`text-button ${showArchived ? "selected" : ""}`}
            type="button"
            onClick={() => setShowArchived((value) => !value)}
          >
            {showArchived ? "Show active" : "View archived"}
          </button>
        </div>

        <div className="search-control">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search conversations..."
            aria-label="Search conversations"
          />
          {search && (
            <button type="button" className="clear-search" onClick={() => setSearch("")} aria-label="Clear search">
              <X size={15} />
            </button>
          )}
        </div>

        {error && <p className="inline-alert" role="alert">{error}</p>}
        {loading ? (
          <div className="empty-sessions"><span className="spinner" /> Loading conversations...</div>
        ) : groupedSessions.length ? (
          <div className="session-groups">
            {groupedSessions.map(({ label, items }) => (
              <section className="session-group" key={label}>
                <div className="group-heading"><span>{label}</span><span>{items.length}</span></div>
                <div className="session-list">
                  {items.map((session) => (
                    <SessionCard
                      key={session.session_id}
                      session={session}
                      archived={showArchived}
                      onOpen={() => navigate(`/chat/${session.session_id}`)}
                      onOptions={() => {
                        setSelected(session);
                        setRenameValue(session.title || "");
                      }}
                      onRestore={() => handleRestore(session)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="empty-sessions">
            <span className="empty-icon"><MessageSquare size={21} /></span>
            <strong>{search ? "No matching conversations" : showArchived ? "No archived conversations" : "No conversations yet"}</strong>
            <span>{search ? "Try a different search." : "Start with a prompt above or create a new conversation."}</span>
          </div>
        )}
      </section>

      {notice && <div className="toast" role="status"><Check size={16} />{notice}</div>}

      {selected && !renameOpen && (
        <div className="sheet-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) setSelected(null);
        }}>
          <section className="action-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
            <div className="sheet-handle" />
            <div className="sheet-title-row">
              <div><span className="eyebrow">Conversation options</span><h2 id="sheet-title">{selected.title}</h2></div>
              <button className="icon-button" type="button" onClick={() => setSelected(null)} aria-label="Close options"><X size={18} /></button>
            </div>
            <button className="sheet-action" type="button" onClick={() => setRenameOpen(true)} disabled={saving}>
              <Pencil size={18} /> Rename conversation
            </button>
            <button className="sheet-action" type="button" onClick={handleArchive} disabled={saving}>
              <Archive size={18} /> Archive conversation
            </button>
            <button className="sheet-action danger" type="button" onClick={handleDelete} disabled={saving}>
              <Trash2 size={18} /> Delete conversation
            </button>
          </section>
        </div>
      )}

      {selected && renameOpen && (
        <div className="sheet-backdrop">
          <form className="rename-dialog" role="dialog" aria-modal="true" onSubmit={handleRename}>
            <div className="sheet-title-row">
              <div><span className="eyebrow">Conversation</span><h2>Rename chat</h2></div>
              <button className="icon-button" type="button" onClick={() => setRenameOpen(false)} aria-label="Close rename form"><X size={18} /></button>
            </div>
            <label htmlFor="rename-title">Title</label>
            <input id="rename-title" value={renameValue} maxLength={100} onChange={(event) => setRenameValue(event.target.value)} autoFocus />
            <div className="dialog-actions">
              <button className="secondary-button" type="button" onClick={() => setRenameOpen(false)}>Cancel</button>
              <button className="primary-button" type="submit" disabled={saving || !renameValue.trim()}>{saving ? "Saving..." : "Save title"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
