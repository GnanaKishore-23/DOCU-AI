import { FileText, LogOut, MessageSquare, Sparkles } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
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
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-900/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4">
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="flex items-center gap-3 text-left"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white shadow-lg shadow-blue-600/20">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight text-white">
              DOCU AI
            </h1>
            <p className="text-xs text-slate-400">
              Intelligent Document Assistant
            </p>
          </div>
        </button>

        <nav className="flex items-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
              isDashboard
                ? "bg-blue-600/15 text-blue-400"
                : "text-slate-300 hover:bg-slate-800 hover:text-white"
            }`}
          >
            <FileText className="h-4 w-4" />
            <span className="hidden sm:inline">Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/chat")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
              isChat
                ? "bg-blue-600/15 text-blue-400"
                : "text-slate-300 hover:bg-slate-800 hover:text-white"
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            <span className="hidden sm:inline">AI Chat</span>
          </button>

          {user && (
            <span className="hidden max-w-[180px] truncate border-l border-slate-700 pl-4 text-xs text-slate-400 md:inline">
              {user.full_name}
            </span>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600/90 px-3 py-2 text-sm font-medium text-white transition hover:bg-red-600"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </nav>
      </div>
    </header>
  );
}