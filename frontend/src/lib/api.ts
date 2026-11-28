import type {
  User,
  Workspace,
  DocumentItem,
  ConversationItem,
  MessageItem,
  EvalRun,
  LogEntry,
  SystemStats
} from './types';

const API_BASE = import.meta.env.VITE_API_URL || (typeof window !== 'undefined' && window.location.port === '5173' ? 'http://localhost:8000/api' : '/api');

class ApiClient {
  private getHeaders(workspaceId?: string): HeadersInit {
    const token = localStorage.getItem('groundwork_token');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    if (workspaceId) {
      headers['X-Workspace-Id'] = workspaceId;
    }
    return headers;
  }

  // --- Token Refresh & Authenticated Fetch Interceptor (P3-01) ---
  async refreshToken(): Promise<string | null> {
    const refreshToken = localStorage.getItem('groundwork_refresh_token');
    if (!refreshToken) return null;

    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) {
        localStorage.removeItem('groundwork_token');
        localStorage.removeItem('groundwork_refresh_token');
        return null;
      }
      const data = await res.json();
      if (data.access_token) {
        localStorage.setItem('groundwork_token', data.access_token);
      }
      if (data.refresh_token) {
        localStorage.setItem('groundwork_refresh_token', data.refresh_token);
      }
      return data.access_token;
    } catch {
      return null;
    }
  }

  private async fetchWithAuth(url: string, init: RequestInit = {}, workspaceId?: string): Promise<Response> {
    const headers = new Headers(init.headers || {});
    if (!headers.has('Content-Type') && !(init.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }
    const token = localStorage.getItem('groundwork_token');
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (workspaceId && !headers.has('X-Workspace-Id')) {
      headers.set('X-Workspace-Id', workspaceId);
    }
    init.headers = headers;

    let res = await fetch(url, init);

    // Auto-retry once on 401 using the refresh token
    if (res.status === 401 && localStorage.getItem('groundwork_refresh_token')) {
      const newToken = await this.refreshToken();
      if (newToken) {
        const retryHeaders = new Headers(init.headers);
        retryHeaders.set('Authorization', `Bearer ${newToken}`);
        init.headers = retryHeaders;
        res = await fetch(url, init);
      }
    }
    return res;
  }

  // --- Auth ---
  async login(email: string, password: string): Promise<{ access_token: string; refresh_token: string; user: User }> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to sign in' }));
      throw new Error(err.detail || 'Login failed');
    }
    return res.json();
  }

  async signup(name: string, email: string, password: string): Promise<{ access_token: string; refresh_token: string; user: User }> {
    const res = await fetch(`${API_BASE}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to create account' }));
      throw new Error(err.detail || 'Signup failed');
    }
    return res.json();
  }

  // SEC-02: Secure OAuth token exchange using short-lived authorization code
  async exchangeOAuthCode(code: string): Promise<{ access_token: string; refresh_token: string; user: User }> {
    const res = await fetch(`${API_BASE}/auth/oauth/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to exchange authorization code' }));
      throw new Error(err.detail || 'Google sign-in exchange failed');
    }
    return res.json();
  }

  async getMe(): Promise<User> {
    const res = await this.fetchWithAuth(`${API_BASE}/auth/me`);
    if (!res.ok) throw new Error('Not authenticated');
    return res.json();
  }

  getGoogleAuthUrl(): string {
    return `${API_BASE}/auth/google/login`;
  }

  // --- Workspaces ---
  async getMyWorkspace(workspaceId?: string): Promise<Workspace> {
    const res = await this.fetchWithAuth(`${API_BASE}/workspaces/me`, {}, workspaceId);
    if (!res.ok) throw new Error('Failed to load workspace');
    return res.json();
  }

  async listWorkspaces(): Promise<Workspace[]> {
    const res = await this.fetchWithAuth(`${API_BASE}/workspaces`);
    if (!res.ok) throw new Error('Failed to load workspaces');
    return res.json();
  }

  async createWorkspace(name: string): Promise<Workspace> {
    const res = await this.fetchWithAuth(`${API_BASE}/workspaces`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    if (!res.ok) throw new Error('Failed to create workspace');
    return res.json();
  }

  // --- Documents ---
  async listDocuments(workspaceId?: string): Promise<DocumentItem[]> {
    const res = await this.fetchWithAuth(`${API_BASE}/documents`, {}, workspaceId);
    if (!res.ok) throw new Error('Failed to fetch documents');
    return res.json();
  }

  async uploadDocument(file: File, workspaceId?: string, chunkSize = 800, chunkOverlap = 150): Promise<DocumentItem> {
    const formData = new FormData();
    formData.append('file', file);

    const res = await this.fetchWithAuth(
      `${API_BASE}/documents?chunk_size=${chunkSize}&chunk_overlap=${chunkOverlap}`,
      {
        method: 'POST',
        body: formData,
      },
      workspaceId
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Upload failed' }));
      throw new Error(err.detail || 'Upload failed');
    }
    return res.json();
  }

  async deleteDocument(id: string, workspaceId?: string): Promise<void> {
    const res = await this.fetchWithAuth(`${API_BASE}/documents/${id}`, {
      method: 'DELETE',
    }, workspaceId);
    if (!res.ok) throw new Error('Failed to delete document');
  }

  async reprocessDocument(id: string, workspaceId?: string): Promise<DocumentItem> {
    const res = await this.fetchWithAuth(`${API_BASE}/documents/${id}/reprocess`, {
      method: 'POST',
    }, workspaceId);
    if (!res.ok) throw new Error('Failed to reprocess document');
    return res.json();
  }

  // --- Conversations ---
  async listConversations(workspaceId?: string): Promise<ConversationItem[]> {
    const res = await this.fetchWithAuth(`${API_BASE}/conversations`, {}, workspaceId);
    if (!res.ok) throw new Error('Failed to fetch conversations');
    return res.json();
  }

  async createConversation(title?: string, workspaceId?: string): Promise<ConversationItem> {
    const res = await this.fetchWithAuth(`${API_BASE}/conversations`, {
      method: 'POST',
      body: JSON.stringify({ title: title || 'New Conversation' }),
    }, workspaceId);
    if (!res.ok) throw new Error('Failed to create conversation');
    return res.json();
  }

  async deleteConversation(id: string): Promise<void> {
    const res = await this.fetchWithAuth(`${API_BASE}/conversations/${id}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete conversation');
  }

  async getMessages(conversationId: string): Promise<MessageItem[]> {
    const res = await this.fetchWithAuth(`${API_BASE}/conversations/${conversationId}/messages`);
    if (!res.ok) throw new Error('Failed to fetch messages');
    return res.json();
  }

  // --- SSE Streaming Chat Message ---
  async sendMessageStream(
    conversationId: string,
    content: string,
    documentId?: string,
    workspaceId?: string,
    onToken?: (token: string) => void,
    onDone?: (meta: { full_content: string; citations: any[]; token_usage?: any; latency_ms?: number; title?: string }) => void,
    onError?: (err: string) => void
  ): Promise<void> {
    const token = localStorage.getItem('groundwork_token');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream',
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (workspaceId) headers['X-Workspace-Id'] = workspaceId;

    try {
      const response = await fetch(`${API_BASE}/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ content, document_id: documentId || null }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: Failed to send message`);
      }

      if (!response.body) {
        throw new Error('ReadableStream not supported by browser environment.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith('data: ')) {
            try {
              const payload = JSON.parse(trimmed.slice(6));
              if (payload.type === 'token' && onToken) {
                onToken(payload.content);
              } else if (payload.type === 'done' && onDone) {
                onDone(payload);
              } else if (payload.type === 'error' && onError) {
                onError(payload.message || 'Stream generation error');
              }
            } catch (e) {
              console.error('Failed to parse SSE line:', trimmed, e);
            }
          }
        }
      }
    } catch (err: any) {
      if (onError) onError(err.message || 'Network stream error');
    }
  }

  // --- Evaluation ---
  async getLatestEvalRun(workspaceId?: string): Promise<EvalRun> {
    const res = await this.fetchWithAuth(`${API_BASE}/eval/runs/latest`, {}, workspaceId);
    if (!res.ok) throw new Error('No evaluation runs found yet');
    return res.json();
  }

  async runEvaluation(workspaceId?: string): Promise<EvalRun> {
    const res = await this.fetchWithAuth(`${API_BASE}/eval/run`, {
      method: 'POST',
    }, workspaceId);
    if (!res.ok) throw new Error('Evaluation run failed');
    return res.json();
  }

  // --- Observability Logs & Stats ---
  // BUG-13: Default workspaceOnly to true for privacy and multi-tenant security
  async getSystemLogs(limit = 50, workspaceOnly = true, workspaceId?: string): Promise<LogEntry[]> {
    const res = await this.fetchWithAuth(
      `${API_BASE}/admin/logs?limit=${limit}&workspace_only=${workspaceOnly}`,
      {},
      workspaceId
    );
    if (!res.ok) throw new Error('Failed to fetch system logs');
    return res.json();
  }

  async getSystemStats(workspaceId?: string): Promise<SystemStats> {
    const res = await this.fetchWithAuth(`${API_BASE}/admin/stats`, {}, workspaceId);
    if (!res.ok) throw new Error('Failed to load system stats');
    return res.json();
  }
}

export const api = new ApiClient();
