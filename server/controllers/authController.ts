import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { signToken, setAuthCookie, clearAuthCookie } from '../utils/generateToken.js';

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Register a new user
 * POST /api/auth/register
 */
export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password } = req.body;

    // Validate input fields
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ message: 'Name must be at least 2 characters long' });
      return;
    }

    if (!email || typeof email !== 'string' || !emailRegex.test(email.trim())) {
      res.status(400).json({ message: 'Please provide a valid email address' });
      return;
    }

    if (!password || typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ message: 'Password must be at least 6 characters long' });
      return;
    }

    // Verify database connection state
    if (mongoose.connection.readyState !== 1) {
      console.error('❌ Registration attempt while MongoDB is not connected (readyState:', mongoose.connection.readyState, ')');
      res.status(503).json({ message: 'Database service is currently unavailable. Please verify MongoDB is running.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check for existing user
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      res.status(409).json({ message: 'An account with this email already exists' });
      return;
    }

    // Hash password
    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Create user in database
    const newUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });

    // Generate token and set HTTP-only cookie
    const token = signToken(newUser._id.toString());
    setAuthCookie(res, token);

    // Return safe user representation
    res.status(201).json({
      user: {
        id: newUser._id.toString(),
        name: newUser.name,
        email: newUser.email,
        createdAt: newUser.createdAt,
      },
    });
  } catch (error: any) {
    console.error('Registration error:', error);
    if (error.name === 'MongooseServerSelectionError' || error.name === 'MongoNetworkError') {
      res.status(503).json({ message: 'Database connection failed. Please ensure MongoDB is running.' });
      return;
    }
    res.status(500).json({ message: 'Failed to register user. Please try again later.' });
  }
};

/**
 * Login user
 * POST /api/auth/login
 */
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ message: 'Please provide both email and password' });
      return;
    }

    // Verify database connection state
    if (mongoose.connection.readyState !== 1) {
      console.error('❌ Login attempt while MongoDB is not connected (readyState:', mongoose.connection.readyState, ')');
      res.status(503).json({ message: 'Database service is currently unavailable. Please verify MongoDB is running.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Find user with passwordHash included for verification
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user) {
      // Use generic error message without revealing whether email exists
      res.status(401).json({ message: 'Invalid email or password' });
      return;
    }

    // Compare password with stored hash
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({ message: 'Invalid email or password' });
      return;
    }

    // Generate token and set HTTP-only cookie
    const token = signToken(user._id.toString());
    setAuthCookie(res, token);

    // Return safe user representation
    res.status(200).json({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (error: any) {
    console.error('Login error:', error);
    if (error.name === 'MongooseServerSelectionError' || error.name === 'MongoNetworkError') {
      res.status(503).json({ message: 'Database connection failed. Please ensure MongoDB is running.' });
      return;
    }
    res.status(500).json({ message: 'Failed to log in. Please try again later.' });
  }
};

/**
 * Get current authenticated user
 * GET /api/auth/me
 */
export const getMe = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({ message: 'Not authenticated' });
      return;
    }

    // Verify database connection state
    if (mongoose.connection.readyState !== 1) {
      console.error('❌ GetMe attempt while MongoDB is not connected (readyState:', mongoose.connection.readyState, ')');
      res.status(503).json({ message: 'Database service is currently unavailable. Please verify MongoDB is running.' });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      // Clear cookie if user was deleted or no longer exists
      clearAuthCookie(res);
      res.status(401).json({ message: 'User not found or session expired' });
      return;
    }

    res.status(200).json({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (error: any) {
    console.error('GetMe error:', error);
    if (error.name === 'MongooseServerSelectionError' || error.name === 'MongoNetworkError') {
      res.status(503).json({ message: 'Database connection failed. Please ensure MongoDB is running.' });
      return;
    }
    res.status(500).json({ message: 'Failed to retrieve user profile' });
  }
};

/**
 * Logout user
 * POST /api/auth/logout
 */
export const logout = async (_req: Request, res: Response): Promise<void> => {
  try {
    clearAuthCookie(res);
    res.status(200).json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ message: 'Failed to log out cleanly' });
  }
};
