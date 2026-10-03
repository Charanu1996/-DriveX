import crypto from 'crypto';

const EMBEDDING_DIMENSION = 768;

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
 * Generate a single embedding vector for a piece of text
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env.AI_API_KEY;
  const modelName = process.env.AI_EMBEDDING_MODEL || 'text-embedding-004';

  if (!apiKey || apiKey === 'replace_with_real_key') {
    // Development / test deterministic embedding
    return generateDeterministicEmbedding(text);
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:embedContent?key=${apiKey}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: `models/${modelName}`,
        content: {
          parts: [{ text }],
        },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      console.warn(`AI Provider embedding API failed (${response.status}), falling back to deterministic embedding:`, errBody);
      return generateDeterministicEmbedding(text);
    }

    const data: any = await response.json();
    if (data.embedding && Array.isArray(data.embedding.values)) {
      return data.embedding.values;
    }

    return generateDeterministicEmbedding(text);
  } catch (err) {
    console.warn('Embedding request failed, using deterministic fallback:', err);
    return generateDeterministicEmbedding(text);
  }
}

/**
 * Batch generate embeddings for multiple chunks
 */
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  // Map in parallel
  return Promise.all(texts.map((t) => generateEmbedding(t)));
}
