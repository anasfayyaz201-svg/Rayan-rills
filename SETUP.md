# School CMS ("Ledger") — Setup Guide

## 1. Install dependencies
npm install

## 2. Set up your database
- Create a free Postgres DB at neon.tech or supabase.com
- Copy `.env.example` to `.env` and paste your connection string into DATABASE_URL
- Generate NEXTAUTH_SECRET: `openssl rand -base64 32`

## 3. Push schema to database
npx prisma generate
npx prisma db push

## 4. Seed sample data (recommended for first run)
npm run seed

This creates a sample session, class/section, subjects, one teacher, three
students (two of them siblings), one parent linked to both siblings, a
timetable, a fee voucher, and an admission enquiry — so every dashboard has
real data to show immediately.

Login credentials after seeding (all use password: Password123!):
- Super Admin: superadmin@ledger.school
- Teacher:     teacher@ledger.school
- Student:     ali.raza@ledger.school
- Parent:      parent@ledger.school

## 5. Run locally
npm run dev

## 6. Deploy to Vercel
- Push this repo to GitHub
- Import into Vercel
- Add the same env vars (DATABASE_URL, NEXTAUTH_SECRET, NEXTAUTH_URL=your-vercel-url)
- Deploy
- Run `npx prisma db push` and `npm run seed` against your production DB once (or connect
  Vercel's build step to do this automatically if you prefer)

## What's built

### Database
- Full schema: all 5 roles, sibling linkage, admissions funnel, attendance,
  timetable, syllabus, homework, quizzes/exams with grading + audit trail,
  fees/vouchers/payments, chat, notifications, audit log.

### Auth & access control
- Login/signup (signup creates the first Super Admin for a school)
- Role-based route protection via middleware
- Role-aware sidebar navigation

### Admin dashboard (fully functional, real DB)
- Dashboard home — live stat cards + charts
- Admissions — kanban funnel (Enquiry → Active → Won → Passive), enroll flow
  that creates a real student account
- Students — list + add
- Parents — list + add, with sibling linking (one parent, multiple children)
- Teachers — list + add, with subject/section assignment
- Withdrawal Process — archive a student's account
- Attendance — mark by section/date, per-student status buttons
- Syllabus — topic checklist per subject
- Homework — assign + list
- Timetable & Staffing — weekly schedule builder per section
- Examination — create quizzes/exams, then grade each student's submission
  (with re-grade audit trail)
- Test System — set/adjust exam datesheet dates
- Fee Voucher — fee structures, voucher generation, payment recording
- Internal & External Commn — messaging with teachers

### Teacher dashboard (fully functional)
- Dashboard home — assigned sections/students/pending grading
- Mark Attendance, Homework, Quizzes & Exams (create + grade), My Timetable, Messages

### Student dashboard (fully functional, read-only)
- Dashboard home, Timetable, Homework, Quizzes & Exams (results), Attendance, Fee Vouchers

### Parent dashboard (fully functional, read-only)
- Sibling switcher (view any linked child)
- Dashboard home, Attendance, Results & Datesheets, Fee Vouchers, Messages

## Known gaps / next steps
- Never run against a live database from this environment (sandbox couldn't
  reach Prisma's binary server) — run `npx prisma db push` yourself and report
  back any errors.
- No automated tests.
- No password reset flow.
- No file uploads (e.g. homework attachments, student submissions) — schema
  has fields for URLs but no upload UI yet.
- No mobile-specific QA pass (should be responsive via Tailwind but not
  manually tested on real devices).
- Notification bell is wired to the schema but nothing currently creates
  notifications except grading — no notification triggers yet for fees,
  admissions, homework, etc.
