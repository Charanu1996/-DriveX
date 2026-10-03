import express, { Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import folderRoutes from './routes/folderRoutes.js';
import fileRoutes from './routes/fileRoutes.js';
import searchRoutes from './routes/searchRoutes.js';
import shareRoutes from './routes/shareRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import { getSharedWithMe } from './controllers/shareController.js';
import { authenticate } from './middleware/authMiddleware.js';

// 1. Load environment variables
dotenv.config();

// 2. Validate startup environment configuration
function validateEnvironment(): void {
  const isProduction = process.env.NODE_ENV === 'production';
  const required = ['MONGODB_URI', 'JWT_SECRET', 'CLIENT_URL'];
  const missing = required.filter((v) => !process.env[v]);

  if (missing.length > 0) {
    console.error(`❌ FATAL: Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }

  if (isProduction && process.env.JWT_SECRET === 'replace_with_a_long_random_secret') {
    console.error('❌ FATAL: Insecure placeholder JWT_SECRET detected in production environment.');
    process.exit(1);
  }
}

validateEnvironment();

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

// 3. Connect to MongoDB
connectDB();

// 4. Security Headers (Helmet)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }, // Allows previewing blob images and documents
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: false, // Prevents blocking inline previews in client
  })
);

// 5. HTTP Body Limits
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

// 6. Sanitized Request Logging Middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (req.path.startsWith('/api') && req.path !== '/api/health') {
      const statusIcon = res.statusCode >= 500 ? '❌' : res.statusCode >= 400 ? '⚠️' : '✅';
      const userTag = req.userId ? ` [user:${req.userId.slice(-6)}]` : '';
      console.log(
        `${statusIcon} [${new Date().toISOString()}] ${req.method} ${req.path} ${res.statusCode} ${duration}ms${userTag}`
      );
    }
  });
  next();
});

// 7. CORS Configuration supporting credentials (HTTP-only cookies)
app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// 8. Health Check Endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  const isDbConnected = mongoose.connection.readyState === 1;
  const status = isDbConnected ? 'healthy' : 'degraded';
  const statusCode = isDbConnected ? 200 : 503;

  res.status(statusCode).json({
    status,
    service: 'DriveX API',
    database: isDbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    version: '1.0.0',
  });
});

// 9. Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/folders', folderRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/shares', shareRoutes);
app.use('/api/ai', aiRoutes);
app.get('/api/shared-with-me', authenticate, getSharedWithMe);

// 10. 404 handler for undefined routes
app.use((_req: Request, res: Response) => {
  res.status(404).json({ message: 'Route not found' });
});

// 11. Centralized Error Handler (Never leaks internal traces to client)
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled server error:', err);
  const status = err.status || 500;
  const message = status === 500 ? 'Internal server error. Please try again later.' : (err.message || 'An error occurred');
  res.status(status).json({ message });
});

// In Vercel, this module is imported by api/index.ts as a serverless function.
// Keep the listener only for the existing local `npm run server` workflow.
if (!process.env.VERCEL) {
  const server = app.listen(PORT, () => {
    console.log(`🚀 DriveX Server running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
    console.log(`🔗 Allowed Client URL: ${CLIENT_URL}`);
  });

  const handleGracefulShutdown = (signal: string) => {
    console.log(`\n🛑 Received ${signal}. Initiating graceful shutdown...`);
    server.close(async () => {
      console.log('HTTP server closed.');
      try {
        await mongoose.connection.close(false);
        console.log('MongoDB connection closed.');
        process.exit(0);
      } catch (err) {
        console.error('Error during database disconnection:', err);
        process.exit(1);
      }
    });

    setTimeout(() => {
      console.error('Forcefully terminating server after timeout.');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));
}

export default app;
