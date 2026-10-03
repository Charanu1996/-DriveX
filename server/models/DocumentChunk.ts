import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IDocumentChunk {
  file: Types.ObjectId;
  owner: Types.ObjectId;
  chunkIndex: number;
  text: string;
  embedding: number[];
  contentHash?: string;
  embeddingModel?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IDocumentChunkDocument extends IDocumentChunk, Document {
  _id: Types.ObjectId;
}

const DocumentChunkSchema = new Schema<IDocumentChunkDocument>(
  {
    file: {
      type: Schema.Types.ObjectId,
      ref: 'File',
      required: [true, 'File reference is required'],
      index: true,
    },
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner reference is required'],
      index: true,
    },
    chunkIndex: {
      type: Number,
      required: [true, 'Chunk index is required'],
      min: 0,
    },
    text: {
      type: String,
      required: [true, 'Chunk text is required'],
    },
    embedding: {
      type: [Number],
      required: [true, 'Embedding vector is required'],
    },
    contentHash: {
      type: String,
      trim: true,
    },
    embeddingModel: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, any>) {
        ret.id = ret._id ? ret._id.toString() : undefined;
        ret.file = ret.file ? ret.file.toString() : undefined;
        ret.owner = ret.owner ? ret.owner.toString() : undefined;
        delete ret._id;
        delete ret.__v;
        // Never expose raw numeric embeddings in client JSON
        delete ret.embedding;
        return ret;
      },
    },
  }
);

// Compound unique index ensuring deterministic chunk order and preventing duplicate chunks
DocumentChunkSchema.index({ file: 1, chunkIndex: 1 }, { unique: true });
DocumentChunkSchema.index({ owner: 1, file: 1 });

export const DocumentChunk: Model<IDocumentChunkDocument> = model<IDocumentChunkDocument>(
  'DocumentChunk',
  DocumentChunkSchema
);
