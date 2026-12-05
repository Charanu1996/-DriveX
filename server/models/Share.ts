import { BaseRecord, JsonCollection } from '../config/db.js';

export type ShareResourceType = 'file' | 'folder';
export type ShareRole = 'viewer' | 'editor';

export interface IShare {
  resourceType: ShareResourceType;
  resourceId: string;
  owner: string;
  sharedWith: string;
  role: ShareRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface IShareDocument extends IShare, BaseRecord {}

const shareCollection = new JsonCollection<IShareDocument>('shares.json');

export const Share = {
  async findOne(
    resourceType: ShareResourceType,
    resourceId: string,
    sharedWith: string
  ): Promise<IShareDocument | null> {
    return shareCollection.findOne(
      (s) =>
        s.resourceType === resourceType &&
        s.resourceId === resourceId &&
        s.sharedWith === sharedWith
    );
  },

  async findOneByIdAndOwner(id: string, owner: string): Promise<IShareDocument | null> {
    return shareCollection.findOne((s) => s._id === id && s.owner === owner);
  },

  async findByRecipientAndType(
    sharedWith: string,
    resourceType: ShareResourceType
  ): Promise<IShareDocument[]> {
    return shareCollection.findMany(
      (s) => s.sharedWith === sharedWith && s.resourceType === resourceType
    );
  },

  async findByRecipient(sharedWith: string): Promise<IShareDocument[]> {
    const shares = await shareCollection.findMany((s) => s.sharedWith === sharedWith);
    return shares.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async findByResourceAndOwner(
    resourceType: ShareResourceType,
    resourceId: string,
    owner: string
  ): Promise<IShareDocument[]> {
    return shareCollection.findMany(
      (s) =>
        s.resourceType === resourceType &&
        s.resourceId === resourceId &&
        s.owner === owner
    );
  },

  async upsert(data: {
    resourceType: ShareResourceType;
    resourceId: string;
    owner: string;
    sharedWith: string;
    role: ShareRole;
  }): Promise<IShareDocument> {
    return shareCollection.upsert(
      (s) =>
        s.resourceType === data.resourceType &&
        s.resourceId === data.resourceId &&
        s.sharedWith === data.sharedWith,
      () => ({
        resourceType: data.resourceType,
        resourceId: data.resourceId,
        owner: data.owner,
        sharedWith: data.sharedWith,
        role: data.role,
      }),
      {
        owner: data.owner,
        role: data.role,
      }
    );
  },

  async save(share: IShareDocument): Promise<IShareDocument> {
    return shareCollection.save(share);
  },

  async deleteById(id: string): Promise<boolean> {
    return shareCollection.deleteById(id);
  },

  async deleteByResource(resourceType: ShareResourceType, resourceId: string): Promise<number> {
    return shareCollection.deleteMany(
      (s) => s.resourceType === resourceType && s.resourceId === resourceId
    );
  },

  async deleteByResources(resourceType: ShareResourceType, resourceIds: string[]): Promise<number> {
    const idSet = new Set(resourceIds);
    return shareCollection.deleteMany(
      (s) => s.resourceType === resourceType && idSet.has(s.resourceId)
    );
  },
};
