# ExpensePulse — React + NestJS + MySQL Expense Tracker

Full-stack expense tracking application with a **NestJS + TypeORM + MySQL** backend and a **React + Vite + TypeScript** frontend.

## Features
- **Add, edit, and delete expenses** under a chosen category with amount, date, and optional notes
- **Create & manage categories** with custom colors and icons (plus inline category creation inside the Add Expense modal)
- **Week-wise, Month-wise, and Year-wise views** with:
  - Previous/next period navigation, Today jump, and date picker
  - Interactive spending timeline bar chart (Mon–Sun, Day 1–31, or Jan–Dec)
  - Category breakdown with percentage share and click-to-filter
  - Period-over-period comparison against the prior week, month, or year
- **MySQL persistence** via TypeORM (`categories` and `expenses` tables)

## Project Structure
- `backend/` — NestJS REST API (`/api/categories`, `/api/expenses`, `/api/expenses/summary`, `/api/health`)
- `frontend/` — React + TypeScript UI
- `database/init.sql` — MySQL schema and starter categories
- `docker-compose.yml` — Optional MySQL 8.4 container setup

## Quick Start

### 1. Start MySQL
Option A (Docker):
```bash
docker compose up -d
```

Option B (Local MySQL):
Run `database/init.sql` against your local MySQL server, and update `backend/.env` if your credentials differ from the defaults (`DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_USER=root`, `DB_PASSWORD=root`, `DB_NAME=expense_tracker`).

### 2. Run the NestJS Backend
```bash
cd backend
npm install
npm run start:dev
```
The API runs at `http://localhost:3000/api`.

### 3. Run the React Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.
