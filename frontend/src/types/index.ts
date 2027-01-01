export interface User {
  id: number;
  full_name: string;
  email: string;
  created_at?: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
}

export interface DocumentItem {
  id: number;
  filename: string;
  pages: number;
  status: "uploaded" | "processing" | "ready" | "failed" | string;
  created_at?: string;
}

export interface Source {
  document_id: number;
  filename: string;
  page: number;
  content: string;
  location_type?: string;
  location_label?: string;
  distance?: number | null;
}

export interface Message {
  id?: number;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  created_at?: string;
}

export interface Conversation {
  id: number;
  title: string;
  created_at?: string;
}

export interface StreamEvent {
  type: "conversation" | "sources" | "token" | "done" | "error";
  conversation_id?: number;
  content?: string;
  sources?: Source[];
  message?: string;
}
