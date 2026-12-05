import { BaseRecord, JsonCollection } from '../config/db.js';

export interface IDocumentChunk {
  file: string;
  owner: string;
  chunkIndex: number;
  text: string;
  embedding: number[];
  contentHash?: string;
  embeddingModel?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IDocumentChunkDocument extends IDocumentChunk, BaseRecord {}

const chunkCollection = new JsonCollection<IDocumentChunkDocument>('document_chunks.json');

export const DocumentChunk = {
  async countByFile(fileId: string): Promise<number> {
    return chunkCollection.count((c) => c.file === fileId);
  },

  async findByFile(fileId: string): Promise<IDocumentChunkDocument[]> {
    const chunks = await chunkCollection.findMany((c) => c.file === fileId);
    return chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
  },

  async findByFileIds(fileIds: string[]): Promise<IDocumentChunkDocument[]> {
    const idSet = new Set(fileIds);
    return chunkCollection.findMany((c) => idSet.has(c.file));
  },

  async insertMany(
    docs: {
      file: string;
      owner: string;
      chunkIndex: number;
      text: string;
      embedding: number[];
      contentHash?: string;
      embeddingModel?: string;
    }[]
  ): Promise<IDocumentChunkDocument[]> {
    return chunkCollection.insertMany(docs);
  },

  async deleteByFile(fileId: string): Promise<number> {
    return chunkCollection.deleteMany((c) => c.file === fileId);
  },

  async deleteByFiles(fileIds: string[]): Promise<number> {
    const idSet = new Set(fileIds);
    return chunkCollection.deleteMany((c) => idSet.has(c.file));
  },
};
