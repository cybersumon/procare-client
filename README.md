# ProCare — Intelligent Healthcare & Telemedicine Platform (Client)

ProCare is a full-stack, role-based healthcare booking and telemedicine platform that connects
patients with verified medical specialists, private clinics, and diagnostic centers. This
repository contains the **Next.js App Router frontend**.

> **Assignment:** Programming Hero · Assignment-10_CAT_0001
> **Live site:** `https://caresync-health.vercel.app` *(verify before submission)*
> **Backend repository:** `procare-server` *(link to be added before submission)*

---

## Project summary

Patients can search verified specialists by department, condition, city, and consultation fee,
inspect real availability slots, receive AI-guided department suggestions, and book in-person or
online video consultations with server-validated SSLCommerz payment. Doctors and facility
operators manage schedules, patient queues, prescriptions, and earnings. Administrators verify
doctors, manage facilities and departments, and audit platform-wide revenue.

---

## Test credentials

> Demo accounts are seeded into the isolated demo database. Replace these with the actual
> seeded values before submission — never commit real credentials.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@caresync.com` | `Admin@1234` |
| Doctor / Operator | *(seeded demo doctor)* | *(see `DEMO_SEEDING.md` in the server repo)* |
| Patient | *(seeded demo patient)* | *(see `DEMO_SEEDING.md` in the server repo)* |

---

## Key features

### Public
- Animated hero with smart search (specialty / city)
- Featured verified specialists (live from MongoDB)
- Browse by department / specialty
- How It Works — four-step journey
- Trust metrics and patient testimonials
- All Doctors directory with search, department, fee filters, sorting and pagination
- Hospitals & Clinics directory
- About Us and Contact pages (contact form creates a tracked support ticket)
- Doctor profile pages with real availability slots and booking
- SSLCommerz checkout with `/success`, `/fail`, `/cancel` handlers

### Patient
- Role-based dashboard with upcoming appointments and activity
- My Appointments with status badges, cancel pending, reschedule
- Payment history and downloadable PDF receipts
- Medical records and private medical document management
- AI Health Assistant (department suggestion + verified specialist cards + disclaimer)
- Saved specialists (wishlist)
- Support center with tracked tickets
- Profile management with ImgBB avatar upload

### Doctor / Operator
- Schedule and slot management with collision prevention
- Patient queue, attendance, appointment progress, prescriptions and consultation notes
- Analytics and earnings (MongoDB aggregation)
- Facility affiliations and change requests

### Admin
- Doctor verification and management
- Facilities, departments, operators and change requests
- Platform analytics, transaction audit, financial management
- Reviews and moderation, support tickets, audit logs, system health
- Homepage management, AI management, notifications
- Storage management (local / Amazon S3 / Cloudflare R2) with encrypted credentials

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4 |
| UI | shadcn/ui-style components, Radix primitives |
| Data fetching | TanStack Query |
| Auth | Better Auth client |
| Notifications | React Toastify |
| Motion | Motion (`motion/react`) |
| Icons | Lucide React |
| Tests | Vitest + React Testing Library |

---

## Local setup

### 1. Prerequisites
- Node.js 20+ (developed on Node 24)
- A running ProCare backend (`procare-server`) and MongoDB Atlas connection

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment
Copy `.env.example` to `.env.local` and set the backend origin:
```bash
NEXT_PUBLIC_API_URL=http://localhost:5000
```
Never place secrets in `NEXT_PUBLIC_*` variables — they are exposed to the browser.

### 4. Run the development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### 5. Available scripts
| Script | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm test` | Vitest test suite |

---

## Deployment

Deploy to Vercel. Set `NEXT_PUBLIC_API_URL` to the deployed backend origin and ensure the
backend's `CLIENT_URL` matches this deployment's origin (CORS is origin-locked).

---

## Project structure

```
src/
  app/
    (auth)/            Login and registration
    (public)/          Homepage, doctors, facilities, booking, payment, about, contact
    dashboard/         Role-based dashboards (patient, doctor, operator, admin)
  components/
    admin/             Admin dashboard shell and storage management
    homepage/          Homepage sections
    layout/            Public navbar and footer
    patient/           Patient dashboard shell and UI
    public/            Doctor and facility cards
    ui/                Shared UI primitives
  lib/
    api/               Typed API clients
    auth/              Session and role helpers
```

---

## Health disclaimer

ProCare provides general guidance only and does not replace professional medical advice.
All doctor, facility, and patient profiles in the demo are fictional synthetic data.
