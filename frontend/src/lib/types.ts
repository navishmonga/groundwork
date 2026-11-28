export interface User {
  id: string;
  email: string;
  name: string;
  workspace_id?: string;
  created_at?: string;
}

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  role: 'owner' | 'member';
  created_at: string;
  member_count: number;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string;
  email?: string;
  name?: string;
  role: 'owner' | 'member';
  joined_at: string;
}

export interface DocumentItem {
  id: string;
  workspace_id: string;
  uploaded_by: string;
  filename: string;
  file_type: string;
  status: 'uploaded' | 'processing' | 'ready' | 'failed';
  size_bytes: number;
  page_count: number | null;
  chunk_count: number;
  error_message: string | null;
  chunk_size: number;
  chunk_overlap: number;
  created_at: string;
  updated_at: string;
}

export interface CitationItem {
  document_id: string;
  filename: string;
  chunk_id: string;
  page_number: number | null;
  section: string | null;
  excerpt: string;
}

export interface MessageItem {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  citations: CitationItem[];
  token_usage?: { prompt_tokens: number; completion_tokens: number };
  latency_ms?: number;
  created_at: string;
}

export interface ConversationItem {
  id: string;
  workspace_id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  last_message?: string;
}

export interface EvalResultItem {
  case_id: string;
  question: string;
  expected_answer: string;
  generated_answer: string;
  retrieved_chunk_ids: string[];
  retrieval_hit: boolean;
  answer_relevance_score: number;
  citation_correct: boolean;
  insufficient_info_detected: boolean;
}

export interface EvalSummary {
  total_cases: number;
  retrieval_hit_rate: number;
  avg_answer_relevance: number;
  citation_accuracy: number;
  insufficient_info_accuracy: number;
}

export interface EvalRun {
  id: string;
  run_at: string;
  results: EvalResultItem[];
  summary: EvalSummary;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: string;
  route: string;
  workspace_id?: string;
  message: string;
  latency_ms?: number;
  token_usage?: Record<string, any>;
  error?: string;
}

export interface SystemStats {
  workspace_id: string;
  workspace_name: string;
  total_documents: number;
  ready_documents: number;
  total_chunks: number;
  total_conversations: number;
  avg_latency_ms: number;
  llm_provider: string;
  generation_model: string;
  embedding_model: string;
  vector_store_type: string;
  database: string;
}
