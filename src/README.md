# 🎓 EduFlow LMS - O'quv Boshqaruv Tizimi

Modern Learning Management System built with Next.js, Prisma, and PostgreSQL.

## 🚀 Tech Stack

- **Frontend**: Next.js 15 (App Router) + TypeScript + TailwindCSS
- **Backend**: Next.js API Routes
- **Database**: PostgreSQL + Prisma ORM
- **Auth**: JWT + HTTP-only Cookies + Sessions
- **Face ID**: Python FastAPI Microservice
- **State**: Zustand
- **i18n**: Uzbek (default) + Russian

## 📋 Features

- ✅ Role-based auth (Teacher/Student)
- ✅ FaceID verification for students
- ✅ Group management system
- ✅ Library with file upload/download
- ✅ Exam system (Test + Writing)
- ✅ Daily exercises
- ✅ Star-based ranking system
- ✅ Real-time notifications (polling)
- ✅ Multi-language (UZ/RU)
- ✅ Dark/Light mode
- ✅ Dashboard analytics
- ✅ Responsive design

## 🛠️ Setup

### Prerequisites
- Node.js 18+
- PostgreSQL
- Python 3.11+ (for Face ID service)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
# Edit .env with your database URL
```

### 3. Setup Database
```bash
npx prisma migrate dev --name init
npx prisma generate
```

### 4. Seed Database
```bash
npx tsx prisma/seed.ts
```

### 5. Run Development Server
```bash
npm run dev
```

### 6. (Optional) Run Face ID Service
```bash
cd face-service
pip install -r requirements.txt
python main.py
```

## 🔑 Login Credentials (after seeding)

| Role    | Email/Username        | Password     |
|---------|----------------------|--------------|
| Teacher | teacher@eduflow.uz   | password123  |
| Student | student1             | password123  |

## 📁 Project Structure

```
├── prisma/
│   ├── schema.prisma      # Database schema
│   └── seed.ts             # Seed script
├── face-service/
│   ├── main.py             # FastAPI Face ID service
│   ├── requirements.txt
│   └── Dockerfile
├── src/
│   ├── app/
│   │   ├── api/            # API routes
│   │   │   ├── auth/       # Login, register, face-verify
│   │   │   ├── groups/     # Group CRUD
│   │   │   ├── exams/      # Exam CRUD + submission
│   │   │   ├── materials/  # Library materials
│   │   │   ├── exercises/  # Daily exercises
│   │   │   ├── notifications/
│   │   │   ├── ranking/    # Leaderboard
│   │   │   ├── subjects/   # Subject management
│   │   │   ├── dashboard/  # Analytics data
│   │   │   └── upload/     # File upload
│   │   ├── dashboard/      # Dashboard pages
│   │   │   ├── analytics/
│   │   │   ├── exams/
│   │   │   ├── exercises/
│   │   │   ├── groups/
│   │   │   ├── library/
│   │   │   ├── notifications/
│   │   │   ├── ranking/
│   │   │   └── settings/
│   │   ├── login/          # Login page
│   │   ├── face-verify/    # Face verification
│   │   ├── layout.tsx      # Root layout
│   │   ├── page.tsx        # Landing page
│   │   └── globals.css     # Design system
│   ├── lib/
│   │   ├── auth.ts         # Auth utilities
│   │   ├── db.ts           # Prisma client
│   │   ├── i18n.ts         # Translations
│   │   └── api-response.ts # Response helpers
│   ├── store/
│   │   ├── auth-store.ts   # Auth state
│   │   ├── app-store.ts    # App settings
│   │   └── notification-store.ts
│   └── middleware.ts       # Route protection
├── .env.example
└── README.md
```

## 🚀 Deployment

- **Frontend + API**: Vercel
- **Database**: Neon / Supabase PostgreSQL
- **Face ID Service**: Render / Railway

## 📝 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/login | Login |
| POST | /api/auth/register | Register |
| POST | /api/auth/logout | Logout |
| GET | /api/auth/me | Get current user |
| POST | /api/auth/face-verify | Verify face |
| POST | /api/auth/face-register | Register face |
| GET/POST | /api/groups | List/Create groups |
| GET/PUT/DELETE | /api/groups/:id | Group CRUD |
| GET/POST | /api/exams | List/Create exams |
| GET/PUT/DELETE | /api/exams/:id | Exam CRUD |
| POST | /api/exams/submit | Submit exam |
| GET/POST | /api/materials | List/Upload materials |
| GET/POST | /api/exercises | List/Create exercises |
| GET | /api/notifications | List notifications |
| PATCH | /api/notifications/read-all | Mark all read |
| GET | /api/ranking | Get leaderboard |
| GET | /api/dashboard | Dashboard analytics |
| POST | /api/upload | File upload |
| GET/POST | /api/subjects | Subject management |
