# Implementation Plan - DriveX Step 2: Authentication & User Architecture

This plan establishes a real backend, MongoDB database connection, JWT-based user authentication using secure HTTP-only cookies, protected route access, and an authentication-aware React frontend.

---

## User Review Required

> [!IMPORTANT]
> **Strict Boundaries for Step 2**:
> - Real user authentication, database persistence (MongoDB), password hashing (bcrypt), and session management will be added.
> - **No** file uploads, cloud storage, file/folder database models, sharing, permissions, or AI/RAG will be added in this stage.
> - The files and folders in the dashboard remain mock data, cleanly separated from the real authentication and user profile.

---

## Proposed Architecture & File Structure

```
DriveX/
├── server/
│   ├── config/
│   │   └── db.ts                # MongoDB connection handler using Mongoose
│   ├── controllers/
│   │   └── authController.ts    # register, login, getMe, logout logic
│   ├── middleware/
│   │   └── authMiddleware.ts    # JWT verification via HTTP-only cookie or Bearer header
│   ├── models/
│   │   └── User.ts              # Mongoose User schema (name, normalized email, passwordHash)
│   ├── routes/
│   │   └── authRoutes.ts        # POST /register, POST /login, GET /me, POST /logout
│   ├── utils/
│   │   └── generateToken.ts     # JWT signing & HTTP-only cookie attachment helper
│   └── server.ts                # Express app entry (CORS, cookies, error handling, /api/health)
├── src/
│   ├── api/
│   │   └── authApi.ts           # Centralized API fetch layer with credentials: 'include'
│   ├── context/
│   │   └── AuthContext.tsx      # React AuthContext (user, loading, login, register, logout)
│   ├── types/
│   │   ├── auth.ts              # User, AuthResponse, RegisterData, LoginData interfaces
│   │   └── drive.ts             # Existing Step 1 interfaces (preserved)
│   ├── components/
│   │   ├── auth/
│   │   │   ├── LoginPage.tsx    # DriveX-branded login screen with validation & error alerts
│   │   │   └── RegisterPage.tsx # DriveX-branded registration screen
│   │   └── layout/
│   │       ├── TopBar.tsx       # Updated to display real authenticated user & handle logout
│   │       └── AppShell.tsx     # Updated to forward user & logout handlers
│   ├── App.tsx                  # Conditional rendering: Auth guard -> Dashboard vs Login/Register
│   └── main.tsx                 # Root mount wrapped in AuthProvider
├── .env                         # Server & client environment variables (gitignored)
├── .env.example                 # Template for required environment variables
├── .gitignore                   # Ensure .env is ignored
├── tsconfig.server.json         # TypeScript configuration for server
├── tsconfig.json                # Updated root references including tsconfig.server.json
└── package.json                 # Updated scripts & backend dependencies
```

---

## Proposed Implementation Details

### 1. Dependencies & Scripts
- Install backend dependencies: `express`, `mongoose`, `jsonwebtoken`, `bcryptjs`, `cookie-parser`, `cors`, `dotenv`.
- Install dev dependencies: `@types/express`, `@types/jsonwebtoken`, `@types/bcryptjs`, `@types/cookie-parser`, `@types/cors`, `tsx`.
- Update `package.json` scripts:
  - `"dev"`: `"vite"` (frontend)
  - `"server"`: `"tsx watch server/server.ts"` (backend)
  - `"dev:all"`: `"npm run server & npm run dev"` (or concurrent runner)

### 2. Configuration & Database Connection
- Create `.env` and `.env.example`:
  ```env
  PORT=5000
  MONGODB_URI=mongodb://127.0.0.1:27017/drivex
  JWT_SECRET=replace_with_a_long_random_secret
  JWT_EXPIRES_IN=7d
  CLIENT_URL=http://localhost:5173
  NODE_ENV=development
  ```
- Ensure `.env` is listed in `.gitignore`.
- Create `server/config/db.ts`:
  - Connect via `mongoose.connect(process.env.MONGODB_URI)`.
  - Handle connection events (`connected`, `error`, `disconnected`) with clean logging.
  - Fail gracefully if MongoDB is unreachable without crashing the entire Node process abruptly.

### 3. User Model (`server/models/User.ts`)
- Schema fields:
  - `name`: String, required, trim, minlength 2, maxlength 50.
  - `email`: String, required, unique, lowercase, trim, regex validated.
  - `passwordHash`: String, required, select: false (never included in queries by default).
  - Timestamps (`createdAt`, `updatedAt`).
- Schema methods / transform:
  - `toJSON` transform to guarantee `passwordHash` and `__v` are stripped before serialization.

### 4. JWT & Authentication Controller
- `server/utils/generateToken.ts`:
  - Signs JWT payload: `{ userId: user._id }`.
  - Sets HTTP-only cookie named `token`:
    - `httpOnly: true` (prevents client-side JS access).
    - `secure: process.env.NODE_ENV === 'production'` (HTTPS in prod).
    - `sameSite: 'lax'` (CSRF mitigation).
    - `maxAge: 7 * 24 * 60 * 60 * 1000` (7 days).
- `server/middleware/authMiddleware.ts`:
  - Reads token strictly from `req.cookies.token` (pure HTTP-only cookie authentication; no Bearer tokens).
  - Verifies token using `jwt.verify` with `JWT_SECRET`.
  - Attaches `req.userId` to Express request.
  - Returns clean 401 `{ message: "Not authenticated, token missing or invalid" }`.
- `server/controllers/authController.ts`:
  - `register`:
    - Validates name, email, password (min 6 chars).
    - Checks duplicate email (returns 409 Conflict with generic safe message).
    - Hashes password using `bcryptjs.hash(password, 12)`.
    - Creates user and issues HTTP-only cookie.
    - Returns `{ user: { id, name, email, createdAt } }` (status 201).
  - `login`:
    - Validates email and password presence.
    - Finds user with `passwordHash` selected.
    - Compares password with `bcryptjs.compare`.
    - If invalid, returns 401 `"Invalid email or password"` without disclosing whether the email exists.
    - Issues HTTP-only cookie.
    - Returns `{ user: { id, name, email, createdAt } }` (status 200).
  - `getMe`:
    - Reads `req.userId`, finds user by ID.
    - Returns `{ user: { id, name, email, createdAt } }` (status 200).
  - `logout`:
    - Clears the `token` cookie.
    - Returns `{ message: "Logged out successfully" }` (status 200).

### 5. Express Server Setup (`server/server.ts`)
- Express app with:
  - `express.json()`
  - `cookieParser()`
  - `cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true })`
  - Health check endpoint: `GET /api/health` -> `{ status: "ok", service: "DriveX API" }`
  - Auth routes: `/api/auth/*`
  - Centralized error handling middleware.
- Configure Vite proxy in `vite.config.ts` so `/api` requests from Vite dev server route seamlessly to `http://localhost:5000`.

### 6. Frontend Authentication Layer
- `src/types/auth.ts`: Types for `User`, `AuthResponse`, `LoginCredentials`, `RegisterCredentials`.
- `src/api/authApi.ts`:
  - `login(credentials)`
  - `register(credentials)`
  - `getMe()`
  - `logout()`
  - Uses `credentials: 'include'` for cookie transmission.
  - Catches network failures (e.g. backend offline) and returns user-friendly messages.
- `src/context/AuthContext.tsx`:
  - State: `user`, `loading`, `error`.
  - Calls `getMe()` on initial mount.
  - Exposes `login()`, `register()`, `logout()`.
- `src/components/auth/LoginPage.tsx` & `src/components/auth/RegisterPage.tsx`:
  - Polished DriveX visual identity (matching existing blue accent, Plus Jakarta Sans typography, clean card layout).
  - Inline validation and accessible error feedback.
  - Seamless toggle between Login and Register views.
- `src/App.tsx`:
  - Checks `loading`: renders sleek loading splash if verifying session.
  - If `!user`: renders `LoginPage` or `RegisterPage`.
  - If `user`: renders the protected dashboard.
- `src/components/layout/TopBar.tsx`:
  - Receives authenticated `user` and `logout` handler.
  - Displays user's actual name, email, and initial in the avatar and dropdown.
  - Clicking "Sign out" executes real `logout()`.

---

## Verification Plan

### Automated & Build Checks
1. `npx tsc --noEmit` to verify both frontend and backend TypeScript types pass with 0 errors.
2. `npm run build` to verify the frontend production build passes.

### API & Flow Verification
1. Start Express server: check connection to local MongoDB (`mongodb://127.0.0.1:27017/drivex`).
2. Test `GET /api/health` -> verify `{ status: "ok", service: "DriveX API" }`.
3. Test `POST /api/auth/register` with new user -> verify 201 response, `Set-Cookie` header present, and `passwordHash` is NOT in the response.
4. Test duplicate registration -> verify 409 conflict.
5. Test `POST /api/auth/login` with correct password -> verify 200 response and cookie.
6. Test `POST /api/auth/login` with incorrect password -> verify 401 response.
7. Test `GET /api/auth/me` with cookie -> verify authenticated user returned.
8. Test `GET /api/auth/me` without cookie -> verify 401 unauthorized.
9. Test `POST /api/auth/logout` -> verify cookie is cleared.
10. Test UI interaction:
    - Register new user in browser -> redirects to dashboard with user's name.
    - Refresh page -> session persists via HTTP-only cookie.
    - Log out -> returns to login page; dashboard no longer accessible.
    - Log in again -> dashboard displays authenticated user's name.
