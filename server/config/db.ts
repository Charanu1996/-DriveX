import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

export interface BaseRecord {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
}

let dbReady = false;
let resolvedDataDir: string | null = null;
const activeCollections: JsonCollection<any>[] = [];

export function generateId(): string {
  return crypto.randomBytes(12).toString('hex');
}

export function isValidId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-fA-F0-9]{24}$/.test(id);
}

export function getDataDirectory(): string {
  if (resolvedDataDir) {
    return resolvedDataDir;
  }

  const primaryDir = process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR)
    : process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
      ? path.join(os.tmpdir(), 'drivex-data')
      : path.resolve(process.cwd(), 'server/storage/data');

  try {
    if (!fs.existsSync(primaryDir)) {
      fs.mkdirSync(primaryDir, { recursive: true });
    }
    resolvedDataDir = primaryDir;
    return resolvedDataDir;
  } catch {
    const fallbackDir = path.join(os.tmpdir(), 'drivex-data');
    if (!fs.existsSync(fallbackDir)) {
      fs.mkdirSync(fallbackDir, { recursive: true });
    }
    resolvedDataDir = fallbackDir;
    return resolvedDataDir;
  }
}

export async function connectDB(): Promise<void> {
  const dir = getDataDirectory();
  await Promise.all(activeCollections.map((c) => c.init()));
  dbReady = true;
  console.log(`✅ Local JSON data store ready: ${dir}`);
}

export function isDBReady(): boolean {
  return dbReady;
}

export async function closeDB(): Promise<void> {
  await Promise.all(activeCollections.map((c) => c.flush()));
  dbReady = false;
}

export class JsonCollection<T extends BaseRecord> {
  private readonly fileName: string;
  private readonly dateFields: (keyof T)[];
  private cache: T[] | null = null;
  private queue: Promise<any> = Promise.resolve();

  constructor(fileName: string, dateFields: (keyof T)[] = []) {
    this.fileName = fileName;
    this.dateFields = Array.from(new Set<keyof T>(['createdAt', 'updatedAt', ...dateFields]));
    activeCollections.push(this);
  }

  private getFilePath(): string {
    return path.join(getDataDirectory(), this.fileName);
  }

  private cloneRecord(record: T): T {
    const copy: any = { ...record };
    for (const key of Object.keys(copy)) {
      const val = copy[key];
      if (val instanceof Date) {
        copy[key] = new Date(val.getTime());
      } else if (Array.isArray(val)) {
        copy[key] = [...val];
      }
    }
    return copy as T;
  }

  private hydrateRecord(raw: any): T {
    const hydrated: any = { ...raw };
    for (const field of this.dateFields) {
      const val = hydrated[field];
      if (val !== undefined && val !== null && !(val instanceof Date)) {
        const parsed = new Date(val);
        if (!Number.isNaN(parsed.getTime())) {
          hydrated[field] = parsed;
        }
      }
    }
    return hydrated as T;
  }

  private async loadFromDisk(): Promise<T[]> {
    if (this.cache !== null) {
      return this.cache;
    }

    const filePath = this.getFilePath();
    if (!fs.existsSync(filePath)) {
      this.cache = [];
      return this.cache;
    }

    const rawText = await fs.promises.readFile(filePath, 'utf-8');
    if (!rawText.trim()) {
      this.cache = [];
      return this.cache;
    }

    const parsed = JSON.parse(rawText);
    if (!Array.isArray(parsed)) {
      this.cache = [];
      return this.cache;
    }

    this.cache = parsed.map((item) => this.hydrateRecord(item));
    return this.cache;
  }

  private async persistToDisk(records: T[]): Promise<void> {
    const filePath = this.getFilePath();
    const payload = JSON.stringify(records, null, 2);
    const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;

    await fs.promises.writeFile(tmpPath, payload, 'utf-8');
    try {
      await fs.promises.rename(tmpPath, filePath);
    } catch {
      // Fallback for Windows transient rename locks
      await fs.promises.writeFile(filePath, payload, 'utf-8');
      await fs.promises.unlink(tmpPath).catch(() => {});
    }
  }

  private enqueue<R>(task: () => Promise<R>): Promise<R> {
    const run = this.queue.then(task, task);
    this.queue = run.catch(() => {});
    return run;
  }

  async init(): Promise<void> {
    await this.enqueue(async () => {
      await this.loadFromDisk();
    });
  }

  async flush(): Promise<void> {
    await this.queue;
  }

  async getAll(): Promise<T[]> {
    return this.enqueue(async () => {
      const records = await this.loadFromDisk();
      return records.map((r) => this.cloneRecord(r));
    });
  }

  async findMany(predicate: (item: T) => boolean): Promise<T[]> {
    return this.enqueue(async () => {
      const records = await this.loadFromDisk();
      return records.filter(predicate).map((r) => this.cloneRecord(r));
    });
  }

  async findOne(predicate: (item: T) => boolean): Promise<T | null> {
    return this.enqueue(async () => {
      const records = await this.loadFromDisk();
      const found = records.find(predicate);
      return found ? this.cloneRecord(found) : null;
    });
  }

  async findById(id: string): Promise<T | null> {
    if (!isValidId(id)) return null;
    return this.findOne((item) => item._id === id);
  }

  async count(predicate: (item: T) => boolean): Promise<number> {
    return this.enqueue(async () => {
      const records = await this.loadFromDisk();
      let total = 0;
      for (const item of records) {
        if (predicate(item)) total++;
      }
      return total;
    });
  }

  async create(
    data: Omit<T, '_id' | 'createdAt' | 'updatedAt'> & Partial<Pick<T, '_id' | 'createdAt' | 'updatedAt'>>
  ): Promise<T> {
    return this.enqueue(async () => {
      const records = await this.loadFromDisk();
      const now = new Date();
      const record = this.hydrateRecord({
        ...data,
        _id: data._id || generateId(),
        createdAt: data.createdAt || now,
        updatedAt: data.updatedAt || now,
      });
      records.push(record);
      await this.persistToDisk(records);
      return this.cloneRecord(record);
    });
  }

  async insertMany(
    items: (Omit<T, '_id' | 'createdAt' | 'updatedAt'> & Partial<Pick<T, '_id' | 'createdAt' | 'updatedAt'>>)[]
  ): Promise<T[]> {
    if (items.length === 0) return [];
    return this.enqueue(async () => {
      const records = await this.loadFromDisk();
      const now = new Date();
      const created: T[] = [];
      for (const item of items) {
        const record = this.hydrateRecord({
          ...item,
          _id: item._id || generateId(),
          createdAt: item.createdAt || now,
          updatedAt: item.updatedAt || now,
        });
        records.push(record);
        created.push(this.cloneRecord(record));
      }
      await this.persistToDisk(records);
      return created;
    });
  }

  async updateById(id: string, updater: Partial<T> | ((existing: T) => Partial<T>)): Promise<T | null> {
    if (!isValidId(id)) return null;
    return this.enqueue(async () => {
      const records = await this.loadFromDisk();
      const idx = records.findIndex((item) => item._id === id);
      if (idx === -1) return null;

      const existing = records[idx];
      const patch = typeof updater === 'function' ? updater(this.cloneRecord(existing)) : updater;
      const updated = this.hydrateRecord({
        ...existing,
        ...patch,
        _id: existing._id,
        createdAt: existing.createdAt,
        updatedAt: new Date(),
      });
      records[idx] = updated;
      await this.persistToDisk(records);
      return this.cloneRecord(updated);
    });
  }

  async save(doc: T): Promise<T> {
    const updated = await this.updateById(doc._id, doc);
    if (!updated) {
      throw new Error(`Record not found for save: ${doc._id}`);
    }
    return updated;
  }

  async upsert(
    predicate: (item: T) => boolean,
    createData: () => Omit<T, '_id' | 'createdAt' | 'updatedAt'>,
    updateData: Partial<T>
  ): Promise<T> {
    return this.enqueue(async () => {
      const records = await this.loadFromDisk();
      const idx = records.findIndex(predicate);
      const now = new Date();

      if (idx !== -1) {
        const existing = records[idx];
        const updated = this.hydrateRecord({
          ...existing,
          ...updateData,
          _id: existing._id,
          createdAt: existing.createdAt,
          updatedAt: now,
        });
        records[idx] = updated;
        await this.persistToDisk(records);
        return this.cloneRecord(updated);
      }

      const created = this.hydrateRecord({
        ...createData(),
        ...updateData,
        _id: generateId(),
        createdAt: now,
        updatedAt: now,
      });
      records.push(created);
      await this.persistToDisk(records);
      return this.cloneRecord(created);
    });
  }

  async deleteById(id: string): Promise<boolean> {
    if (!isValidId(id)) return false;
    return this.enqueue(async () => {
      const records = await this.loadFromDisk();
      const next = records.filter((item) => item._id !== id);
      if (next.length === records.length) return false;
      this.cache = next;
      await this.persistToDisk(next);
      return true;
    });
  }

  async deleteMany(predicate: (item: T) => boolean): Promise<number> {
    return this.enqueue(async () => {
      const records = await this.loadFromDisk();
      const next = records.filter((item) => !predicate(item));
      const deletedCount = records.length - next.length;
      if (deletedCount > 0) {
        this.cache = next;
        await this.persistToDisk(next);
      }
      return deletedCount;
    });
  }
}
