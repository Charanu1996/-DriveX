export interface DocumentChunkData {
  chunkIndex: number;
  text: string;
}

const DEFAULT_CHUNK_SIZE = 1000; // characters (~250 tokens)
const DEFAULT_CHUNK_OVERLAP = 150; // characters (~35 tokens)

/**
 * Split document text into deterministic overlapping chunks
 */
export function chunkDocument(
  text: string,
  configuredSize?: number,
  configuredOverlap?: number
): DocumentChunkData[] {
  const envSize = parseInt(process.env.RAG_CHUNK_SIZE || '', 10);
  const envOverlap = parseInt(process.env.RAG_CHUNK_OVERLAP || '', 10);

  const chunkSize = configuredSize || (Number.isFinite(envSize) && envSize > 0 ? envSize : DEFAULT_CHUNK_SIZE);
  let chunkOverlap = configuredOverlap || (Number.isFinite(envOverlap) && envOverlap >= 0 ? envOverlap : DEFAULT_CHUNK_OVERLAP);

  // Invariant validation: chunkSize MUST strictly exceed chunkOverlap
  if (chunkSize <= chunkOverlap) {
    chunkOverlap = Math.floor(chunkSize * 0.2); // Fallback to 20% overlap
  }

  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }

  // If text is already shorter than or equal to chunkSize, return single chunk
  if (trimmed.length <= chunkSize) {
    return [{ chunkIndex: 0, text: trimmed }];
  }

  const chunks: DocumentChunkData[] = [];
  let startIndex = 0;
  let chunkIndex = 0;

  while (startIndex < trimmed.length) {
    let endIndex = startIndex + chunkSize;

    if (endIndex >= trimmed.length) {
      const remainingChunk = trimmed.slice(startIndex).trim();
      if (remainingChunk.length > 0) {
        chunks.push({ chunkIndex, text: remainingChunk });
      }
      break;
    }

    // Try finding a natural break point (paragraph, sentence, or word boundary) near the end
    const searchSlice = trimmed.slice(startIndex, endIndex);
    let bestSplitPoint = -1;

    // 1. Look for double newline (paragraph boundary) in the final 25% of the chunk window
    const minBreakIdx = Math.floor(chunkSize * 0.75);
    const lastParagraphBreak = searchSlice.lastIndexOf('\n\n');
    if (lastParagraphBreak >= minBreakIdx) {
      bestSplitPoint = lastParagraphBreak + 2;
    }

    // 2. Look for sentence boundary (. , ! , ? , newline) in the final 20%
    if (bestSplitPoint === -1) {
      const sentenceRegex = /[.!?\n]\s+/g;
      let match: RegExpExecArray | null;
      let lastSentenceEnd = -1;
      while ((match = sentenceRegex.exec(searchSlice)) !== null) {
        if (match.index >= Math.floor(chunkSize * 0.8)) {
          lastSentenceEnd = match.index + match[0].length;
        }
      }
      if (lastSentenceEnd !== -1) {
        bestSplitPoint = lastSentenceEnd;
      }
    }

    // 3. Look for word boundary (space) in the final 15%
    if (bestSplitPoint === -1) {
      const lastSpace = searchSlice.lastIndexOf(' ');
      if (lastSpace >= Math.floor(chunkSize * 0.85)) {
        bestSplitPoint = lastSpace + 1;
      }
    }

    // Fall back to hard cut if no clean boundary found
    const actualEnd = bestSplitPoint !== -1 ? startIndex + bestSplitPoint : endIndex;
    const chunkText = trimmed.slice(startIndex, actualEnd).trim();

    if (chunkText.length > 0) {
      chunks.push({ chunkIndex, text: chunkText });
      chunkIndex++;
    }

    // Step forward by (actualEnd - chunkOverlap)
    const nextStart = actualEnd - chunkOverlap;
    if (nextStart <= startIndex) {
      // Prevent infinite loop if cut point was too close to startIndex
      startIndex = actualEnd;
    } else {
      startIndex = nextStart;
    }
  }

  return chunks;
}
