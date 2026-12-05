import { BaseRecord, JsonCollection } from '../config/db.js';

export interface IFolder {
  name: string;
  owner: string;
  parentFolder: string | null;
  starred: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IFolderDocument extends IFolder, BaseRecord {}

const folderCollection = new JsonCollection<IFolderDocument>('folders.json');

export const Folder = {
  async create(data: {
    name: string;
    owner: string;
    parentFolder?: string | null;
    starred?: boolean;
  }): Promise<IFolderDocument> {
    return folderCollection.create({
      name: data.name.trim(),
      owner: data.owner,
      parentFolder: data.parentFolder ?? null,
      starred: data.starred ?? false,
    });
  },

  async findById(id: string): Promise<IFolderDocument | null> {
    return folderCollection.findById(id);
  },

  async findOneByIdAndOwner(id: string, owner: string): Promise<IFolderDocument | null> {
    return folderCollection.findOne((f) => f._id === id && f.owner === owner);
  },

  async findByParent(parentFolderId: string): Promise<IFolderDocument[]> {
    const folders = await folderCollection.findMany((f) => f.parentFolder === parentFolderId);
    return folders.sort((a, b) => a.name.localeCompare(b.name));
  },

  async findRootByOwner(ownerId: string): Promise<IFolderDocument[]> {
    const folders = await folderCollection.findMany(
      (f) => f.owner === ownerId && f.parentFolder === null
    );
    return folders.sort((a, b) => a.name.localeCompare(b.name));
  },

  async findByOwner(ownerId: string): Promise<IFolderDocument[]> {
    return folderCollection.findMany((f) => f.owner === ownerId);
  },

  async findByIds(ids: string[], options?: { starred?: boolean; nameRegex?: RegExp }): Promise<IFolderDocument[]> {
    const idSet = new Set(ids);
    const folders = await folderCollection.findMany((f) => {
      if (!idSet.has(f._id)) return false;
      if (options?.starred !== undefined && f.starred !== options.starred) return false;
      if (options?.nameRegex && !options.nameRegex.test(f.name)) return false;
      return true;
    });
    return folders.sort((a, b) => a.name.localeCompare(b.name));
  },

  async countByParent(parentFolderId: string): Promise<number> {
    return folderCollection.count((f) => f.parentFolder === parentFolderId);
  },

  async save(folder: IFolderDocument): Promise<IFolderDocument> {
    return folderCollection.save(folder);
  },

  async deleteManyByIds(ids: string[]): Promise<number> {
    const idSet = new Set(ids);
    return folderCollection.deleteMany((f) => idSet.has(f._id));
  },
};
