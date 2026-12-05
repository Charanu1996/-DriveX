import { AIAskRequest, AIAskResponse, AIFileStatusResponse } from '../types/ai';
import { getAuthHeaders } from './authToken';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const BASE_URL = `${API_BASE_URL}/api/ai`;

export const askAI = async (req: AIAskRequest): Promise<AIAskResponse> => {
  const response = await fetch(`${BASE_URL}/ask`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    credentials: 'include',
    body: JSON.stringify(req),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to get response from Drive X AI');
  }

  return response.json();
};

export const indexFileAI = async (fileId: string): Promise<AIFileStatusResponse> => {
  const response = await fetch(`${BASE_URL}/files/${fileId}/index`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to re-index document');
  }

  return response.json();
};

export const getFileAIStatus = async (fileId: string): Promise<AIFileStatusResponse> => {
  const response = await fetch(`${BASE_URL}/files/${fileId}/status`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to fetch AI indexing status');
  }

  return response.json();
};
