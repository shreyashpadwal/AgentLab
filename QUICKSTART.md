# QUICK START GUIDE
## Autonomous Data Science Team Platform - Module 1

### 🚀 Get Started in 5 Minutes

#### Backend

```bash
# 1. Navigate to backend
cd backend

# 2. Create and activate virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. Setup environment
cp .env.example .env
# Edit .env if needed (PostgreSQL must be running)

# 5. Run migrations
alembic upgrade head

# 6. Start server
uvicorn app.main:app --reload
```

**Backend running at:** `http://localhost:8000`
**API Docs:** `http://localhost:8000/docs`

#### Frontend

```bash
# 1. Navigate to frontend
cd frontend

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev
```

**Frontend running at:** `http://localhost:5173`

### 🔐 Test the Application

1. **Register:**
   - Go to `http://localhost:5173/register`
   - Fill in form with:
     - Name: John Doe
     - Email: john@example.com
     - Password: Test@Password123 (meets all requirements)
   - Submit → Auto-login to dashboard

2. **Create Workspace:**
   - Click "New Workspace"
   - Name: "My Analytics"
   - → Added to workspace list

3. **Create Project:**
   - Open workspace
   - Create project "Customer Analysis"
   - → Project appears in workspace

4. **Manage Profile:**
   - Click your avatar → Profile
   - Edit name, avatar
   - View account information

5. **Settings:**
   - Click Settings
   - Toggle theme (Light/Dark/System)
   - Change password
   - Logout

### 📋 Password Requirements

✅ At least 8 characters
✅ At least one UPPERCASE letter (A-Z)
✅ At least one lowercase letter (a-z)
✅ At least one number (0-9)
✅ At least one special character (!@#$%^&*...)

Example valid passwords:
- `MySecure@Pass123`
- `DataScience#2024`
- `Admin!Secure@9876`

### 📁 Key Files

**Backend API Routes:**
- `/backend/app/api/v1/auth.py` - Authentication endpoints
- `/backend/app/api/v1/users.py` - User profile endpoints
- `/backend/app/api/v1/workspaces.py` - Workspace management
- `/backend/app/api/v1/projects.py` - Project management

**Frontend Pages:**
- `/frontend/src/pages/auth/LoginPage.tsx` - Login
- `/frontend/src/pages/auth/RegisterPage.tsx` - Registration
- `/frontend/src/pages/Dashboard.tsx` - Dashboard
- `/frontend/src/pages/WorkspacesPage.tsx` - Workspaces
- `/frontend/src/pages/ProfilePage.tsx` - Profile
- `/frontend/src/pages/SettingsPage.tsx` - Settings

**State Management:**
- `/frontend/src/stores/authStore.ts` - Authentication state
- `/frontend/src/stores/workspaceStore.ts` - Workspace state
- `/frontend/src/hooks/useAuth.ts` - Auth React Query hooks
- `/frontend/src/hooks/useWorkspaces.ts` - Workspace hooks

### 🌐 Database Schema

The application uses PostgreSQL with these tables:
- **users** - User accounts
- **workspaces** - User workspaces
- **workspace_members** - Workspace membership
- **projects** - Projects within workspaces

Migration file: `/backend/alembic/versions/001_initial_schema.py`

### 🔄 API Examples

**Register:**
```bash
curl -X POST http://localhost:8000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "full_name": "John Doe",
    "email": "john@example.com",
    "password": "Test@Password123",
    "confirm_password": "Test@Password123"
  }'
```

**Login:**
```bash
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "Test@Password123"
  }'
```

**Get Current User:**
```bash
curl http://localhost:8000/api/v1/auth/me \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Create Workspace:**
```bash
curl -X POST http://localhost:8000/api/v1/workspaces \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "name": "My Analytics",
    "description": "Analysis workspace"
  }'
```

### 🛠️ Troubleshooting

**"Connection refused" on backend startup:**
- Make sure PostgreSQL is running
- Check DATABASE_URL in `.env`

**Frontend can't connect to backend:**
- Backend should be running on port 8000
- Check CORS_ORIGINS includes frontend URL
- Restart backend

**"Invalid email or password" on login:**
- Double-check email and password
- Use registered account
- Clear browser cache/localStorage

**Pages not loading after login:**
- Check browser console for errors
- Verify backend is running and accessible
- Check network tab in DevTools

### 📊 Features Overview

**✅ Authentication:**
- Email registration with validation
- Secure login with JWT
- Token refresh mechanism
- Protected routes

**✅ User Management:**
- View profile
- Edit name and avatar
- Change password
- View account information

**✅ Workspaces:**
- Create unlimited workspaces
- Auto-generated slug for URLs
- Edit workspace details
- Delete workspaces
- Track members and projects

**✅ Projects:**
- Create projects in workspaces
- Update project status
- Delete projects
- Track by workspace

**✅ Dashboard:**
- Welcome message
- Statistics cards
- Recent workspaces
- Quick actions
- Responsive layout

**✅ Settings:**
- Light/Dark/System theme
- Email notifications toggle
- Password change
- Secure logout

### 🎨 Design Features

- Premium, startup-grade UI
- Smooth animations (Framer Motion)
- Responsive design (mobile, tablet, desktop)
- Dark mode support
- Loading states
- Error handling
- Toast notifications
- Skeleton screens

### 📈 What's Next

After Module 1 is complete:

**Module 2:**
- AI/ML Integration
- LangGraph setup
- Advanced analytics
- Report generation

**Module 3:**
- RAG implementation
- Document processing
- Knowledge base

**Module 4:**
- Autonomous agents
- Multi-agent orchestration
- Workflow automation

### 💡 Tips

1. **Use API Docs:** Visit `http://localhost:8000/docs` for interactive API testing
2. **Browser DevTools:** Check Network tab to see API calls
3. **Database:** Access with `psql -U postgres -d ads_team`
4. **Hot Reload:** Backend and frontend both support hot reloading
5. **Logs:** Check terminal for detailed error messages

### 📞 Need Help?

- Check `README_MODULE1.md` for detailed documentation
- Review code comments in key files
- Check API error responses for hints
- Verify all prerequisites are installed

---

**You're all set! Happy developing! 🚀**
