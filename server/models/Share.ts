import { Schema, model, Document, Model, Types } from 'mongoose';

export type ShareResourceType = 'file' | 'folder';
export type ShareRole = 'viewer' | 'editor';

export interface IShare {
  resourceType: ShareResourceType;
  resourceId: Types.ObjectId;
  owner: Types.ObjectId;
  sharedWith: Types.ObjectId;
  role: ShareRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface IShareDocument extends IShare, Document {
  _id: Types.ObjectId;
}

const ShareSchema = new Schema<IShareDocument>(
  {
    resourceType: {
      type: String,
      enum: ['file', 'folder'],
      required: [true, 'Resource type is required'],
      index: true,
    },
    resourceId: {
      type: Schema.Types.ObjectId,
      required: [true, 'Resource ID is required'],
      index: true,
    },
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner is required'],
      index: true,
    },
    sharedWith: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Shared-with user is required'],
      index: true,
    },
    role: {
      type: String,
      enum: ['viewer', 'editor'],
      required: [true, 'Share role is required'],
      default: 'viewer',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, any>) {
        ret.id = ret._id ? ret._id.toString() : undefined;
        ret.resourceId = ret.resourceId ? ret.resourceId.toString() : undefined;
        ret.owner = ret.owner ? ret.owner.toString() : undefined;
        ret.sharedWith = ret.sharedWith ? ret.sharedWith.toString() : undefined;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Prevent duplicate direct shares for the same resource and target user
ShareSchema.index(
  { resourceType: 1, resourceId: 1, sharedWith: 1 },
  { unique: true }
);

// Compound index for querying all shares on a resource
ShareSchema.index({ resourceType: 1, resourceId: 1 });

export const Share: Model<IShareDocument> = model<IShareDocument>('Share', ShareSchema);
