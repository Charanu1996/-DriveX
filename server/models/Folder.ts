import { Schema, model, Document, Model, Types } from 'mongoose';

export interface IFolder {
  name: string;
  owner: Types.ObjectId;
  parentFolder: Types.ObjectId | null;
  starred: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IFolderDocument extends IFolder, Document {
  _id: Types.ObjectId;
}

const FolderSchema = new Schema<IFolderDocument>(
  {
    name: {
      type: String,
      required: [true, 'Folder name is required'],
      trim: true,
      minlength: [1, 'Folder name cannot be empty'],
      maxlength: [100, 'Folder name cannot exceed 100 characters'],
    },
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner is required'],
      index: true,
    },
    parentFolder: {
      type: Schema.Types.ObjectId,
      ref: 'Folder',
      default: null,
      index: true,
    },
    starred: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, any>) {
        ret.id = ret._id ? ret._id.toString() : undefined;
        ret.owner = ret.owner ? ret.owner.toString() : undefined;
        ret.parentFolder = ret.parentFolder ? ret.parentFolder.toString() : null;
        ret.starred = ret.starred ?? false;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Compound index for querying folders by owner and parent
FolderSchema.index({ owner: 1, parentFolder: 1 });

export const Folder: Model<IFolderDocument> = model<IFolderDocument>('Folder', FolderSchema);
