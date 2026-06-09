# Module 1 - SaaS Foundation & Authentication
## Autonomous Data Science Team Platform

### Overview
This is a complete production-grade SaaS foundation for the Autonomous Data Science Team platform. Module 1 establishes the core authentication, user management, workspace management, and project management systems before implementing AI functionality in later modules.

### Architecture

#### Tech Stack
**Frontend:**
- React 18 with TypeScript
- React Router for navigation
- Zustand for state management
- React Query for data fetching
- Tailwind CSS + Shadcn UI for styling
- Framer Motion for animations
- Axios for API communication

**Backend:**
- FastAPI for REST API
- PostgreSQL for database
- SQLAlchemy ORM
- Alembic for migrations
- JWT for authentication
- Pydantic for validation
- bcrypt for password hashing

### Features Implemented

#### Authentication System
- ✅ User Registration with password validation
- ✅ Email-based Login with JWT tokens
- ✅ Access & Refresh Token management
- ✅ Secure password hashing with bcrypt
- ✅ Protected API routes
- ✅ Account status management

#### User Management
- ✅ User Profile viewing and editing
- ✅ Avatar management
- ✅ Password change functionality
- ✅ User statistics and information

#### Workspace System
- ✅ Create unlimited workspaces
- ✅ Update workspace details
- ✅ Delete workspaces
- ✅ List user workspaces
- ✅ Workspace member management
- ✅ Workspace statistics (projects, members)

#### Project Management
- ✅ Create projects within workspaces
- ✅ Update project status and details
- ✅ Delete projects
- ✅ List workspace projects
- ✅ Project filtering by workspace

#### Dashboard
- ✅ Welcome header with user greeting
- ✅ Statistics cards (projects, workspaces, etc.)
- ✅ Recent workspaces display
- ✅ Quick action buttons
- ✅ Responsive grid layout

#### UI & Experience
- ✅ Premium, modern design (inspired by Linear, Notion, Vercel)
- ✅ Light/Dark/System theme support
- ✅ Smooth animations with Framer Motion
- ✅ Loading states and skeleton screens
- ✅ Error handling and toast notifications
- ✅ Responsive design for all devices
- ✅ Collapsible sidebar navigation
- ✅ User dropdown menu

#### Settings & Profile
- ✅ Profile management page
- ✅ Settings page with preferences
- ✅ Theme switcher (Light/Dark/System)
- ✅ Email notifications toggle
- ✅ Project notifications toggle
- ✅ Password change form
- ✅ Secure logout

### Project Structure

```
Autonomus Data Science Team/
├── backend/
│   ├── alembic/                    # Database migrations
│   │   └── versions/
│   │       └── 001_initial_schema.py
│   ├── app/
│   │   ├── api/
│   │   │   └── v1/                 # API v1 routes
│   │   │       ├── auth.py
│   │   │       ├── users.py
│   │   │       ├── workspaces.py
│   │   │       ├── projects.py
│   │   │       └── stats.py
│   │   ├── core/
│   │   │   ├── dependencies.py     # FastAPI dependencies
│   │   │   ├── exceptions.py       # Custom exceptions
│   │   │   └── security.py         # JWT & password utilities
│   │   ├── models/                 # SQLAlchemy models
│   │   ├── repositories/           # Data access layer
│   │   ├── schemas/                # Pydantic schemas
│   │   ├── services/               # Business logic
│   │   ├── config.py               # Configuration
│   │   ├── database.py             # Database setup
│   │   └── main.py                 # FastAPI app
│   ├── requirements.txt
│   ├── .env.example
│   └── alembic.ini
│
└── frontend/
    ├── src/
    │   ├── pages/                  # React pages
    │   │   ├── auth/
    │   │   │   ├── LoginPage.tsx
    │   │   │   └── RegisterPage.tsx
    │   │   ├── Dashboard.tsx
    │   │   ├── WorkspacesPage.tsx
    │   │   ├── ProfilePage.tsx
    │   │   └── SettingsPage.tsx
    │   ├── components/
    │   │   ├── layout/
    │   │   │   ├── AppLayout.tsx
    │   │   │   └── ProtectedRoute.tsx
    │   │   └── ui/                 # Shadcn components
    │   ├── hooks/                  # React Query hooks
    │   ├── stores/                 # Zustand stores
    │   ├── types/                  # TypeScript types
    │   ├── config/                 # Config files
    │   ├── App.tsx
    │   └── main.tsx
    ├── package.json
    └── vite.config.ts
```

### Getting Started

#### Prerequisites
- Node.js 18+ and npm
- Python 3.9+
- PostgreSQL 12+
- Git

#### Backend Setup

1. **Navigate to backend directory:**
```bash
cd backend
```

2. **Create virtual environment:**
```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

3. **Install dependencies:**
```bash
pip install -r requirements.txt
```

4. **Setup environment variables:**
```bash
cp .env.example .env
# Edit .env with your PostgreSQL credentials and JWT secret
```

5. **Run database migrations:**
```bash
alembic upgrade head
```

6. **Start the backend server:**
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at `http://localhost:8000`
- API Docs: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

#### Frontend Setup

1. **Navigate to frontend directory:**
```bash
cd frontend
```

2. **Install dependencies:**
```bash
npm install
```

3. **Start the development server:**
```bash
npm run dev
```

The app will be available at `http://localhost:5173`

### API Endpoints

#### Authentication
- `POST /api/v1/auth/register` - Register new user
- `POST /api/v1/auth/login` - Login user
- `POST /api/v1/auth/refresh` - Refresh tokens
- `GET /api/v1/auth/me` - Get current user

#### Users
- `GET /api/v1/users/me` - Get profile
- `PATCH /api/v1/users/me` - Update profile
- `PATCH /api/v1/users/me/password` - Change password

#### Workspaces
- `GET /api/v1/workspaces` - List workspaces
- `POST /api/v1/workspaces` - Create workspace
- `GET /api/v1/workspaces/{id}` - Get workspace
- `PATCH /api/v1/workspaces/{id}` - Update workspace
- `DELETE /api/v1/workspaces/{id}` - Delete workspace

#### Projects
- `GET /api/v1/workspaces/{workspace_id}/projects` - List projects
- `POST /api/v1/workspaces/{workspace_id}/projects` - Create project
- `GET /api/v1/projects/{id}` - Get project
- `PATCH /api/v1/projects/{id}` - Update project
- `DELETE /api/v1/projects/{id}` - Delete project

#### Stats
- `GET /api/v1/stats` - Get dashboard statistics

### Authentication Flow

1. **Registration:**
   - User fills registration form with validation
   - Password strength requirements enforced
   - User created in database with hashed password
   - JWT tokens generated and stored
   - User logged in automatically

2. **Login:**
   - User enters email and password
   - Credentials validated against database
   - JWT access token generated (30 min expiry)
   - JWT refresh token generated (7 day expiry)
   - Tokens stored in localStorage

3. **Protected Routes:**
   - All authenticated routes require valid JWT access token
   - Token attached to Authorization header
   - Invalid or expired tokens redirect to login
   - Refresh token used to generate new access token

### Password Validation Rules

Passwords must contain:
- At least 8 characters
- At least one uppercase letter (A-Z)
- At least one lowercase letter (a-z)
- At least one number (0-9)
- At least one special character (!@#$%^&*...)

### Security Features

- JWT-based authentication
- Bcrypt password hashing with salt rounds
- CORS protection
- HTTP-only cookie support ready
- Validation on both frontend and backend
- Protected routes with authentication checks
- Secure logout clearing tokens
- Error messages that don't leak sensitive info

### Database Schema

#### Users Table
- id (UUID, PK)
- full_name
- email (unique)
- password_hash
- avatar_url (optional)
- role (default: member)
- is_active
- preferences (JSON)
- created_at, updated_at

#### Workspaces Table
- id (UUID, PK)
- name
- slug (unique, auto-generated)
- description (optional)
- owner_id (FK to users)
- created_at, updated_at

#### WorkspaceMembers Table
- id (UUID, PK)
- workspace_id (FK)
- user_id (FK)
- role (owner, editor, viewer)
- joined_at

#### Projects Table
- id (UUID, PK)
- workspace_id (FK)
- name
- description (optional)
- status (draft, running, completed, failed)
- config (JSON)
- created_by (FK to users)
- created_at, updated_at

### Frontend State Management

#### Zustand Stores
- **authStore** - User authentication state, login/logout
- **workspaceStore** - Current workspace tracking
- **projectStore** - Current project tracking
- **themeStore** - Light/Dark/System theme preference
- **sidebarStore** - Sidebar collapsed state

#### React Query
- Centralized data fetching with caching
- Automatic background refetching
- Optimistic updates
- Error handling and retry logic

### Development Workflow

1. **Backend Development:**
   - Edit models, schemas, services, or routes
   - Server auto-reloads with uvicorn --reload
   - Check API docs at /docs

2. **Frontend Development:**
   - Edit React components
   - Server hot-reloads with Vite
   - Type checking with TypeScript

3. **Database Changes:**
   - Modify SQLAlchemy models
   - Create migration: `alembic revision --autogenerate -m "description"`
   - Apply migration: `alembic upgrade head`

### Testing the Application

1. **Register a new account:**
   - Navigate to `http://localhost:5173/register`
   - Fill in the form with valid data
   - Should redirect to dashboard

2. **Create workspace:**
   - Click "New Workspace" on dashboard
   - Enter workspace name
   - Should appear in workspace list

3. **Create project:**
   - Open a workspace
   - Create a project within it
   - Project should appear in the workspace

4. **Test theme:**
   - Click theme toggle in sidebar
   - Switch between Light/Dark/System

5. **Update profile:**
   - Go to Profile page
   - Click "Edit Profile"
   - Update information and save

### What's Next (Module 2+)

- 🚀 AI/ML Integration with LangGraph
- 📊 Advanced Analytics Dashboard
- 📈 Report Generation
- 🤖 Autonomous Agent Framework
- 🔄 Data Pipeline Management
- 📝 Document Processing
- 🎯 RAG (Retrieval-Augmented Generation)
- 👥 Team Collaboration Features
- 📧 Email Notifications
- 🔔 Real-time Notifications
- 📱 Mobile App

### Troubleshooting

**Database Connection Error:**
- Check PostgreSQL is running
- Verify DATABASE_URL in .env
- Run: `psql -U postgres -d ads_team -c "SELECT 1"`

**JWT Token Invalid:**
- Clear localStorage in browser
- Logout and login again
- Check JWT_SECRET_KEY in backend .env

**CORS Error:**
- Add frontend URL to CORS_ORIGINS in backend .env
- Restart backend server

**Port Already in Use:**
- Backend: Change port with `uvicorn ... --port 8001`
- Frontend: Vite will use next available port

### Performance Optimization

- React Query caching with 5-minute stale time
- Lazy loading of page components
- Database connection pooling
- Optimized JWT validation
- Indexed database columns for fast queries
- Debounced API calls

### Code Quality

- TypeScript for type safety
- Pydantic validation on backend
- Field validators on all schemas
- Clean architecture with layers
- Separation of concerns
- CORS and security headers

### Deployment Considerations

For production deployment:
1. Change JWT_SECRET_KEY to strong random value
2. Set DEBUG=false
3. Use environment variables for all secrets
4. Set up HTTPS/SSL
5. Use production database (managed PostgreSQL)
6. Set proper CORS_ORIGINS
7. Enable database backups
8. Set up logging and monitoring
9. Use production-grade WSGI server (Gunicorn)
10. Set up CI/CD pipeline

### Support & Documentation

- FastAPI Docs: https://fastapi.tiangolo.com
- React Docs: https://react.dev
- Zustand Docs: https://zustand.docs.pmnd.rs
- React Query Docs: https://tanstack.com/query
- Shadcn UI: https://ui.shadcn.com
- SQLAlchemy: https://sqlalchemy.org

---

**Module 1 Status: ✅ COMPLETE**

This module is production-ready and provides a solid foundation for the Autonomous Data Science Team platform. All authentication, user management, workspace and project systems are fully functional and ready for integration with AI/ML components in Module 2.
