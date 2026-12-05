import { BaseRecord, JsonCollection } from '../config/db.js';

export interface IUser {
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IUserDocument extends IUser, BaseRecord {}

const userCollection = new JsonCollection<IUserDocument>('users.json');

export const User = {
  async findOneByEmail(email: string): Promise<IUserDocument | null> {
    const normalized = email.trim().toLowerCase();
    return userCollection.findOne((u) => u.email === normalized);
  },

  async findById(id: string): Promise<IUserDocument | null> {
    return userCollection.findById(id);
  },

  async create(data: { name: string; email: string; passwordHash: string }): Promise<IUserDocument> {
    const normalizedEmail = data.email.trim().toLowerCase();
    const existing = await this.findOneByEmail(normalizedEmail);
    if (existing) {
      const err: any = new Error('An account with this email already exists');
      err.code = 11000;
      throw err;
    }

    return userCollection.create({
      name: data.name.trim(),
      email: normalizedEmail,
      passwordHash: data.passwordHash,
    });
  },
};
