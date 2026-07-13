# NESCON — Event Management System

A full-stack event management system for organizing conferences and competitions:
event scheduling, participant registration, payments, venue management, and judge scoring.

Built with **Node.js + Express** (backend), **vanilla HTML/CSS/JS** (frontend), and
**PostgreSQL** (database). The Express server also serves the frontend, so you only run
one process.

---

## Tech Stack

| Layer     | Technology                                      |
|-----------|-------------------------------------------------|
| Backend   | Node.js, Express, JSON Web Tokens (JWT), bcrypt |
| Frontend  | HTML, CSS (Tailwind via CDN), vanilla JavaScript|
| Database  | PostgreSQL                                       |

---

## Project Structure

```
.
├── backend/                 ← Express API server (also serves the frontend)
│   ├── src/
│   │   ├── config/          ← PostgreSQL connection pool
│   │   ├── controllers/     ← Business logic (auth, events, judges, payments…)
│   │   ├── middleware/      ← JWT auth + error handling
│   │   ├── routes/          ← API route definitions
│   │   └── main.js          ← Entry point
│   ├── .env.example         ← Template for environment variables (copy to .env)
│   └── package.json
├── frontend/                ← Static pages served by the backend
│   ├── login.html           ← Landing / login page
│   ├── signup.html
│   ├── events.html
│   ├── admin_dashboard.html
│   ├── participant_dashboard.html
│   ├── judging.html
│   └── venues.html
├── NESCON_schema.sql        ← Database schema + seed data
├── DatabaseProjectSchema.jpg← ER / schema diagram
└── README.md
```

---

## Getting Started

### Prerequisites

- **Node.js** v18 or newer
- **PostgreSQL** v14 or newer, running locally

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git
cd YOUR_REPO
```

### 2. Create the database

```bash
psql -U postgres -c "CREATE DATABASE nescon_db;"
psql -U postgres -d nescon_db -f NESCON_schema.sql
```

### 3. Configure environment variables

The repo ships a template — copy it and fill in your own values:

```bash
cd backend
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
```

Then edit `backend/.env`:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=nescon_db
DB_USER=postgres
DB_PASSWORD=your_postgres_password   # ← your local Postgres password
JWT_SECRET=any_long_random_string    # ← used to sign login tokens
PORT=3000
```

> `.env` is git-ignored and never committed — keep your real secrets there.

### 4. Install dependencies and run

```bash
npm install     # run inside backend/
npm start       # or: node src/main.js  (use npm run dev for auto-reload)
```

### 5. Open the app

Visit **http://localhost:3000**

---

## How It Works

1. You open `http://localhost:3000` → Express serves `frontend/login.html`.
2. You sign up or log in → the frontend calls `POST /api/auth/signup` or `/api/auth/login`.
3. The backend validates credentials and returns a **JWT token**.
4. The frontend stores the token and sends it on every request as
   `Authorization: Bearer <token>`.
5. **Role-based redirects** send each user to the right dashboard:

   | Role          | Lands on                     | Can do                                  |
   |---------------|------------------------------|-----------------------------------------|
   | `admin`       | `admin_dashboard.html`       | Manage venues, view all data            |
   | `organizer`   | `events.html`                | Create / edit events                    |
   | `participant` | `participant_dashboard.html` | Register for events, pay fees           |
   | `judge`       | `judging.html`               | Score registrations, view leaderboard   |

---

## API Reference

| Method | Endpoint                         | Auth Required | Description                |
|--------|----------------------------------|---------------|----------------------------|
| POST   | `/api/auth/signup`               | No            | Create a new account       |
| POST   | `/api/auth/login`                | No            | Log in, receive JWT token  |
| GET    | `/api/events`                    | No            | List all events            |
| GET    | `/api/events/:id`                | No            | Get event details          |
| POST   | `/api/events`                    | Organizer     | Create an event            |
| PUT    | `/api/events/:id`                | Organizer     | Update an event            |
| DELETE | `/api/events/:id`                | Admin         | Delete an event            |
| GET    | `/api/venues`                    | No            | List venues                |
| POST   | `/api/venues`                    | Admin         | Create a venue             |
| DELETE | `/api/venues/:id`                | Admin         | Delete a venue             |
| POST   | `/api/registrations`             | Participant   | Register for an event      |
| GET    | `/api/registrations/my`          | Participant   | List my registrations      |
| GET    | `/api/registrations/event/:id`   | Org / Admin   | List event registrations   |
| POST   | `/api/payments`                  | Participant   | Record a payment           |
| POST   | `/api/judges/assign`             | Admin         | Assign a judge to an event |
| POST   | `/api/judges/score`              | Judge         | Submit a score             |
| GET    | `/api/judges/scores/:eventId`    | Authenticated | Event leaderboard          |
| GET    | `/api/reports/participants/:id`  | Org / Admin   | Participant report         |
| GET    | `/api/reports/revenue/:id`       | Admin         | Revenue report             |
| GET    | `/api/reports/results/:id`       | No            | Results / leaderboard      |
| GET    | `/api/health`                    | No            | Health check               |

---

## Notes

- The seed data in `NESCON_schema.sql` includes sample users with pre-hashed passwords.
  To test login, create fresh accounts through the signup page.
- `node_modules/` and `.env` are intentionally excluded from the repo. Anyone cloning
  the project regenerates dependencies with `npm install` and creates their own `.env`
  from `.env.example`.
