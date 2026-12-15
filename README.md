# GeoCue

A full-stack web application built with **React 19 + Vite** on the client and **Node.js / Express 5 + MongoDB** on the server.

> **Status:** early development. The current milestone is a complete, secure authentication flow (register, login, session persistence, protected route, logout) that the rest of the app will be built on.

## Features

- **User registration and login** with email and password
- **Password hashing** with `bcryptjs` (10 salt rounds)
- **JWT sessions stored in an `httpOnly` cookie** (24-hour expiry, `secure` in production, `sameSite=lax`), so the token is never exposed to client-side JavaScript
- **Protected API route** (`/api/auth/profile`) guarded by an auth middleware
- **Session restore on page load**: the client checks the profile endpoint and keeps the user signed in
- **Unique email constraint** enforced with a MongoDB index
- Modern, responsive auth UI built with **Tailwind CSS v4** (login/register toggle, show/hide password, loading and error states)

## Tech Stack

| Layer    | Technologies |
|----------|--------------|
| Client   | React 19, Vite, Tailwind CSS 4, ESLint |
| Server   | Node.js (ES modules), Express 5, cookie-parser, CORS |
| Auth     | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` |
| Database | MongoDB (official Node.js driver) |

## Project Structure

```
geo-cue/
├── client/                 # React + Vite front end
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── components/
│   │       └── AuthForm.jsx    # Login / register / profile UI
│   └── vite.config.js
└── server/                 # Express API
    ├── server.js               # App entry point (CORS, cookies, routes)
    ├── db/connection.js        # MongoDB connection + unique email index
    ├── middleware/
    │   └── authMiddleware.js   # Verifies the JWT cookie
    └── routes/
        └── auth.js             # /register, /login, /logout, /profile
```

## API

Base URL: `http://localhost:5050/api/auth`

| Method | Endpoint    | Description                              | Auth |
|--------|-------------|------------------------------------------|------|
| POST   | `/register` | Create a user and start a session        | No   |
| POST   | `/login`    | Validate credentials and start a session | No   |
| POST   | `/logout`   | Clear the session cookie                 | No   |
| GET    | `/profile`  | Return the signed-in user                | Yes  |

## Getting Started

### Prerequisites

- Node.js 20+
- A MongoDB database (local or MongoDB Atlas)

### 1. Server

```bash
cd server
npm install
```

Create `server/.env`:

```env
PORT=5050
MONGODB_URI=<your MongoDB connection string>
JWT_SECRET=<a long random string>
NODE_ENV=development
```

Run it:

```bash
npm start
```

### 2. Client

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173. The server's CORS policy allows this origin with credentials.

## Roadmap

- Build the core GeoCue features on top of the authentication layer
- Move the API base URL to an environment variable
- Add input validation and automated tests

## Author

**Noam Lavi** · [GitHub](https://github.com/nlnl03)


**Nadav Meir** · [GitHub](https://github.com/nadavxmeir)
