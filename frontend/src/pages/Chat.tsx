import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import ChatWindow from "../components/ChatWindow";
import Navbar from "../components/Navbar";
import Sidebar from "../components/Sidebar";
import api, { API_BASE_URL, getApiErrorMessage } from "../services/api";
import type { Conversation, DocumentItem, Message, StreamEvent } from "../types";

export default function Chat() {
  const [searchParams] = useSearchParams();
  const initialDocParam = Number(searchParams.get("document"));

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<number[]>(() =>
    Number.isInteger(initialDocParam) && initialDocParam > 0
      ? [initialDocParam]
      : []
  );
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<
    number | null
  >(null);

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const abortControllerRef = useRef<AbortController | null>(null);

  const loadConversations = useCallback(async () => {
    const response = await api.get<Conversation[]>("/chat/conversations");
    setConversations(response.data);
  }, []);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      api.get<DocumentItem[]>("/documents/"),
      api.get<Conversation[]>("/chat/conversations"),
    ])
      .then(([docsRes, convsRes]) => {
        if (cancelled) return;
        setDocuments(docsRes.data);
        setConversations(convsRes.data);

        const readyIds = new Set(
          docsRes.data.filter((d) => d.status === "ready").map((d) => d.id)
        );
        setSelectedDocumentIds((prev) => {
          const valid = prev.filter((id) => readyIds.has(id));
          if (valid.length > 0) return valid;
          const firstReady = docsRes.data.find((d) => d.status === "ready");
          return firstReady ? [firstReady.id] : [];
        });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, "Unable to load chat workspace."));
        }
      });

    return () => {
      cancelled = true;
      abortControllerRef.current?.abort();
    };
  }, []);

  function toggleDocument(documentId: number) {
    setSelectedDocumentIds((prev) =>
      prev.includes(documentId)
        ? prev.filter((id) => id !== documentId)
        : [...prev, documentId]
    );
  }

  function handleNewChat() {
    abortControllerRef.current?.abort();
    setActiveConversationId(null);
    setMessages([]);
    setError("");
    setQuestion("");
  }

  async function handleSelectConversation(conversationId: number) {
    abortControllerRef.current?.abort();
    setError("");
    setLoading(false);
    try {
      const response = await api.get<Message[]>(
        `/chat/conversations/${conversationId}/messages`
      );
      setActiveConversationId(conversationId);
      setMessages(response.data);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Unable to load conversation history."));
    }
  }

  async function handleDeleteConversation(conversationId: number) {
    try {
      await api.delete(`/chat/conversations/${conversationId}`);
      setConversations((prev) =>
        prev.filter((item) => item.id !== conversationId)
      );
      if (activeConversationId === conversationId) {
        handleNewChat();
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Unable to delete conversation."));
    }
  }

  function handleStop() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setLoading(false);
  }

  async function sendMessage(overrideQuestion?: string) {
    const rawQuestion = overrideQuestion ?? question;
    const currentQuestion = rawQuestion.trim();
    if (!currentQuestion || loading) return;

    if (selectedDocumentIds.length === 0) {
      setError("Select at least one processed document before asking.");
      return;
    }

    const token = localStorage.getItem("access_token");
    if (!token) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setMessages((previous) => [
      ...previous,
      { role: "user", content: currentQuestion },
      { role: "assistant", content: "" },
    ]);
    setQuestion("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/chat/ask`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          question: currentQuestion,
          document_ids: selectedDocumentIds,
          conversation_id: activeConversationId,
        }),
      });

      if (response.status === 401) {
        localStorage.removeItem("access_token");
        window.location.assign("/login");
        return;
      }

      if (!response.ok) {
        const errorData = (await response.json().catch(() => ({}))) as {
          detail?: string;
        };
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
      let createdNewConversation = false;

      function updateAssistant(update: Partial<Message>) {
        setMessages((previous) => {
          const updated = [...previous];
          const lastIndex = updated.length - 1;
          if (lastIndex >= 0 && updated[lastIndex].role === "assistant") {
            updated[lastIndex] = { ...updated[lastIndex], ...update };
          }
          return updated;
        });
      }

      function processEvent(line: string) {
        if (!line.trim()) return;
        const event = JSON.parse(line) as StreamEvent;

        switch (event.type) {
          case "conversation":
            if (
              typeof event.conversation_id === "number" &&
              event.conversation_id !== activeConversationId
            ) {
              setActiveConversationId(event.conversation_id);
              createdNewConversation = true;
            }
            break;

          case "sources":
            updateAssistant({ sources: event.sources || [] });
            break;

          case "token":
            setMessages((previous) => {
              const updated = [...previous];
              const lastIndex = updated.length - 1;
              if (lastIndex >= 0 && updated[lastIndex].role === "assistant") {
                updated[lastIndex] = {
                  ...updated[lastIndex],
                  content: updated[lastIndex].content + (event.content || ""),
                };
              }
              return updated;
            });
            break;

          case "done":
            break;

          case "error":
            throw new Error(event.message || "AI generation failed.");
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

      if (createdNewConversation) {
        await loadConversations();
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }

      const message = getApiErrorMessage(err, "Unable to generate answer.");
      setError(message);
      setMessages((previous) => {
        const updated = [...previous];
        const lastIndex = updated.length - 1;
        if (lastIndex >= 0 && updated[lastIndex].role === "assistant") {
          updated[lastIndex] = {
            ...updated[lastIndex],
            content: updated[lastIndex].content
              ? `${updated[lastIndex].content}\n\nError: ${message}`
              : `Error: ${message}`,
          };
        }
        return updated;
      });
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setLoading(false);
    }
  }

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-white">
      <Navbar />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <Sidebar
          documents={documents}
          selectedDocumentIds={selectedDocumentIds}
          conversations={conversations}
          activeConversationId={activeConversationId}
          onToggleDocument={toggleDocument}
          onSelectConversation={handleSelectConversation}
          onDeleteConversation={handleDeleteConversation}
          onNewChat={handleNewChat}
        />

        <ChatWindow
          messages={messages}
          question={question}
          loading={loading}
          error={error}
          selectedDocumentCount={selectedDocumentIds.length}
          onQuestionChange={setQuestion}
          onSend={sendMessage}
          onStop={handleStop}
        />
      </div>
    </div>
  );
}
