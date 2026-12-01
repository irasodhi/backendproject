# ⚛️ CampusFind React Client

Modern Vite + React Single Page Application (SPA) for **CampusFind**.

## 🚀 Quick Start

### 1. Install Dependencies
From the project root:
```bash
npm run client:install
```
Or inside the `client` directory:
```bash
cd client
npm install
```

### 2. Start Backend Server
In another terminal (or background):
```bash
cd backend
npm start
```
*(The backend runs on `http://localhost:5000`)*

### 3. Start React Development Server
From the root directory:
```bash
npm run client:dev
```
Or inside the `client` directory:
```bash
cd client
npm run dev
```
Open **`http://localhost:5173`** in your browser.

---

## 📁 Architecture

- `src/main.jsx`: Application bootstrap with React Router & AuthProvider.
- `src/App.jsx`: Main routing table.
- `src/context/AuthContext.jsx`: Authentication state (login, signup, logout, session persistence).
- `src/services/api.js`: REST API client communicating with `/api` endpoints.
- `src/services/matching.js`: 6-factor multi-attribute similarity matching algorithm.
- `src/components/`:
  - `Navbar.jsx`: Header navigation bar with real-time notification bell & user badge.
  - `Footer.jsx`: Dark emerald footer.
  - `NotificationDropdown.jsx`: In-app notification center flyout.
  - `ChatModal.jsx`: Direct claimant-finder handover messaging.
  - `QRPassModal.jsx`: Tamper-proof QR Handover Pass and 6-digit PIN generator.
- `src/pages/`:
  - `Home.jsx`: Landing page with live AI similarity simulator & recent report feed.
  - `Report.jsx`: Multi-step item reporting wizard with zero-knowledge secret proof.
  - `Matches.jsx`: Interactive match engine HUD with confidence threshold slider & claim submission.
  - `Dashboard.jsx`: Recovery dashboard (My Reports, My Claims, Handover Chat, QR Pass).
  - `Admin.jsx`: Campus administrator portal with status override & moderation controls.
  - `Login.jsx` & `Signup.jsx`: Student authentication.

