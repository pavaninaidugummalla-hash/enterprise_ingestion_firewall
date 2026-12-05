import { createContext, useEffect, useState } from "react";
import { Braces, House, MessageCircle, ShieldCheck } from "lucide-react";
import { NavLink, Route, Routes } from "react-router-dom";
import { api } from "./lib/api.js";
import Dashboard from "./pages/Dashboard.jsx";
import Chat from "./pages/Chat.jsx";

export const BackendContext = createContext({ health: null, online: false });

export default function App() {
  const [health, setHealth] = useState(null);
  const [online, setOnline] = useState(false);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const result = await api.health();
        if (active) {
          setHealth(result);
          setOnline(result.status === "ok");
        }
      } catch {
        if (active) setOnline(false);
      }
    };

    check();
    const intervalId = window.setInterval(check, 15_000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, []);

  return (
    <BackendContext.Provider value={{ health, online }}>
      <div className="app-shell">
        <header className="site-header">
          <NavLink className="brand" to="/" aria-label="Enterprise Ingestion Firewall home">
            <span className="brand-mark"><ShieldCheck size={19} /></span>
            <span className="brand-copy">
              <strong>Enterprise Ingestion Firewall</strong>
              <small>AI Assistant Dashboard</small>
            </span>
          </NavLink>

          <div className="header-actions">
            <span className={`backend-chip ${online ? "is-online" : "is-offline"}`}>
              <span className="status-dot" />
              {online ? health?.model || "Backend online" : "Backend offline"}
            </span>
            <span className="profile-mark" aria-label="Enterprise workspace">EI</span>
          </div>
        </header>

        <main className="app-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/chat/:sessionId" element={<Chat />} />
          </Routes>
        </main>

        <nav className="bottom-nav" aria-label="Main navigation">
          <NavLink to="/" end className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}>
            <House size={19} /><span>Dashboard</span>
          </NavLink>
          <NavLink to="/chat" className={({ isActive }) => isActive ? "nav-item active" : "nav-item"}>
            <MessageCircle size={19} /><span>Chat</span>
          </NavLink>
          <a className="nav-item" href="/docs" target="_blank" rel="noreferrer">
            <Braces size={19} /><span>API Docs</span>
          </a>
        </nav>
      </div>
    </BackendContext.Provider>
  );
}
