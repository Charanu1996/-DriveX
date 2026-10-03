import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IFile {
  name: string;
  owner: Types.ObjectId;
  folder: Types.ObjectId | null;
  originalName: string;
  mimeType: string;
  size: number; // in bytes
  storagePath: string; // server physical path
  starred: boolean;
  aiStatus: 'not_supported' | 'pending' | 'indexed' | 'failed';
  aiIndexedAt?: Date;
  aiError?: string;
  contentHash?: string;
  chunkCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IFileDocument extends IFile, Document {
  _id: Types.ObjectId;
}

const FileSchema = new Schema<IFileDocument>(
  {
    name: {
      type: String,
      required: [true, 'File name is required'],
      trim: true,
      maxlength: [255, 'File name cannot exceed 255 characters'],
    },
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner is required'],
      index: true,
    },
    folder: {
      type: Schema.Types.ObjectId,
      ref: 'Folder',
      default: null,
      index: true,
    },
    originalName: {
      type: String,
      required: [true, 'Original name is required'],
      trim: true,
    },
    mimeType: {
      type: String,
      required: [true, 'MIME type is required'],
      default: 'application/octet-stream',
    },
    size: {
      type: Number,
      required: [true, 'File size is required'],
      min: [0, 'File size cannot be negative'],
    },
    storagePath: {
      type: String,
      required: [true, 'Storage path is required'],
    },
    starred: {
      type: Boolean,
      default: false,
      index: true,
    },
    aiStatus: {
      type: String,
      enum: ['not_supported', 'pending', 'indexed', 'failed'],
      default: 'pending',
      index: true,
    },
    aiIndexedAt: {
      type: Date,
    },
    aiError: {
      type: String,
    },
    contentHash: {
      type: String,
    },
    chunkCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, any>) {
        ret.id = ret._id ? ret._id.toString() : undefined;
        ret.owner = ret.owner ? ret.owner.toString() : undefined;
        ret.folder = ret.folder ? ret.folder.toString() : null;
        ret.starred = ret.starred ?? false;
        delete ret._id;
        delete ret.__v;
        // Never expose the physical server filesystem path in JSON responses
        delete ret.storagePath;
        return ret;
      },
    },
  }
);

// Compound index for querying files by owner and folder
FileSchema.index({ owner: 1, folder: 1 });

export const FileModel: Model<IFileDocument> = model<IFileDocument>('File', FileSchema);
