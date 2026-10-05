import mongoose from 'mongoose';

let cachedPromise: Promise<typeof mongoose> | null = null;

/**
 * Safely mask credentials in MongoDB URI for logging
 */
function maskURI(uri?: string): string {
  if (!uri) return 'undefined';
  return uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@');
}

export const connectDB = async (): Promise<void> => {
  // If already connected, reuse existing connection
  if (mongoose.connection.readyState === 1) {
    return;
  }

  // If connection is currently in progress, wait for it
  if (mongoose.connection.readyState === 2 && cachedPromise) {
    await cachedPromise;
    return;
  }

  const primaryURI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/drivex';

  try {
    cachedPromise = mongoose.connect(primaryURI, {
      bufferCommands: true,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    });
    const conn = await cachedPromise;
    console.log(`✅ MongoDB connected successfully: ${conn.connection.host}/${conn.connection.name}`);
    return;
  } catch (primaryErr: any) {
    cachedPromise = null;
    const isDev = process.env.NODE_ENV !== 'production';
    const localURI = 'mongodb://127.0.0.1:27017/drivex';

    // In local development, if remote URI fails (e.g. IP whitelist / network), attempt local fallback
    if (isDev && primaryURI !== localURI) {
      console.warn(`⚠️ Failed to connect to primary MongoDB (${maskURI(primaryURI)}): ${primaryErr.message}`);
      console.log(`🔄 Attempting fallback to local MongoDB instance (${localURI})...`);
      try {
        cachedPromise = mongoose.connect(localURI, {
          bufferCommands: true,
          maxPoolSize: 10,
          serverSelectionTimeoutMS: 3000,
        });
        const conn = await cachedPromise;
        console.log(`✅ MongoDB connected successfully via local fallback: ${conn.connection.host}/${conn.connection.name}`);
        return;
      } catch (fallbackErr: any) {
        cachedPromise = null;
        console.error(`❌ Local MongoDB fallback also failed: ${fallbackErr.message}`);
      }
    } else {
      console.error(`❌ MongoDB connection error (${maskURI(primaryURI)}):`, primaryErr.message || primaryErr);
    }

    throw primaryErr;
  }
};

mongoose.connection.on('disconnected', () => {
  console.warn('⚠️  MongoDB disconnected.');
  cachedPromise = null;
});

mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB runtime error:', err);
});
