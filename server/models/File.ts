import { BaseRecord, JsonCollection } from '../config/db.js';

export interface IFile {
  name: string;
  owner: string;
  folder: string | null;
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

export interface IFileDocument extends IFile, BaseRecord {}

const fileCollection = new JsonCollection<IFileDocument>('files.json', ['aiIndexedAt']);

function sortByNewestCreated(files: IFileDocument[]): IFileDocument[] {
  return files.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function sortByNewestUpdated(files: IFileDocument[]): IFileDocument[] {
  return files.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export const FileModel = {
  async create(data: {
    name: string;
    owner: string;
    folder?: string | null;
    originalName: string;
    mimeType?: string;
    size: number;
    storagePath: string;
    starred?: boolean;
  }): Promise<IFileDocument> {
    return fileCollection.create({
      name: data.name.trim(),
      owner: data.owner,
      folder: data.folder ?? null,
      originalName: data.originalName.trim(),
      mimeType: data.mimeType || 'application/octet-stream',
      size: data.size,
      storagePath: data.storagePath,
      starred: data.starred ?? false,
      aiStatus: 'pending',
      chunkCount: 0,
    });
  },

  async findById(id: string): Promise<IFileDocument | null> {
    return fileCollection.findById(id);
  },

  async findOneByIdAndOwner(id: string, owner: string): Promise<IFileDocument | null> {
    return fileCollection.findOne((f) => f._id === id && f.owner === owner);
  },

  async findByFolder(folderId: string): Promise<IFileDocument[]> {
    const files = await fileCollection.findMany((f) => f.folder === folderId);
    return sortByNewestCreated(files);
  },

  async findRootByOwner(ownerId: string): Promise<IFileDocument[]> {
    const files = await fileCollection.findMany((f) => f.owner === ownerId && f.folder === null);
    return sortByNewestCreated(files);
  },

  async findByFolderIds(folderIds: string[]): Promise<IFileDocument[]> {
    const folderSet = new Set(folderIds);
    return fileCollection.findMany((f) => f.folder !== null && folderSet.has(f.folder));
  },

  async findByIds(ids: string[]): Promise<IFileDocument[]> {
    const idSet = new Set(ids);
    return fileCollection.findMany((f) => idSet.has(f._id));
  },

  async findAccessible(
    ownerId: string,
    directFileIds: string[],
    accessibleFolderIds: string[],
    options?: { starred?: boolean; nameRegex?: RegExp; limit?: number }
  ): Promise<IFileDocument[]> {
    const directSet = new Set(directFileIds);
    const folderSet = new Set(accessibleFolderIds);

    const files = await fileCollection.findMany((f) => {
      const hasAccess =
        f.owner === ownerId ||
        directSet.has(f._id) ||
        (f.folder !== null && folderSet.has(f.folder));
      if (!hasAccess) return false;
      if (options?.starred !== undefined && f.starred !== options.starred) return false;
      if (options?.nameRegex && !options.nameRegex.test(f.name) && !options.nameRegex.test(f.originalName)) {
        return false;
      }
      return true;
    });

    const sorted = sortByNewestUpdated(files);
    return options?.limit ? sorted.slice(0, options.limit) : sorted;
  },

  async countByFolder(folderId: string): Promise<number> {
    return fileCollection.count((f) => f.folder === folderId);
  },

  async getTotalSizeByOwner(ownerId: string): Promise<number> {
    const files = await fileCollection.findMany((f) => f.owner === ownerId);
    return files.reduce((sum, f) => sum + (f.size || 0), 0);
  },

  async save(file: IFileDocument): Promise<IFileDocument> {
    return fileCollection.save(file);
  },

  async deleteById(id: string): Promise<boolean> {
    return fileCollection.deleteById(id);
  },

  async deleteManyByIds(ids: string[]): Promise<number> {
    const idSet = new Set(ids);
    return fileCollection.deleteMany((f) => idSet.has(f._id));
  },
};
