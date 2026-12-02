# CampusFind — Campus Lost & Found Recovery System

[![React 18](https://img.shields.io/badge/React-18.3-61dafb.svg)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646cff.svg)](https://vitejs.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-Express%205-339933.svg)](https://expressjs.com/)
[![MongoDB Atlas](https://img.shields.io/badge/Database-MongoDB%20Atlas-47A248.svg)](https://www.mongodb.com/)
[![Recharts](https://img.shields.io/badge/Charts-Recharts-22c55e.svg)](https://recharts.org/)

> A full-stack **MERN + Vite React** campus lost-and-found platform featuring **6-factor similarity matching**, **multi-account session switching**, **finder-controlled claim approvals & meeting scheduling**, **QR Pass & QR Scan handover verification**, **real-time notifications**, and an **Admin analytics console**.

---

## Table of Contents
1. [Key Features](#key-features)
2. [Intelligent Matching Engine](#intelligent-matching-engine)
3. [Project Structure](#project-structure)
4. [Getting Started & Local Setup](#getting-started--local-setup)
5. [Routes & Pages Overview](#routes--pages-overview)
6. [Vercel Deployment](#vercel-deployment)
7. [Tech Stack](#tech-stack)

---

## Key Features

### 1. Multi-Account Authentication & Switching
- JWT-based authentication (`/api/auth/signup`, `/api/auth/login`, `/api/auth/me`, `/api/auth/profile`).
- **Multi-Account Support**: Sign in to multiple accounts simultaneously (`campusfind_accounts` in `localStorage`) and switch seamlessly from the Navbar dropdown without losing sessions.
- Role-based routing for **Students** (`/dashboard`) and **Admins** (`/admin`).

### 2. 3-Step Animated Report Wizard (`Report.jsx`)
- Compact 3-step flow: **1. Item & Color** → **2. Where & When** → **3. Photo & Details**.
- **Live Feed Preview & AI Match Readiness Meter** on the side that updates in real time as fields and photos are added.
- Drag-and-drop image upload, icon-tagged categories & campus zones, color swatches, and click-to-center spotlight card focus.

### 3. Item Match Engine & Neural Photo Inspector (`Matches.jsx`)
- Automatically matches each target report against opposite-status (`LOST` ↔ `FOUND`) active reports.
- **Role-Aware Actions**:
  - **Found items** show **Claim This Item** with a Zero-Knowledge Secret Proof modal.
  - **Lost items** show **Notify Owner** to send a real-time match alert directly to the owner.
- **Neural Photo Inspector**: Clicking any item photo opens an interactive dark-emerald modal with an animated SVG confidence ring and 6-factor glowing weight bars.

### 4. Student Recovery Dashboard (`Dashboard.jsx`)
- Animated count-up stat cards + **Claim Status Bar Chart** (`Recharts`).
- **Claims Received (Finder)**: Review claimant proof, **Approve & Set Meeting Spot** (with campus presets), **Request More Details**, **Reject**, **Mark Returned**, chat directly, and verify handovers using **QR Scan** (`QRScanModal.jsx` with live camera QR scanning & 6-digit PIN fallback).
- **My Claims (Claimant)**: Track claim status, reply with extra proof if requested, **Confirm Meeting**, chat with the finder, and present your **QR Pass** (`QRPassModal.jsx` with deterministic 6-digit PIN).
- **Found Alerts & My Reports**: View notifications, check matches, or delete your own reports.

### 5. Real-Time Notification Center (`Navbar.jsx`, `/api/notifications`)
- Persistent MongoDB `Notification` model with 5-second polling, unread badge counter, mark-all-read on open, clear-all, outside-click dismissal, and automatic close after inactivity.

### 6. Admin Security & Inventory Console (`Admin.jsx`)
- **Interactive Solid Pie Charts** (`Recharts`): Reports & Recovery Breakdown and Category Distribution with click/hover slice expansion and category filter integration.
- **Systemic Recovery Flowchart**: Live 5-stage pipeline (`Reports Filed` → `Active Searching` → `Claims Submitted` → `Approved / Meeting` → `Returned`) with click-to-jump navigation.
- **3 Management Tabs** with pill-based filters (no dropdowns): **Reports**, **Claims**, and **Users** (including role toggles and an inline **Add Account** form).

---

## Intelligent Matching Engine

`client/src/services/matching.js` computes a weighted similarity score across 6 attributes using Levenshtein fuzzy string matching and campus zone proximity:

| Attribute Factor | Max Weight | Evaluation Logic |
| :--- | :---: | :--- |
| **Item Name & Brand NLP** | **25%** | Token overlap, brand recognition, and Levenshtein fuzzy matching for typos. |
| **Category & Device Type** | **20%** | Category alignment + electronics device-type correlation. |
| **Campus Zone Proximity** | **20%** | Exact zone match = 100%; adjacent campus zones = 60–75%; distant = 15–20%. |
| **Color Similarity** | **15%** | Exact match and color-family ontology. |
| **Temporal Date Interval** | **10%** | Time-decay score based on days between lost and found dates. |
| **Semantic Description NLP** | **10%** | Keyword overlap with stop-word filtering. |

---

## Project Structure

```text
campuslostandfound/
├── api/
│   └── index.js                      # Vercel serverless entry (exports backend/server.js)
├── backend/
│   ├── middleware/auth.js            # JWT protect & optionalAuth middleware
│   ├── models/
│   │   ├── User.js                   # User schema (username, useremail, role, contactPhone)
│   │   ├── Report.js                 # Lost/Found Report schema (custom REP-ID, image, status)
│   │   ├── Claim.js                  # Claim schema (proofDetails, meetingDetails, messages)
│   │   └── Notification.js           # Persistent notification schema
│   ├── routes/
│   │   ├── auth.js                   # /api/auth (signup, login, me, profile, users CRUD)
│   │   ├── reports.js                # /api/reports (list, stats, my, create, update, delete)
│   │   ├── claims.js                 # /api/claims (all, mine, create, status, messages, delete)
│   │   └── notifications.js          # /api/notifications (get, create, read-all, clear, delete)
│   ├── seed.js                       # Database seed script
│   └── server.js                     # Express app serving API + client/dist React SPA
├── client/
│   ├── dist/                         # Production Vite build served by Express & Vercel
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx            # Navigation, multi-account switcher & notification bell
│   │   │   ├── Footer.jsx            # Minimal dark-emerald footer
│   │   │   ├── ChatModal.jsx         # Direct finder-claimant handover chat
│   │   │   ├── QRPassModal.jsx       # Claimant 6-digit PIN & QR pass
│   │   │   ├── QRScanModal.jsx       # Finder camera QR scanner & PIN verification
│   │   │   └── NotificationDropdown.jsx
│   │   ├── context/AuthContext.jsx   # Multi-account session & token manager
│   │   ├── pages/
│   │   │   ├── Home.jsx              # Landing page & live campus inventory
│   │   │   ├── Report.jsx            # 3-step animated Report wizard + live preview
│   │   │   ├── Matches.jsx           # Match Engine + Neural Photo Inspector
│   │   │   ├── Dashboard.jsx         # Recovery dashboard + Claim Status bar chart
│   │   │   ├── Admin.jsx             # Admin analytics, flowchart & moderation console
│   │   │   ├── Login.jsx             # Sign-in & Add Account flow
│   │   │   └── Signup.jsx            # Student registration
│   │   └── services/
│   │       ├── api.js                # REST API wrapper (AuthAPI, ReportsAPI, ClaimsAPI, NotificationsAPI)
│   │       └── matching.js           # 6-factor fuzzy similarity engine
│   ├── package.json
│   └── vite.config.js                # Dev proxy (/api -> http://localhost:5000)
├── package.json                      # Root scripts & backend dependencies
├── vercel.json                       # Vercel build/output & SPA/API rewrites
└── README.md
```

---

## Getting Started & Local Setup

### 1. Prerequisites
- **Node.js** v18+
- A **MongoDB Atlas** cluster (ensure your IP or `0.0.0.0/0` is whitelisted under Network Access)

### 2. Configure Environment Variables
Create `backend/.env`:
```env
MONGO_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_jwt_secret_key
PORT=5000
```

### 3. Install Dependencies
```bash
# Install backend dependencies
npm install
cd backend && npm install && cd ..

# Install frontend dependencies (optional if using prebuilt client/dist)
cd client && npm install && cd ..
```

### 4. Run the App (Production Mode — Single Port)
```bash
node backend/server.js
```
Open **[http://localhost:5000](http://localhost:5000)** in your browser. Express serves both the built React SPA (`client/dist`) and all `/api/*` endpoints.

### 5. Run in Development Mode (Optional Hot Reload)
- **Terminal 1 (Backend):** `node backend/server.js`
- **Terminal 2 (Frontend):** `cd client && npm run dev`
- Open **[http://localhost:5173](http://localhost:5173)**

To rebuild the React production bundle after editing `client/src`:
```bash
cd client && npm run build
```

---

## Routes & Pages Overview

| Page | Route | Description |
| :--- | :--- | :--- |
| **Home** | `/` | Hero overview, category explorer, and live campus lost & found feed. |
| **Report Item** | `/report` | 3-step animated wizard for Lost/Found items with live preview & readiness score. |
| **Match Engine** | `/matches` | 6-factor similarity matching, item photos, Claim/Notify actions & Neural Inspector. |
| **Dashboard** | `/dashboard` | Personal recovery hub with Claim Status bar chart, Finder/Claimant actions, Chat & QR Pass/Scan. |
| **Admin Console** | `/admin` | Interactive solid pie charts, systemic recovery flowchart, and Reports/Claims/Users management. |
| **Authentication** | `/login`, `/signup` | Sign in, create accounts, and add multiple simultaneous sessions. |

---

## Vercel Deployment

- `vercel.json` serves the prebuilt React SPA from `client/dist`, rewrites `/api/(.*)` to `api/index.js`, and falls back all frontend routes to `/index.html`.
- Set `MONGO_URI` and `JWT_SECRET` in **Vercel → Project Settings → Environment Variables**.

---

## Tech Stack

- **Frontend**: React 18, React Router v6, Vite, Bootstrap 5, Bootstrap Icons, Recharts
- **Backend**: Node.js, Express 5, Mongoose, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv`
- **Database & Hosting**: MongoDB Atlas, Vercel
