# SlotBook – Clinic Appointment Booking System

SlotBook is a MERN-stack clinic appointment booking application. Patients can register, find providers, view available appointment slots, and book, cancel, or reschedule appointments. Providers can manage their working hours, view their schedules, update appointment statuses, and see basic appointment statistics.

> **Project identity:** This is an appointment booking application. It is not a Todo or task-list application. Its backend uses an `Appointment` MongoDB model and appointment-specific API routes.

## Problem statement

Patients often need a simple way to find an available clinic appointment without calling the clinic. Providers also need a way to manage availability and review their daily schedule. SlotBook brings these workflows into one web application.

## Features

### Patient
- Register and log in using an email address and password.
- View the provider list.
- Select a provider and date to view available time slots.
- Book an available appointment.
- View personal appointments.
- Cancel an upcoming booked appointment.
- Reschedule an appointment to another available slot.

### Provider
- Register and log in with the provider role.
- Configure working days, start hour, end hour, and appointment slot length.
- View appointments for a selected date.
- Mark a booked appointment as completed or no-show.
- Cancel an appointment.
- View appointment totals and status statistics.

### Backend and reliability
- JWT-based authentication.
- Role-based access control for patient and provider operations.
- Password hashing with bcryptjs.
- Request validation and consistent JSON error responses.
- MongoDB persistence through Mongoose.
- A MongoDB unique partial index prevents two active bookings for the same provider and start time.
- Cancelled appointments no longer occupy the unique active-booking index, allowing the slot to be booked again.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 18 |
| Frontend tooling | Vite |
| Backend | Node.js, Express.js |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | JSON Web Token (JWT), bcryptjs |
| API testing | Jest, Supertest |
| Test database | mongodb-memory-server |

## Project architecture

```text

slotbook/
│
├── client/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── api.js
│       ├── App.jsx
│       ├── format.js
│       ├── main.jsx
│       ├── styles.css
│       └── components/
│           ├── AuthForm.jsx
│           ├── PatientView.jsx
│           └── ProviderView.jsx
│
├── server/
│   ├── package.json
│   ├── .env.example
│   ├── src/
│   │   ├── app.js
│   │   ├── index.js
│   │   ├── config/
│   │   │   └── db.js
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   └── utils/
│   └── tests/
│
├── docs/
│   └── code0-evidence/
│       ├── CODE0_EVIDENCE.md
│       └── screenshots/
│
├── README.md
├── API_DOCUMENTATION.md
├── TESTING.md
├── LIMITATIONS.md
└── .gitignore

```

## How appointment booking works

1. A patient signs in and selects a provider and date.
2. The frontend requests the provider's slots from `GET /api/providers/:id/slots?date=YYYY-MM-DD`.
3. The backend generates slots from the provider's saved availability and marks already-booked slots unavailable.
4. The patient selects a slot. The frontend sends `POST /api/appointments` with the provider ID and start time.
5. The backend validates the provider, date, and slot before creating an `Appointment` document in MongoDB.
6. A unique partial index on `{ provider, start }` for documents whose status is `booked` prevents concurrent duplicate active bookings. A duplicate-key conflict is returned as HTTP `409`.

The appointment schema is defined in `server/src/models/Appointment.js`. It stores:
- `provider`: reference to the provider's User document.
- `patient`: reference to the patient's User document.
- `start`: appointment start date and time.
- `reason`: optional appointment reason.
- `status`: `booked`, `cancelled`, `completed`, or `no-show`.

## API endpoints

All endpoints below are prefixed with `/api`. Protected endpoints require a bearer token in the `Authorization` header.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Register a patient or provider |
| POST | `/auth/login` | Public | Log in |
| GET | `/auth/me` | Authenticated | Get current user profile |
| GET | `/providers` | Authenticated | List providers |
| GET | `/providers/:id/slots?date=YYYY-MM-DD` | Authenticated | Get provider slots for a date |
| PUT | `/providers/me/availability` | Provider | Update working availability |
| POST | `/appointments` | Patient | Book an appointment |
| GET | `/appointments/mine` | Authenticated | List the current user's appointments |
| GET | `/appointments/mine?date=YYYY-MM-DD` | Authenticated | List appointments for a date |
| PATCH | `/appointments/:id/cancel` | Appointment owner | Cancel a booked appointment |
| PATCH | `/appointments/:id/reschedule` | Patient | Reschedule an appointment |
| PATCH | `/appointments/:id/status` | Provider | Mark appointment completed or no-show |
| GET | `/appointments/stats` | Provider | Get appointment statistics |

### Example booking request

```http
POST /api/appointments
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "providerId": "PROVIDER_USER_ID",
  "start": "2030-01-07T09:00:00.000Z",
  "reason": "General consultation"
}
```

The date/time above is an example only. A booking must use a future slot generated from the selected provider's configured availability.

## Prerequisites

- Node.js 18 or later.
- npm.
- MongoDB running locally, or a MongoDB Atlas connection string.

## Installation

Open a terminal in the project root.

### 1. Configure the backend

```bash
cd server
npm install
```

Create `server/.env` using `server/.env.example` as a template:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/slotbook
JWT_SECRET=replace-with-a-long-random-secret
```

For MongoDB Atlas, replace `MONGO_URI` with your own connection string. Do not commit `.env` or publish credentials.

### 2. Install frontend dependencies

Open another terminal from the project root:

```bash
cd client
npm install
```

## Run the application

Start MongoDB first.

### Backend

From the `server` directory:

```bash
npm run dev
```

The backend is configured to use port `5000` by default.

### Frontend

From the `client` directory, in a separate terminal:

```bash
npm run dev
```

Vite normally serves the frontend at:

```text
http://localhost:5173
```

The Vite development proxy forwards `/api` requests to `http://localhost:5000`.

## Manual workflow check

1. Open the frontend URL.
2. Register a user with the **provider** role and sign in.
3. Configure working days, hours, and slot duration in the provider view.
4. Open a private/incognito browser window.
5. Register a separate **patient** account and sign in.
6. Select the provider and a date with configured working hours.
7. Book an available slot.
8. Check the appointment in the patient view and provider schedule.
9. Try booking the same slot from another patient account; the second active booking should be rejected.
10. Try cancellation and rescheduling.
11. As the provider, mark an appointment completed or no-show.

## Automated tests and build

### Backend tests

From the `server` directory:

```bash
npm test
```

The test suite includes slot-generation unit tests and API integration tests. The API tests use `mongodb-memory-server`, which may download a MongoDB binary on the first run and therefore needs sufficient disk space and network access.

Coverage represented in the test files includes:
- Registration and login.
- Weak passwords, duplicate email addresses, and invalid credentials.
- Authentication and authorization.
- Provider availability validation.
- Slot listing and availability.
- Booking validation.
- Duplicate booking rejection.
- Ten concurrent booking requests for one slot, expecting one success and nine conflicts.
- Cancellation, rescheduling, appointment status, and statistics.

**Test status:** Not verified in this editing environment. Run the command above on your computer and record the actual result before submission.

### Frontend production build

From the `client` directory:

```bash
npm run build
```

**Build status:** Not verified in this editing environment because dependency installation did not finish. Run the command above on your computer and record the actual result before submission.

## Screenshots and demonstration

Add genuine screenshots of your running application to a folder such as `docs/screenshots/`, then embed them here. Suggested screenshots:
- Login / registration screen.
- Patient provider and slot selection.
- Patient appointment list.
- Provider availability settings.
- Provider daily schedule and statistics.

Example Markdown:

```md
![Patient booking screen](docs/screenshots/patient-booking.png)
```

A short screen recording showing a patient booking an appointment and a provider managing the schedule can also be linked here.

## Known limitations

- Times are handled in UTC; per-clinic timezone configuration is not implemented.
- Email/SMS reminders, payments, and password reset are not included.
- JWT is stored in browser local storage; an httpOnly-cookie approach would provide stronger protection against token theft through XSS.
- Authentication endpoints do not currently have rate limiting.
- Frontend automated tests are not included in the current test scripts.
- Provider availability supports one working-hours block per day; breaks, holidays, and per-date overrides are not implemented.

## AI development experience – Code0

Code0 was used during the initial project review to inspect the existing SlotBook codebase and prepare a file-specific development plan. The plan covered authentication and role permissions, appointment and slot safety, validation and error handling, MongoDB reliability, backend tests, frontend feedback, and README verification. The repository includes the Code0 task record under `.code0/tasks/` as supporting project context.

The following activity is documented from the available Code0 task record. Add further rows only after completing those activities in Code0; describe the real prompt, change, and verification rather than claiming unperformed work.

| # | Development activity | How Code0 helped | What I independently verified | Outcome / evidence |
|---|---|---|---|---|
| 1 | Application understanding and improvement planning | Reviewed the SlotBook MERN structure and prepared a file-specific plan covering authentication, roles, appointment workflows, slot safety, validation, MongoDB reliability, tests, and documentation. | Inspected the React components, Express routes/controllers, Mongoose models, middleware, and existing test files against the plan. | A structured plan was created before implementation. The Code0 task record is stored in `.code0/tasks/`. |
| 2 | Backend API development | **Complete only after using Code0:** record the exact API/controller task and assistance received. | Record the endpoint, request/response, validation, and authorization checks you ran. | Add the actual result and relevant file/commit. |
| 3 | MongoDB integration | **Complete only after using Code0:** record the schema, query, index, or database issue Code0 helped with. | Record the connection and database operation you independently tested. | Add the actual result and relevant file/commit. |
| 4 | Debugging or refactoring | **Complete only after using Code0:** record the bug and the suggested change. | Reproduce the issue before the fix and retest the same workflow after the fix. | Add the actual result and relevant file/commit. |
| 5 | Test creation or review | **Complete only after using Code0:** record the test task and assistance received. | Run the relevant tests and check the test output, including failures. | Add the actual command and pass/fail result. |

**Important:** Do not submit placeholder rows as completed Code0 activities. The task requires 3–5 genuine activities, so complete at least two more Code0-assisted tasks, independently verify them, and replace the placeholders above. Keep screenshots or notes of the prompts and results if possible.

## Screenshots and demo evidence

The repository does not currently include verified screenshots or a hosted demonstration URL. After running the app, capture genuine screenshots of the login/registration page, patient booking flow, and provider dashboard. Save them in `docs/screenshots/` and update the screenshot section above. Do not use mock or generated screenshots as proof of a working application.

## Submission checklist

Before submitting the public GitHub repository:
- [ ] Confirm the app starts locally.
- [ ] Confirm MongoDB connection works.
- [ ] Test patient and provider workflows.
- [ ] Run backend tests and record the real output.
- [ ] Run the frontend production build and record the real output.
- [ ] Add screenshots or a demo link.
- [ ] Complete at least 3 genuine Code0 activities and replace all placeholder rows with actual prompts, verification steps, and outcomes.
- [ ] Ensure `.env`, credentials, tokens, and `node_modules` are excluded from Git.
- [ ] Create a fresh Git repository if this folder came from an archive; do not push old Git history.
- [ ] Rotate any API key or token that was ever stored in this project/archive before publishing.
- [ ] Review the repository for secrets before making it public.
