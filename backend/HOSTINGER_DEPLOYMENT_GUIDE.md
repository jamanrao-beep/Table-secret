# 🚀 Table Secret - Hostinger Backend Deployment Guide

This guide shows you how to deploy the standalone Table Secret backend on Hostinger using **Node.js** and **Hostinger MySQL / MariaDB**.

---

## 📋 Table of Contents
1. [Overview](#1-overview)
2. [Step 1: Create MySQL Database in Hostinger hPanel](#step-1-create-mysql-database-in-hostinger-hpanel)
3. [Step 2: Set Up Node.js Application in Hostinger](#step-2-set-up-nodejs-application-in-hostinger)
4. [Step 3: Upload the Backend Files](#step-3-upload-the-backend-files)
5. [Step 4: Configure Environment Variables (.env)](#step-4-configure-environment-variables-env)
6. [Step 5: Install Dependencies & Start the App](#step-5-install-dependencies--start-the-app)
7. [Step 6: Connect Mobile App & Website to the Backend](#step-6-connect-mobile-app--website-to-the-backend)
8. [Health Checks & Verification](#health-checks--verification)

---

## 1. Overview
The backend is a lightweight, high-performance Node.js & Express API with:
- Zero native compilation dependencies (uses standard Node `crypto.scrypt` and `mysql2`).
- 27 ready MySQL tables with auto-migration on startup.
- Full CORS support for web frontend and mobile apps.
- Automatic Super Admin account seeding on first run.

---

## Step 1: Create MySQL Database in Hostinger hPanel
1. Log into your **Hostinger hPanel**.
2. Go to **Databases** > **MySQL Databases**.
3. Create a new database:
   - **Database Name**: e.g. `u123456789_tablesecret`
   - **Username**: e.g. `u123456789_tableuser`
   - **Password**: *Create a strong password and save it*.
4. Note down the Database Name, Username, and Password.
5. (Optional) Open **phpMyAdmin** for your database, click **Import**, select `src/db/schema.sql`, and click **Go**.  
   *(Note: The server also auto-runs migrations on startup, so this step is optional).*

---

## Step 2: Set Up Node.js Application in Hostinger
1. In hPanel, search for **Node.js** or go to **Advanced** > **Node.js**.
2. Click **Create Application**:
   - **Node.js version**: Choose `20.x` or `18.x` (LTS recommended).
   - **Application mode**: `Production`.
   - **Application root**: e.g., `/public_html` or `/backend` or `/domains/api.yourdomain.com/public_html`.
   - **Application startup file**: `server.js`.
3. Click **Create**.

---

## Step 3: Upload the Backend Files
1. Open Hostinger **File Manager** (or use FTP / Git):
2. Navigate to your application root directory.
3. Upload all files from the `Table secret/backend/` folder:
   - `server.js`
   - `package.json`
   - `src/` (including `db/`, `lib/`, `routes/`)
   - `scripts/`
   *(Do NOT upload local `node_modules` — Hostinger will install them cleanly).*

---

## Step 4: Configure Environment Variables (.env)
1. Inside your application root on Hostinger, create a `.env` file (or edit `.env.example` and rename it to `.env`):
```env
PORT=3000
NODE_ENV=production
SESSION_SECRET=create_a_long_random_secret_key_here_1234567890

# Hostinger MySQL Database
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=u123456789_tableuser
MYSQL_PASSWORD=your_database_password
MYSQL_DATABASE=u123456789_tablesecret
MYSQL_SSL=false
MYSQL_CONNECTION_LIMIT=10

# Super Admin Account (created on first startup)
ADMIN_EMAIL=admin@tablesecret.com
ADMIN_PASSWORD=your_super_admin_password

# Hostinger Email / SMTP (optional)
SMTP_HOST=smtp.hostinger.com
SMTP_PORT=465
SMTP_USER=support@yourdomain.com
SMTP_PASS=your_email_password
SMTP_FROM=Table Secret <support@yourdomain.com>
```

---

## Step 5: Install Dependencies & Start the App
1. In the Hostinger Node.js control panel, click **Run NPM Install** (or run `npm install` in SSH terminal).
2. Click **Restart Application** or **Start**.

---

## Step 6: Connect Mobile App & Website to the Backend

### Connecting the Mobile App:
In `Table secret/app/.env` (or during build):
```env
EXPO_PUBLIC_API_URL=https://api.yourdomain.com
```
Or in `Table secret/app/app.json`:
```json
{
  "expo": {
    "extra": {
      "apiUrl": "https://api.yourdomain.com"
    }
  }
}
```

### Connecting the Web Frontend:
In `Table secret/website/.env.local`:
```env
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
```

---

## Health Checks & Verification
Once started, test your live backend in your browser or curl:

1. **Root API check**:
   `GET https://api.yourdomain.com/`
   ```json
   {
     "status": "ok",
     "service": "Table Secret Backend API",
     "version": "1.0.0"
   }
   ```

2. **Database & health check**:
   `GET https://api.yourdomain.com/health`
   ```json
   {
     "status": "healthy",
     "database": "connected",
     "uptimeSeconds": 12
   }
   ```

Congratulations! Your Table Secret backend is now running independently on Hostinger.
