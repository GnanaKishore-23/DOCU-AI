import { FileText, LogOut, MessageSquare } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import Logo from "./Logo";
import { useAuth } from "../context/useAuth";

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  function handleLogout() {
    logout();
    navigate("/login");
  }

  const isDashboard = location.pathname === "/dashboard";
  const isChat = location.pathname === "/chat";

  return (
    <header className="sticky top-0 z-20 border-b border-ink/20 bg-[#dde3ed]/90 shadow-[0_1px_0_#fff] backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="flex items-center gap-3 text-left"
        >
          <Logo />
          <div className="hidden min-[420px]:block">
            <h1 className="text-base leading-tight text-ink">
              DOCU AI
            </h1>
            <p className="text-xs text-graphite">
              Intelligent Document Assistant
            </p>
          </div>
        </button>

        <nav className="flex items-center gap-2 sm:gap-4">
          <button
            type="button"
            aria-label="Dashboard"
            onClick={() => navigate("/dashboard")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
              isDashboard
                ? "bg-ink text-glow shadow-inner"
                : "text-graphite hover:bg-white/70 hover:text-ink"
            }`}
          >
            <FileText className="h-4 w-4" />
            <span className="hidden sm:inline">Dashboard</span>
          </button>

          <button
            type="button"
            aria-label="AI Chat"
            onClick={() => navigate("/chat")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
              isChat
                ? "bg-ink text-glow shadow-inner"
                : "text-graphite hover:bg-white/70 hover:text-ink"
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            <span className="hidden sm:inline">AI Chat</span>
          </button>

          {user && (
            <span className="hidden max-w-[180px] truncate border-l border-ink/20 pl-4 text-xs text-graphite md:inline">
              {user.full_name}
            </span>
          )}

          <button
            type="button"
            aria-label="Logout"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 key mb-1 rounded-lg px-3 py-1.5 text-sm font-bold"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </nav>
      </div>
    </header>
  );
}