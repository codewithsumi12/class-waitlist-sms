# Class Waitlist SMS Notification Job (Twilio Mock)

Digital waitlist management for classes: staff add classes with seat
capacity, students enroll or join the waitlist, and SMS notifications
(simulated Twilio) are sent automatically — including when a seat opens
and the next waitlisted student is promoted.

**Live Demo:** https://class-waitlist-sms.pages.dev

## How to Use

1. **Staff Login** — open the live demo, click *Sign in with Google*.
   Login is remembered; only signed-in staff can access data.
2. **Add Class** — name, instructor, schedule and number of seats.
3. **Add Student** — pick the class, enter student name and phone.
   - Seat free → student is **enrolled**, confirmation SMS is logged.
   - Class full → student is **waitlisted** with a queue number (#1, #2…),
     waitlist SMS is logged.
4. **Seat opens** — click *Remove* on an enrolled student. The first
   waitlisted student is **promoted automatically** and an SMS
   ("Good news! A seat opened…") is sent and recorded.
5. **SMS Log** — every notification is listed with phone, message,
   provider (Twilio Mock), delivery status and message ID.
6. **Search** classes by name; stats show classes / enrolled / waitlisted.

> SMS sending is mocked as per the brief: messages are recorded exactly
> like the Twilio API would accept them, but no real SMS is sent and no
> Twilio credentials are needed.

## Features

- Google staff login (Firebase Authentication), server-side token checks
- Automatic waitlist promotion with SMS notification on seat opening
- Full SMS log (Twilio Mock) with delivery status
- Cloudflare D1 database — same data on every device
- "No data found" empty states, loading indicator, red validation
  highlights (including phone format)
- Keyboard-accessible UI with ARIA labels, XSS input sanitization,
  analytics console logging
- Monochromatic corporate design, 16px/32px spacing

## Tech Stack

| Layer    | Technology                                          |
|----------|-----------------------------------------------------|
| Frontend | React + Vite, plain CSS                             |
| Auth     | Firebase Authentication (Google sign-in)            |
| Backend  | Cloudflare Pages Functions (`functions/api/`)       |
| Database | Cloudflare D1 (SQLite), binding name `DB`           |
| SMS      | Twilio Mock (simulated send + delivery log)         |
| Hosting  | Cloudflare Pages (auto-deploys from GitHub `main`)  |

## Database Schema

| Table   | Columns |
|---------|---------|
| classes | id, name, instructor, schedule, capacity, created_at |
| entries | id, class_id (FK), student_name, phone, status (enrolled/waitlisted), created_at |
| sms_log | id, phone, message, provider, status, created_at |

## API Contracts

| Method | Endpoint           | Auth  | Purpose |
|--------|--------------------|-------|---------|
| GET    | `/api/state`       | Staff | Classes + entries + SMS log |
| POST   | `/api/classes`     | Staff | Create a class |
| POST   | `/api/entries`     | Staff | Enroll or waitlist a student (+ SMS) |
| DELETE | `/api/entries/:id` | Staff | Remove entry; auto-promote + SMS |

## Run Locally

```bash
npm install
npm run dev
```

For the full stack, deploy to Cloudflare Pages with a D1 database bound
as `DB` (build command `npm run build`, output `dist`).

## Prompts

See [PROMPTS.md](PROMPTS.md).
