export type AIIndexStatus = 'not_supported' | 'pending' | 'indexed' | 'failed';

export interface AISource {
  fileId: string;
  fileName: string;
  chunkIndex: number;
  snippet: string;
  similarity: number;
}

export interface AIAskRequest {
  question: string;
  fileId?: string;
}

export interface AIAskResponse {
  answer: string;
  sources: AISource[];
  scopedToFileId?: string;
  indexedFileCount: number;
}

export interface AIFileStatusResponse {
  fileId: string;
  fileName: string;
  aiStatus: AIIndexStatus;
  aiIndexedAt: string | null;
  aiError: string | null;
  chunkCount: number;
}

export interface AIChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  sources?: AISource[];
  scopedFileName?: string;
  isLoading?: boolean;
  error?: string;
}
