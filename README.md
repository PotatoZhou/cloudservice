# Kuka Cafeteria Cloud Service

Production-ready backend service for Kuka Cafeteria management system.

## Tech Stack

- **Node.js** (>= 18)
- **Express.js** - Web framework
- **TypeScript** - Type-safe development
- **Prisma** - ORM and database toolkit
- **PostgreSQL** - Database
- **JWT** - Authentication
- **Winston** - Logging
- **Helmet** - Security headers
- **Express Rate Limit** - Rate limiting
- **Express Validator** - Request validation

## Project Structure

```
cloudservice/
├── prisma/
│   └── schema.prisma          # Database schema
├── src/
│   ├── config/
│   │   └── index.ts           # Configuration
│   ├── lib/
│   │   ├── logger.ts          # Winston logger
│   │   └── prisma.ts          # Prisma client
│   ├── middleware/
│   │   ├── auth.ts            # Authentication middleware
│   │   └── errorHandler.ts    # Error handling
│   ├── routes/
│   │   ├── auth.ts            # Auth routes
│   │   ├── floors.ts          # Floor routes
│   │   ├── stalls.ts          # Stall routes
│   │   ├── comments.ts        # Comment routes
│   │   └── admin.ts           # Admin routes
│   └── index.ts               # Server entry point
├── package.json
├── tsconfig.json
└── .env.example
```

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- pnpm (recommended)

### Installation

1. Install dependencies:
```bash
cd cloudservice
pnpm install
```

2. Set up environment variables:
```bash
cp .env.example .env
```

Edit `.env` with your actual configuration:
```env
PORT=3000
DATABASE_URL="postgresql://user:password@localhost:5432/kuka_cafeteria?schema=public"
JWT_SECRET="your-super-secret-jwt-key-here-change-in-production"
WECHAT_APP_ID="your-wechat-app-id"
WECHAT_APP_SECRET="your-wechat-app-secret"
ADMIN_VERIFY_CODE="admin123"
```

3. Set up database:
```bash
npx prisma generate
npx prisma db push
```

4. Start development server:
```bash
pnpm dev
```

The server will be running at http://localhost:3000

## API Documentation

### Authentication

All endpoints except `/api/auth/login` and `/health` require a valid JWT token in the Authorization header:
```
Authorization: Bearer <your-token>
```

### Endpoints

#### Auth
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/bind-admin` - Bind admin role

#### Floors
- `GET /api/floors` - List all floors

#### Stalls
- `GET /api/stalls` - List stalls (with filters and pagination)
- `GET /api/stalls/:id` - Get stall detail
- `POST /api/stalls` - Create stall (admin only)
- `PUT /api/stalls/:id` - Update stall (admin only)
- `DELETE /api/stalls/:id` - Delete stall (admin only)
- `POST /api/stalls/:id/toggle-favorite` - Toggle favorite

#### Comments
- `GET /api/comments` - List comments (with filters and pagination)
- `POST /api/comments` - Create comment
- `DELETE /api/comments/:id` - Delete comment
- `POST /api/comments/:id/toggle-like` - Toggle like

#### Admin
- `GET /api/admin/statistics` - Get statistics (admin only)

### Health Check
- `GET /health` - Health check endpoint

## Build for Production

```bash
pnpm build
pnpm start
```

## Scripts

- `pnpm dev` - Start development server with hot reload
- `pnpm build` - Build for production
- `pnpm start` - Start production server
- `pnpm lint` - Run ESLint
- `pnpm typecheck` - Run TypeScript type checking
- `pnpm test` - Run tests
- `pnpm test:watch` - Run tests in watch mode

## Database

### Seeding Data

Initial data is seeded automatically on first run. To manually seed:

```bash
# Run once when starting server
```

### Migrations

```bash
# Create a new migration
npx prisma migrate dev --name migration_name

# Apply migrations in production
npx prisma migrate deploy
```

## Security Features

- Helmet for security headers
- JWT authentication
- Rate limiting (100 requests/15 minutes)
- Input validation with express-validator
- CORS configuration
- Error handling without exposing sensitive data

## Logging

Logs are written to:
- `error.log` - Error logs
- `combined.log` - All logs
- Console - Development only
