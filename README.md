# BuildLedger — Team Project Management & Contribution Ledger

BuildLedger is a MERN application for teams that need a shared place to manage projects and tasks while keeping a traceable record of submitted work. It connects task execution to evidence-backed contribution submissions and owner review.

## Product scope

- Email-verified user registration using a short-lived, hashed one-time code.
- JWT-protected sessions.
- Teams with an owner and verified members.
- Projects owned by a creator and associated with a team.
- Tasks with assignees, priorities, deadlines and status.
- Milestones with status tracking.
- Contribution submissions linked optionally to tasks and accompanied by evidence files.
- Project-owner review of contributions.
- Chronological project activity history.
- Project and per-member contribution analytics.
- Evidence downloads authorized through project membership (uploads are not exposed as a public static directory).

There are no demo accounts, seeded records, hard-coded sample projects, or pre-populated dashboard metrics. A new database starts empty and the user creates their own data.

## Stack

- MongoDB + Mongoose
- Express + Node.js
- React + Vite
- JWT, bcryptjs, Nodemailer, Multer, Helmet, express-rate-limit

## Requirements

Install a current Node.js LTS release and have access to MongoDB (local or hosted). Email verification requires SMTP credentials. Gmail users should use an app password rather than their regular account password.

## Setup

### Backend

```bash
cd backend
npm install
```

Copy `.env.example` to `.env`, then set:
- `MONGO_URI`: MongoDB connection string.
- `JWT_SECRET`: a long, unique random secret.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`: working SMTP configuration.
- `CLIENT_URL`: frontend origin.

Start the API:

```bash
npm run dev
```

The API listens on `http://localhost:5000` by default. Health check: `GET http://localhost:5000/api/health`.

### Frontend

Open a second terminal:

```bash
cd frontend
npm install
```

Copy `.env.example` to `.env` if the API is not at the default address. Start:

```bash
npm run dev
```

Open `http://localhost:5173`.

## First-use flow

1. Register using a real email address and a password of at least eight characters.
2. Retrieve the verification code from that inbox and verify the email.
3. Sign in.
4. Create a team.
5. Create a project under that team.
6. Add other people by their verified BuildLedger email.
7. Create tasks and milestones.
8. Submit contributions with evidence.
9. The project owner approves or rejects contributions.
10. Review the activity history and analytics.

## Authorization model

- Every protected API route requires a valid bearer token.
- Only verified accounts can log in and access protected routes.
- Team membership is checked before project/work data is read or changed.
- Only the team owner can add/remove members.
- Only the project owner can edit/delete a project and review contributions.
- Only the task creator or project owner can delete a task.
- Evidence download checks current project membership; the upload directory is never mounted as a public static route.

## Design decisions worth defending in a project review

**Why a ledger?** A task status alone says whether a task is open or complete. It does not explain what a person contributed or what proof was submitted. BuildLedger keeps contribution records separate from task state and records important actions in a time-ordered activity stream.

**Why separate Task and Contribution models?** Tasks represent planned work; contributions represent reported work with evidence and an independent review outcome. One task can have multiple contribution submissions, and a contribution can be reviewed without rewriting the task history.

**Why store a hash of the OTP?** The verification code is not stored in plaintext. It expires, has an attempt limit, and can be resent only after a cooldown.

**Why authorize evidence downloads?** Evidence can contain project information. Files are stored outside public static hosting and served only after verifying project membership.

**Why use role checks at the API?** Hiding a button in React is not authorization. The API validates ownership and membership for each protected operation.

## API overview

| Area | Routes |
|---|---|
| Authentication | `POST /api/auth/register`, `/verify-email`, `/resend-otp`, `/login` |
| Teams | `GET/POST /api/teams`, `POST /api/teams/:teamId/members`, `DELETE /api/teams/:teamId/members/:userId` |
| Projects | `GET/POST /api/projects`, `PUT/DELETE /api/projects/:projectId` |
| Tasks | `POST /api/work/tasks`, `GET /api/work/projects/:projectId/tasks`, `PUT/DELETE /api/work/tasks/:taskId` |
| Milestones | `POST /api/work/milestones`, `GET /api/work/projects/:projectId/milestones`, `PUT /api/work/milestones/:milestoneId` |
| Contributions | `POST /api/work/contributions`, `GET /api/work/projects/:projectId/contributions`, `PATCH /api/work/contributions/:contributionId/review` |
| Evidence | `GET /api/work/contributions/:contributionId/evidence` |
| Insights | `GET /api/work/projects/:projectId/activities`, `GET /api/work/projects/:projectId/analytics` |

All routes except registration, verification, resend and login require `Authorization: Bearer <token>`.

## Manual acceptance checklist

- [ ] Health endpoint returns status `ok`.
- [ ] Registering sends an OTP to the configured mailbox.
- [ ] A wrong or expired OTP is rejected.
- [ ] Correct OTP verifies the account; login then succeeds.
- [ ] An unverified account cannot log in.
- [ ] A user can create a team and a project.
- [ ] A verified teammate can be added by email.
- [ ] A non-member cannot read project tasks or evidence.
- [ ] Tasks can be created, assigned and updated.
- [ ] Milestones can be created and updated.
- [ ] A contribution can be submitted with a permitted evidence file.
- [ ] Project owner can approve/reject; other members cannot.
- [ ] Evidence download works for project members and is denied to non-members.
- [ ] Activity history and analytics update after actions.

## Important limitations / production hardening

This is a complete local-development project baseline, not a security-audited production service. Before public deployment, add automated tests, robust file-content inspection and malware scanning, object storage, email delivery monitoring, refresh-token/session revocation, audit-log immutability controls, pagination, database indexes for workload queries, stronger request validation, and deployment secrets management. File type checks currently use the browser-provided MIME type plus extension constraints; MIME metadata can be spoofed, so do not treat this alone as malware/content validation.

The application code is supplied as a ready-to-install project. It has not been executed against your own MongoDB and SMTP accounts from this environment; complete the setup and acceptance checklist before describing it as verified working.
