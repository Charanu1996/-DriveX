import fs from 'fs';
import path from 'path';
// @ts-ignore
import pdf from 'pdf-parse/lib/pdf-parse.js';

export interface ExtractionResult {
  text: string;
  supported: boolean;
  error?: string;
}

const SUPPORTED_TEXT_EXTENSIONS = new Set([
  '.txt',
  '.md',
  '.json',
  '.csv',
  '.js',
  '.ts',
  '.jsx',
  '.tsx',
  '.py',
  '.java',
  '.html',
  '.xml',
  '.log',
  '.css',
  '.yaml',
  '.yml',
  '.sql',
]);

/**
 * Check if a file is supported for text extraction
 */
export function isSupportedDocument(filename: string, mimeType: string): boolean {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.pdf' || mimeType === 'application/pdf') return true;
  if (SUPPORTED_TEXT_EXTENSIONS.has(ext)) return true;
  if (mimeType.startsWith('text/') || mimeType === 'application/json') return true;
  return false;
}

/**
 * Normalize extracted document text:
 * - Normalizes CRLF and CR line endings to LF (\n)
 * - Collapses repeated horizontal whitespace (spaces/tabs) to a single space
 * - Preserves meaningful paragraph breaks while capping excessive consecutive blank lines (max 2)
 * - Strips non-printable ASCII control characters (keeping \t and \n)
 */
export function normalizeText(raw: string): string {
  if (!raw) return '';

  return raw
    // Normalize newlines
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Remove non-printable control characters except \n and \t
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    // Normalize spaces and tabs on each line
    .split('\n')
    .map((line) => line.replace(/[^\S\n]+/g, ' ').trim())
    .join('\n')
    // Collapse 3 or more consecutive newlines into 2 (preserves paragraph breaks)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extract text from a verified server-side storage file
 * Note: Storage path must already be validated against the authenticated File record in MongoDB!
 */
export async function extractTextFromFile(
  storagePath: string,
  mimeType: string,
  filename: string
): Promise<ExtractionResult> {
  const ext = path.extname(filename).toLowerCase();

  // Check if supported
  if (!isSupportedDocument(filename, mimeType)) {
    return {
      text: '',
      supported: false,
      error: 'This file type is not currently supported by the AI assistant.',
    };
  }

  // Verify file exists on physical storage
  if (!fs.existsSync(storagePath)) {
    return {
      text: '',
      supported: true,
      error: 'File asset does not exist on server storage.',
    };
  }

  try {
    // 1. PDF extraction
    if (ext === '.pdf' || mimeType === 'application/pdf') {
      const buffer = await fs.promises.readFile(storagePath);
      
      try {
        const pdfData = await pdf(buffer);
        const extracted = pdfData.text || '';
        const normalized = normalizeText(extracted);

        if (!normalized) {
          return {
            text: '',
            supported: true,
            error: 'This PDF does not contain extractable text.',
          };
        }

        return {
          text: normalized,
          supported: true,
        };
      } catch (pdfErr: any) {
        console.error('PDF parsing error:', pdfErr.message || pdfErr);
        return {
          text: '',
          supported: true,
          error: 'This PDF does not contain extractable text or is corrupted.',
        };
      }
    }

    // 2. Text / Code extraction
    const rawContent = await fs.promises.readFile(storagePath, 'utf8');
    const normalized = normalizeText(rawContent);

    if (!normalized) {
      return {
        text: '',
        supported: true,
        error: 'File contains no text content.',
      };
    }

    return {
      text: normalized,
      supported: true,
    };
  } catch (err: any) {
    console.error('Document extraction error:', err);
    return {
      text: '',
      supported: true,
      error: 'Failed to extract text from document.',
    };
  }
}
