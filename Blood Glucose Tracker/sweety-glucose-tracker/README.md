# Sweety – Blood Glucose Tracker

A full-stack blood glucose tracking application that helps users securely record, manage and monitor their daily glucose readings through an interactive dashboard and detailed reports.

## Project Overview

Sweety is a healthcare tracking web application developed using React.js, Node.js, Express.js and PostgreSQL.

It allows users to record up to four blood glucose readings per day, manage their reading history and view daily, month-to-date and previous-month reports.

The application implements JWT-based authentication, bcrypt password hashing, input validation and user-specific data isolation to protect user information.

## Features

- **User Authentication:** Secure registration and login using JWT and bcrypt.
- **Reading Management:** Add, view, update and delete blood glucose readings.
- **Daily Tracking:** Record up to four readings per day across four fixed time slots.
- **Input Validation:** Enforces glucose values between 40 and 600 mg/dL.
- **Duplicate Prevention:** Prevents multiple readings in the same time slot on a given date.
- **Daily Reports:** Displays individual readings and daily statistics.
- **Monthly Reports:** Provides month-to-date and previous-month summaries.
- **Statistics:** Displays highest, lowest, average and total readings.
- **User Data Privacy:** Users can access only their own glucose records.
- **Responsive Interface:** Clean and accessible dashboard for desktop and mobile devices.

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React 19, Vite 8, React Router 7 |
| Styling | CSS |
| Backend | Node.js 20+, Express 5 |
| Database | PostgreSQL 14+ |
| Database Driver | node-postgres (pg) |
| Authentication | JWT |
| Password Security | bcrypt |
| Validation | express-validator |
| API Testing | Node.js Test Runner, Supertest |
| UI Testing | Vitest, React Testing Library |
| Security | Helmet, CORS, Parameterized SQL |

## Screenshots

| Login | Register |
| :---: | :---: |
| <img src="docs/screenshots/01-login.png" alt="Login page" width="100%" /> | <img src="docs/screenshots/02-register.png" alt="Register page" width="100%" /> |

| Dashboard | Reports |
| :---: | :---: |
| <img src="docs/screenshots/04-dashboard.png" alt="Dashboard" width="100%" /> | <img src="docs/screenshots/06-report-daily.png" alt="Daily report" width="100%" /> |

A short demo walkthrough is available at [`docs/recording/sweety-demo.mp4`](docs/recording/sweety-demo.mp4).

## Project Structure

```text
sweety-glucose-tracker/
│
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── test/
│   │   └── utils/
│   ├── vite.config.js
│   └── package.json
│
├── server/
│   ├── config/
│   ├── constants/
│   ├── controllers/
│   ├── db/
│   │   ├── schema.sql
│   │   └── setup.sql
│   ├── middleware/
│   ├── routes/
│   ├── scripts/
│   │   ├── initDb.js
│   │   └── seed.js
│   ├── tests/
│   ├── utils/
│   ├── app.js
│   ├── server.js
│   └── package.json
│
├── docs/
│   ├── screenshots/
│   └── recording/
│
├── .env.example
└── README.md
```

## Getting Started

### Prerequisites

Make sure the following are installed:

- Node.js 20 or newer
- npm 10 or newer
- PostgreSQL 14 or newer (running on port `5432`)
- Git

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd sweety-glucose-tracker
```

### 2. Install Dependencies

Backend:

```bash
cd server
npm install
```

Frontend:

```bash
cd ../client
npm install
```

### 3. Database Configuration

Create the PostgreSQL role and databases using the bootstrap script:

```bash
psql -U postgres -h localhost -p 5432 -f server/db/setup.sql
```

On Windows with PostgreSQL 19, use the full path to `psql.exe` from the project root:

```powershell
& "C:\Program Files\PostgreSQL\19\bin\psql.exe" -U postgres -h localhost -p 5432 -f server\db\setup.sql
```

This creates:

- Role `sweety_user` with password `Sweety@2026`
- Development database `sweety_db`
- Test database `sweety_test_db`

The script is safe to run more than once. If you change the password in `setup.sql`, update `server/.env` too (URL-encode `@` as `%40`).

### 4. Environment Configuration

Create the environment file from the project root:

```powershell
copy .env.example server\.env
```

Configure the required variables in `server/.env`:

```env
PORT=5000
DATABASE_URL=postgresql://sweety_user:Sweety%402026@localhost:5432/sweety_db
TEST_DATABASE_URL=postgresql://sweety_user:Sweety%402026@localhost:5432/sweety_test_db
JWT_SECRET=replace_with_a_long_random_secret_at_least_32_chars
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173
DB_SSL=false
```

Do not upload your actual `.env` file to GitHub.

### 5. Initialize Database and Seed Data

From the server directory:

```bash
cd server
npm run db:init
npm run seed
```

- `db:init` applies `server/db/schema.sql` (creates the `users` and `readings` tables).
- `seed` creates the demo account and sample glucose readings for the previous month, the current month and today.

### 6. Run the Backend

```bash
cd server
npm run dev
```

Backend URL: http://localhost:5000

Useful commands:

| Command | Description |
|---|---|
| `npm run dev` | Start the API with nodemon (auto-reload) |
| `npm start` | Start the API with plain `node server.js` |
| `npm run db:init` | Create/update the database tables |
| `npm run seed` | Create demo account and sample readings |
| `npm test` | Run the backend test suite |

> **Note:** `npm server` is not a valid command. Use `npm run dev` or `npm start`.

### 7. Run the Frontend

Open another terminal:

```bash
cd client
npm run dev
```

Frontend URL: http://localhost:5173

Vite proxies `/api` requests to `http://localhost:5000`, so the browser does not make cross-origin requests during development. Make sure the backend is running before logging in.

### Quick Start with VS Code

The repository includes `.vscode/tasks.json` and `.vscode/launch.json`. Run the task **`dev: full stack`** to start both the API and the client, or use **`db: init + seed`** to prepare the database.

## Demo Account

Use the following credentials to explore the application:

| Field | Details |
|---|---|
| Email | demo@sweety.test |
| Password | Demo@1234 |

The seed script creates sample readings for demonstrating the dashboard and reports, including three readings for today so the `after_dinner` slot is free to test adding a new reading.

## API Endpoints

Base URL: `http://localhost:5000/api`

### Authentication

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register a new user (`name`, `email`, `password`) |
| POST | `/auth/login` | Public | Authenticate a user and return a JWT |
| GET | `/auth/me` | Private | Retrieve the current user |

### Glucose Readings

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/readings` | Private | Retrieve user readings. Optional filters: `?date=YYYY-MM-DD` or `?from=YYYY-MM-DD&to=YYYY-MM-DD` |
| POST | `/readings` | Private | Add a new reading (`reading_date`, `slot`, `value`) |
| PUT | `/readings/:id` | Private | Update a reading |
| DELETE | `/readings/:id` | Private | Delete a reading |

Reading slots: `before_breakfast`, `after_breakfast`, `before_dinner`, `after_dinner`.

### Reports

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/reports/daily?date=YYYY-MM-DD` | Private | Daily report with readings for the selected day |
| GET | `/reports/month-to-date?date=YYYY-MM-DD` | Private | Report from the 1st of the selected date's month through that date |
| GET | `/reports/previous-month?date=YYYY-MM-DD` | Private | Report for the entire calendar month before the selected date |

If `date` is omitted, the API uses today's date. Protected endpoints require JWT authentication using the header:

```http
Authorization: Bearer <token>
```

### Health Check

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Returns `{ "status": "ok", "service": "sweety-glucose-tracker-api" }` |

## Validation Rules

- Name is required and must be 2–100 characters.
- Email must be a valid email address.
- Password must be 8–72 characters.
- Glucose value is required and must be a whole number between 40 and 600 mg/dL.
- Only one reading is allowed per time slot per day.
- Maximum four readings are allowed per day.
- Future dates are not permitted.
- Users can modify or delete only their own readings.

These rules are enforced in the API and backed by PostgreSQL check and unique constraints.

## Reports

The application provides three types of reports:

**1. Daily Report**
- Shows readings for the selected date.
- Displays highest, lowest, average and total readings.
- Lists individual readings and their time slots.

**2. Month-to-Date Report**
- Covers the first day of the selected month through the selected date.
- Displays aggregated glucose statistics.

**3. Previous-Month Report**
- Covers the entire previous calendar month.
- Displays the highest, lowest, average and total readings.

Average values are rounded to one decimal place. Empty periods display a friendly empty state.

## Testing

### Backend Tests

```bash
cd server
npm test
```

The backend test suite covers authentication, validation, CRUD operations, duplicate prevention, user data isolation and report calculations. It requires the test database created by `server/db/setup.sql`.

### Frontend Tests

```bash
cd client
npm test
```

The frontend test suite covers form validation, reading management and report rendering.

### Production Build

```bash
cd client
npm run build
```

**Test coverage:** 69 backend tests and 14 frontend tests, totalling 83 passing tests as documented in this project.

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | API port (default `5000`) |
| `DATABASE_URL` | Yes | PostgreSQL connection string for the development database |
| `TEST_DATABASE_URL` | Yes (for tests) | PostgreSQL connection string for the test database |
| `JWT_SECRET` | Yes | Long random string used to sign JWT access tokens (32+ characters) |
| `JWT_EXPIRES_IN` | No | Token lifetime (default `7d`) |
| `CLIENT_ORIGIN` | No | Allowed CORS origin(s), comma-separated (default `http://localhost:5173`) |
| `DB_SSL` | No | Set to `true` only when PostgreSQL requires SSL (default `false`) |

## Security

- Passwords are securely hashed using bcrypt.
- JWT authentication protects private API endpoints.
- SQL queries use parameterized statements.
- User-specific database queries prevent unauthorized access.
- PostgreSQL constraints enforce important data validation rules.
- Helmet and CORS provide additional API security.
- API errors never expose stack traces or database details.

## Troubleshooting

| Problem | Cause / Fix |
|---|---|
| `Unknown command: "server"` | `npm server` is not a script. Run `npm run dev` (or `npm start`) from the `server` folder. |
| `password authentication failed for user "sweety_user"` or `Role "sweety_user" does not exist` | The database bootstrap has not been run. Run `server/db/setup.sql` as the `postgres` superuser (step 3). |
| `The database in DATABASE_URL does not exist yet` | Run `server/db/setup.sql` to create `sweety_db` and `sweety_test_db`. |
| `Tables are missing. Run "npm run db:init"` | Run `npm run db:init` from the `server` folder before `npm run seed`. |
| `Cannot reach the server. Is the API running?` on the login page | Start the backend first with `npm run dev` in `server`. |
| `EADDRINUSE: address already in use :::5000` | Another API process is running. Stop it or change `PORT` in `server/.env`. |
| `Found another Vite dev process for this project` | The client dev server is already running at http://localhost:5173 — open that URL instead of starting a second copy. |
| `[db] Could not connect to PostgreSQL` at server startup | Make sure the PostgreSQL service is running and `DATABASE_URL` in `server/.env` is correct. |

## Assumptions and Future Improvements

- The application supports individual user accounts.
- Each user can record up to four glucose readings per day.
- Glucose values are stored in mg/dL.
- Reports are generated using PostgreSQL aggregate queries.

Future improvements:

- Add graphical glucose trend analysis.
- Implement email notifications and reminders.
- Add Docker-based deployment.
- Introduce doctor and patient account management.
- Improve production authentication with secure refresh-token handling.

## Author

**Deepika B**

Junior Full Stack Developer | React.js | Node.js | Express.js | PostgreSQL

Developed as part of the Kenpath Junior Full Stack Developer assignment – December 2026.
