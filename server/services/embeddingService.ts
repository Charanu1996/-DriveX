import crypto from 'crypto';

const EMBEDDING_DIMENSION = 768;

/**
 * Resolve OpenAI API key from environment (supports OPENAI_API_KEY and legacy AI_API_KEY)
 */
function getOpenAIApiKey(): string | undefined {
  const key = (process.env.OPENAI_API_KEY || process.env.AI_API_KEY || '').trim();
  if (
    !key ||
    key === 'replace_with_real_key' ||
    key === 'your_openai_api_key_here' ||
    key === 'your_gemini_api_key_here'
  ) {
    return undefined;
  }
  return key;
}

/**
 * Generate a SHA-256 hash of document text for deduplication and re-indexing checks
 */
export function calculateContentHash(content: string): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

/**
 * Deterministic local feature-hash embedding generator (768 dimensions)
 * Used for development, testing, and offline fallback.
 * Maps n-grams and tokens into a unit-normalized vector with accurate cosine similarity.
 */
export function generateDeterministicEmbedding(text: string): number[] {
  const vector = new Array(EMBEDDING_DIMENSION).fill(0);
  const normalized = text.toLowerCase().trim();
  const words = normalized.match(/[\p{L}\p{N}_]+/gu) || [];

  if (words.length === 0) {
    return vector;
  }

  // 1. Unigram feature mapping
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const hash = crypto.createHash('md5').update(word).digest();
    for (let j = 0; j < 16; j++) {
      const idx = (hash[j] + j * 47) % EMBEDDING_DIMENSION;
      vector[idx] += 1.0;
    }

    // 2. Bigram feature mapping for local phrase semantics
    if (i < words.length - 1) {
      const bigram = `${word}_${words[i + 1]}`;
      const biHash = crypto.createHash('md5').update(bigram).digest();
      for (let j = 0; j < 8; j++) {
        const idx = (biHash[j] + j * 79) % EMBEDDING_DIMENSION;
        vector[idx] += 1.5;
      }
    }
  }

  // 3. L2 normalize to unit length so dot product == cosine similarity
  const normSq = vector.reduce((sum, val) => sum + val * val, 0);
  const norm = Math.sqrt(normSq);

  if (norm === 0) return vector;
  return vector.map((val) => val / norm);
}

/**
 * Call OpenAI Embeddings API for one or more texts
 */
async function requestOpenAIEmbeddings(inputs: string[]): Promise<number[][] | null> {
  const apiKey = getOpenAIApiKey();
  const modelName = process.env.AI_EMBEDDING_MODEL || 'text-embedding-3-small';

  if (!apiKey || inputs.length === 0) {
    return null;
  }

  try {
    const body: Record<string, any> = {
      model: modelName,
      input: inputs.length === 1 ? inputs[0] : inputs,
    };
    if (modelName.startsWith('text-embedding-3-')) {
      body.dimensions = EMBEDDING_DIMENSION;
    }

    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errBody = await response.text();
      console.warn(
        `OpenAI embedding API failed (${response.status}), falling back to deterministic embedding:`,
        errBody
      );
      return null;
    }

    const data: any = await response.json();
    if (!Array.isArray(data?.data) || data.data.length !== inputs.length) {
      return null;
    }

    const sorted = [...data.data].sort((a: any, b: any) => (a.index ?? 0) - (b.index ?? 0));
    const vectors = sorted.map((item: any) => item?.embedding);
    if (vectors.every((v: any) => Array.isArray(v) && v.length > 0)) {
      return vectors;
    }

    return null;
  } catch (err) {
    console.warn('OpenAI embedding request failed, using deterministic fallback:', err);
    return null;
  }
}

/**
 * Generate a single embedding vector for a piece of text
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const result = await requestOpenAIEmbeddings([text]);
  if (result && result[0]) {
    return result[0];
  }
  return generateDeterministicEmbedding(text);
}

/**
 * Batch generate embeddings for multiple chunks
 */
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const result = await requestOpenAIEmbeddings(texts);
  if (result) {
    return result;
  }
  return texts.map((t) => generateDeterministicEmbedding(t));
}
