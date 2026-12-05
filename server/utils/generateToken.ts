import { CookieOptions, Response } from 'express';
import jwt from 'jsonwebtoken';

const COOKIE_NAME = 'token';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const getCookieOptions = (res: Response): CookieOptions => {
  const isProduction = process.env.NODE_ENV === 'production';
  const req = res.req;
  const origin = req?.headers?.origin;
  const host = req?.get('host');
  const forwardedProto = req?.headers?.['x-forwarded-proto'];
  const isHttps =
    Boolean(req?.secure) ||
    forwardedProto === 'https' ||
    (Array.isArray(forwardedProto) && forwardedProto.includes('https'));

  let isCrossOrigin = false;
  if (origin && host) {
    try {
      isCrossOrigin = new URL(origin).host !== host;
    } catch {
      isCrossOrigin = false;
    }
  }

  // Cross-origin requests with credentials require SameSite=None and Secure
  const useCrossSiteCookie = isProduction && isCrossOrigin && isHttps;

  return {
    httpOnly: true, // Prevents client-side JavaScript access (XSS mitigation)
    secure: useCrossSiteCookie ? true : isProduction, // HTTPS only in production
    sameSite: useCrossSiteCookie ? 'none' : 'lax',
    path: '/',
  };
};

export const signToken = (userId: string): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured in environment variables');
  }

  // Token expires in 7 days
  return jwt.sign({ userId }, secret, {
    expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn'],
  });
};

export const setAuthCookie = (res: Response, token: string): void => {
  res.cookie(COOKIE_NAME, token, {
    ...getCookieOptions(res),
    maxAge: SEVEN_DAYS_MS,
  });
};

export const clearAuthCookie = (res: Response): void => {
  res.clearCookie(COOKIE_NAME, getCookieOptions(res));
};
