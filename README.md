# PayFlow – Expense Approval System

PayFlow is an enterprise-grade multi-tenant expense approval SaaS application built to streamline company reimbursement processes. It enforces strict data isolation, role-based access control, a strict state machine, and concurrency protection.

---

## Architecture & Design Patterns

The project follows clean, modular, and enterprise-ready architectural guidelines:
* **Monorepo Structure**: Managed via npm Workspaces to share types and configurations cleanly between components.
* **Layered Clean Architecture**:
  * **Repository Pattern**: Extracted data access logic via custom repository classes, keeping raw Prisma invocations separate from business handlers.
  * **Service Layer**: Houses core business rules, roles validation, and transaction management.
  * **Middleware Layer**: Enforces session validation, CSRF cookies, and tenant organization checks before hitting controllers.
  * **Validation Layer**: Rejects invalid payloads at the gateway using Zod schema structures.
  * **Error Handler**: Maps code errors to proper HTTP response codes.
* **Security First**:
  * Scopes **every single query** to the request user's `organizationId`.
  * Safe session management using hashed cookie tokens (stored in Postgres) with `httpOnly`, `secure`, and `sameSite` parameters. No localStorage.
  * Hashed user passwords using `bcrypt`.
  * Protects against concurrent operations (double-approvals) via version-based optimistic locking.

---

## Project Structure

```text
payflow/
├── apps/
│   ├── backend/          # Fastify, Prisma, Node.js API server
│   │   ├── prisma/       # Prisma Schema, migrations, and seed script
│   │   ├── src/
│   │   │   ├── config/   # DB Client config
│   │   │   ├── routes/   # Fastify endpoints
│   │   │   ├── services/ # State machine & access control services
│   │   │   ├── repos/    # Database Repository pattern implementation
│   │   │   ├── middleware/# Auth & Tenant checks
│   │   │   ├── validators/# Zod schemas
│   │   │   └── errors/   # Global error handling mapper
│   │   └── tests/        # Vitest integration and permission checks
│   └── frontend/         # Vite React, Redux Toolkit, Axios, Router
│       ├── src/
│       │   ├── store/    # Redux slices (auth, claims)
│       │   ├── services/ # Centralized Axios HTTP client
│       │   ├── layouts/  # Dashboard sidebars & shell layouts
│       │   ├── pages/    # Login and Dynamic Role-based Dashboards
│       │   └── index.css # HSL color design system styles
│       └── dist/         # Compiled static bundle output
├── packages/
│   └── shared-types/     # Shared DTOs and TypeScript models
├── docker/
│   ├── backend.Dockerfile# Multi-stage production Node runtime
│   ├── frontend.Dockerfile# Compiles React and packages into Nginx
│   └── nginx.conf        # Production SPA router & reverse proxy config
├── docker-compose.yml    # Main Postgres, Backend, and Nginx deployment file
├── README.md             # Setup guide and technical documentation
└── DEPLOY.md             # Production runbook, rollback, and deployment plans
```

---

## Technical Assumptions

We addressed ambiguities in the specification using standard enterprise assumptions:
1. **Manager Self-Approval**: A manager's role is strictly to approve/reject claims submitted by employees. Managers cannot create or submit claims. If a manager needs to submit a claim, they must do so from an employee account (separation of duties).
2. **Claim Withdraw & Edit**: Once a claim is moved to `SUBMITTED`, it cannot be updated or deleted by the employee. It can only be approved/rejected by a Manager. Employees can edit claims only while in the `DRAFT` state.
3. **Validation Limits**:
   - Minimum claim amount: ₹1.00
   - Maximum claim amount: ₹1,000,000.00
   - Categories allowed: `TRAVEL`, `MEALS`, `EQUIPMENT`, `SERVICES`, `OTHER`.
4. **Session Expiry**: Cookie sessions are set to expire after 24 hours.

---

## API Endpoints

### Authentication
* `POST /auth/login` - Accepts `{ email, password }`. Sets a signed `sessionId` httpOnly cookie.
* `POST /auth/logout` - Deletes session from the database and clears the browser cookie.
* `GET /auth/me` - Validates the session and returns user profile details.

### Expense Claims
* `GET /claims` - Lists claims. Employees see only their own; Managers and Finance see all organization claims. Supports filters (`status`) and page pagination.
* `GET /claims/:id` - Retrieves a single claim details. Enforces tenant and role boundaries.
* `GET /claims/:id/audit` - Retrieves the audit trail log of state transitions for the claim.
* `POST /claims` - Creates a claim. (Employee only, defaults to `DRAFT`).
* `PUT /claims/:id` - Edits details of a `DRAFT` claim. (Employee only, requires current `version`).
* `POST /claims/:id/submit` - Submits a `DRAFT` claim to `SUBMITTED`. (Employee only).
* `POST /claims/:id/approve` - Approves a `SUBMITTED` claim. (Manager only, accepts optional `note`).
* `POST /claims/:id/reject` - Rejects a `SUBMITTED` claim. (Manager only, accepts optional `note`).
* `POST /claims/:id/pay` - Marks an `APPROVED` claim as `PAID`. (Finance only, accepts optional `note`).

### Monitoring
* `GET /health` - Monitors application status, database connectivity, and uptime statistics.

---

## Setup & Running Guide

### 1. Running via Docker Compose (Recommended)
You can build and start the entire stack (PostgreSQL, Backend API, Frontend React via Nginx) with a single command:
```bash
docker compose up -d --build
```
* **Frontend**: Open [http://localhost](http://localhost) in your browser.
* **Backend API**: Accessible at [http://localhost:3001](http://localhost:3001).
* **Database migrations and seeding** apply automatically on startup.

### 2. Local Development Setup
If you wish to run the workspaces locally:

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Build the Shared Types**:
   ```bash
   npm run build:shared
   ```
3. **Configure Environment**:
   - Copy `.env.example` to `.env` in the root workspace.
   - Set the `DATABASE_URL` pointing to your local PostgreSQL instance.
4. **Prisma setup**:
   ```bash
   cd apps/backend
   npx prisma migrate dev
   npx prisma db seed
   cd ../..
   ```
5. **Start Dev Servers**:
   - Backend Dev: `npm run dev:backend`
   - Frontend Dev: `npm run dev:frontend`
   - Access frontend at [http://localhost:5173](http://localhost:5173).

---

## Seed Credentials (Demo accounts)

All demo accounts use the password: `password123`

### Acme Corp (Organization 1)
* **Employee**: `employee@acme.com`
* **Manager**: `manager@acme.com`
* **Finance**: `finance@acme.com`

### Globex Corp (Organization 2)
* **Employee**: `employee@globex.com`
* **Manager**: `manager@globex.com`
* **Finance**: `finance@globex.com`
