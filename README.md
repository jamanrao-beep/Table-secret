# Table Secret 🍽️
> Complete Restaurant Operations & Dining Platform by AS 426 Studios

Table Secret is an integrated restaurant operations platform with digital menus, table ordering, real-time waiter dispatch, manager controls, and live business analytics.

---

## 🏗️ Monorepo Architecture

```
Table secret/
├── app/                  # 📱 Mobile App (Expo React Native for iOS & Android)
│   ├── src/              # Screens, components, hooks, auth, state
│   ├── assets/           # Icons, splash screens, branding assets
│   ├── app.json          # Expo project configuration
│   └── package.json      # Mobile dependencies & scripts
│
├── website/              # 🌐 Web Platform (Next.js 16 + Tailwind CSS)
│   ├── app/              # Next.js App Router (pages & web components)
│   ├── components/       # Shared UI components & design system
│   ├── db/               # Database connectors (MySQL & SQLite fallback)
│   ├── lib/              # Client & server utilities
│   └── package.json      # Website dependencies & scripts
│
├── backend/              # ⚡ Standalone Backend (Node.js + MySQL for Hostinger)
│   ├── server.js         # Express HTTP server & route mounting
│   ├── src/db/           # Hostinger MySQL pool & schema.sql (27 tables)
│   ├── src/lib/          # Auth, JWT, mailer, push notifications, rate limiter
│   ├── src/routes/       # 19 REST API modules for all endpoints
│   ├── scripts/          # DB initialization & migration scripts
│   ├── .env.example      # Hostinger environment configuration template
│   ├── HOSTINGER_DEPLOYMENT_GUIDE.md # 1-click Hostinger setup instructions
│   └── package.json      # Lightweight dependencies (no native builds)
│
└── package.json          # Monorepo workspaces management
```

---

## 🚀 Quick Start

### 1. Standalone Backend (Hostinger / Node.js)
```bash
cd backend
npm install
npm run dev
```
- Access API at `http://localhost:3000`
- Health check: `http://localhost:3000/health`
- See [backend/HOSTINGER_DEPLOYMENT_GUIDE.md](file:///c:/Users/amanr/OneDrive/Desktop/Projects/Table%20secret/backend/HOSTINGER_DEPLOYMENT_GUIDE.md) for Hostinger hPanel instructions.

### 2. Mobile App (iOS / Android)
```bash
cd app
npm install
npm start
```
- Run on Android emulator, iOS simulator, or physical phone via Expo Go.
- Point to your backend via `EXPO_PUBLIC_API_URL=https://api.yourdomain.com`.

### 3. Web Platform (Next.js)
```bash
cd website
npm install
npm run dev
```
- Access web platform at `http://localhost:3000`.

---

## 🛡️ Hostinger MySQL Deployment
1. Create a MySQL database and user in Hostinger hPanel.
2. Upload `backend/` files to your Hostinger Node.js app folder.
3. Configure your database credentials in `.env` (refer to `backend/.env.example`).
4. Click **Run NPM Install** in Hostinger Node.js panel.
5. Start the application (`server.js`). All 27 MySQL tables and default Super Admin account will auto-initialize!

---

## 📄 License
ISC © AS 426 Studios
