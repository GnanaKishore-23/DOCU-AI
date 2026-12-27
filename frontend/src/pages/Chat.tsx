
import { useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import api from "../services/api";

interface Source {
  document_id: number;
  filename: string;
  page: number;
  content: string;
  location_type?: string;
  location_label?: string;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
}

interface StreamEvent {
  type: "sources" | "token" | "done" | "error";
  content?: string;
  sources?: Source[];
  message?: string;
}

export default function Chat() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const documentId = Number(searchParams.get("document"));

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function sendMessage() {
    if (!question.trim() || loading) return;

    if (!Number.isInteger(documentId) || documentId <= 0) {
      setError("No valid document selected. Return to the dashboard.");
      return;
    }

    const currentQuestion = question.trim();

    setMessages((previous) => [
      ...previous,
      { role: "user", content: currentQuestion },
      { role: "assistant", content: "" }
    ]);

    setQuestion("");
    setError("");
    setLoading(true);

    try {
      const token = localStorage.getItem("access_token");

      if (!token) {
        throw new Error("Your session has expired. Please log in again.");
      }

      const response = await fetch(
        `${api.defaults.baseURL}/chat/ask`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            question: currentQuestion,
            document_ids: [documentId]
          })
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));

        throw new Error(
          errorData.detail || `Request failed: ${response.status}`
        );
      }

      if (!response.body) {
        throw new Error("Streaming response is unavailable.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      let buffer = "";
      let receivedDone = false;

      function updateAssistant(update: Partial<Message>) {
        setMessages((previous) => {
          const updated = [...previous];
          const lastIndex = updated.length - 1;

          if (
            lastIndex >= 0 &&
            updated[lastIndex].role === "assistant"
          ) {
            updated[lastIndex] = {
              ...updated[lastIndex],
              ...update
            };
          }

          return updated;
        });
      }

      function processEvent(line: string) {
        if (!line.trim()) return;

        const event = JSON.parse(line) as StreamEvent;

        switch (event.type) {
          case "sources":
            updateAssistant({
              sources: event.sources || []
            });
            break;

          case "token":
            setMessages((previous) => {
              const updated = [...previous];
              const lastIndex = updated.length - 1;

              if (
                lastIndex >= 0 &&
                updated[lastIndex].role === "assistant"
              ) {
                updated[lastIndex] = {
                  ...updated[lastIndex],
                  content:
                    updated[lastIndex].content +
                    (event.content || "")
                };
              }

              return updated;
            });
            break;

          case "done":
            receivedDone = true;
            break;

          case "error":
            throw new Error(
              event.message || "AI generation failed."
            );
        }
      }

      while (true) {
        const { value, done } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          processEvent(line);
        }
      }

      buffer += decoder.decode();

      if (buffer.trim()) {
        processEvent(buffer);
      }

      if (!receivedDone) {
        console.warn("Stream ended without a done event.");
      }

    } catch (err) {
      console.error("Chat streaming error:", err);

      const message =
        err instanceof Error
          ? err.message
          : "Unable to generate answer.";

      setError(message);

      setMessages((previous) => {
        const updated = [...previous];
        const lastIndex = updated.length - 1;

        if (
          lastIndex >= 0 &&
          updated[lastIndex].role === "assistant"
        ) {
          updated[lastIndex] = {
            ...updated[lastIndex],
            content: updated[lastIndex].content
              ? updated[lastIndex].content +
                `\n\nError: ${message}`
              : `Error: ${message}`
          };
        }

        return updated;
      });

    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">

      <header className="p-5 border-b border-slate-800 flex justify-between items-center">

        <div>
          <h1 className="text-xl font-bold">
            DOCU AI Assistant
          </h1>

          <p className="text-xs text-slate-400">
            Ask questions about your documents
          </p>
        </div>

        <button
          onClick={() => navigate("/dashboard")}
          className="text-blue-400 hover:text-blue-300"
        >
          Back to Dashboard
        </button>

      </header>

      <main className="flex-1 p-6 space-y-5 overflow-y-auto">

        {messages.length === 0 && (
          <div className="text-center mt-20">
            <h2 className="text-2xl font-semibold">
              Welcome to DOCU AI
            </h2>

            <p className="text-slate-400 mt-3">
              Ask anything about your selected document.
            </p>
          </div>
        )}

        {messages.map((message, index) => (

          <div key={index}>

            <div
              className={`max-w-3xl p-4 rounded-xl ${
                message.role === "user"
                  ? "bg-blue-700 ml-auto"
                  : "bg-slate-800"
              }`}
            >

              <p className="whitespace-pre-wrap">
                {message.content ||
                  (loading &&
                  message.role === "assistant"
                    ? "Preparing answer..."
                    : "")}

                {loading &&
                  message.role === "assistant" &&
                  index === messages.length - 1 &&
                  message.content && (
                    <span className="inline-block animate-pulse ml-1">
                      ▍
                    </span>
                  )}
              </p>

            </div>

            {message.sources?.length ? (
              <div className="max-w-3xl mt-3 ml-2">

                <p className="text-xs font-semibold text-slate-400 mb-2">
                  SOURCES
                </p>

                {message.sources.map((source, i) => (

                  <div
                    key={`${source.document_id}-${i}`}
                    className="text-sm text-blue-400 mb-1"
                  >
                    {i + 1}. {source.filename} —{" "}
                    {source.location_label ||
                      `Page ${source.page}`}
                  </div>

                ))}

              </div>
            ) : null}

          </div>

        ))}

        {error && (
          <p className="text-red-400">{error}</p>
        )}

      </main>

      <footer className="p-5 border-t border-slate-800">

        <div className="max-w-4xl mx-auto flex gap-3">

          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey
              ) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Ask something about your documents..."
            disabled={loading}
            className="flex-1 bg-slate-800 rounded-lg p-4
              disabled:opacity-60"
          />

          <button
            onClick={sendMessage}
            disabled={loading || !question.trim()}
            className="bg-blue-600 hover:bg-blue-700
              px-6 rounded-lg disabled:opacity-50"
          >
            {loading ? "Generating..." : "Send"}
          </button>

        </div>

      </footer>

    </div>
  );
}
