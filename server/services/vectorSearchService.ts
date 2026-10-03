import { Types } from 'mongoose';
import { DocumentChunk } from '../models/DocumentChunk.js';

export interface ScoredChunk {
  chunkId: string;
  fileId: string;
  fileName: string;
  chunkIndex: number;
  text: string;
  similarity: number;
}

/**
 * Calculate cosine similarity between two numeric vectors
 */
export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (vecA.length !== vecB.length || vecA.length === 0) {
    return 0;
  }

  let dotProduct = 0;
  let normASq = 0;
  let normBSq = 0;

  for (let i = 0; i < vecA.length; i++) {
    const a = vecA[i];
    const b = vecB[i];
    dotProduct += a * b;
    normASq += a * a;
    normBSq += b * b;
  }

  if (normASq === 0 || normBSq === 0) {
    return 0;
  }

  return dotProduct / (Math.sqrt(normASq) * Math.sqrt(normBSq));
}

/**
 * Search for similar chunks strictly within the user's authorized files
 *
 * CRITICAL SECURITY GUARANTEE:
 * Chunks are strictly filtered at the database level by { file: { $in: authorizedFileIds } }.
 * Vector search CANNOT access, inspect, or leak chunks belonging to unauthorized files!
 */
export async function searchSimilarChunks(
  queryVector: number[],
  authorizedFileIds: Types.ObjectId[],
  topK: number = 5,
  minSimilarity: number = 0.15
): Promise<ScoredChunk[]> {
  if (!authorizedFileIds || authorizedFileIds.length === 0) {
    return [];
  }

  // Strictly query chunks belonging only to authorized files
  const chunks = await DocumentChunk.find({
    file: { $in: authorizedFileIds },
  }).populate<{ file: { _id: Types.ObjectId; name: string } }>('file', 'name');

  if (chunks.length === 0) {
    return [];
  }

  const scored: ScoredChunk[] = [];

  for (const chunk of chunks) {
    if (!chunk.embedding || chunk.embedding.length === 0) continue;

    const similarity = cosineSimilarity(queryVector, chunk.embedding);

    if (similarity >= minSimilarity) {
      const populatedFile = chunk.file as any;
      scored.push({
        chunkId: chunk._id.toString(),
        fileId: populatedFile?._id ? populatedFile._id.toString() : chunk.file.toString(),
        fileName: populatedFile?.name || 'Document',
        chunkIndex: chunk.chunkIndex,
        text: chunk.text,
        similarity,
      });
    }
  }

  // Sort descending by similarity score
  scored.sort((a, b) => b.similarity - a.similarity);

  // Return top K most relevant chunks
  return scored.slice(0, topK);
}
