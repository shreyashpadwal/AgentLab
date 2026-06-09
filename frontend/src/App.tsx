import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Suspense, lazy } from "react";
import { motion } from "framer-motion";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { Loader } from "lucide-react";
import { Toaster } from "react-hot-toast";

// Lazy load pages
const LandingPage = lazy(() =>
  import("@/pages/LandingPage").then((m) => ({ default: m.LandingPage }))
);
const LoginPage = lazy(() =>
  import("@/pages/auth/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import("@/pages/auth/RegisterPage").then((m) => ({ default: m.RegisterPage }))
);
const Dashboard = lazy(() =>
  import("@/pages/Dashboard").then((m) => ({ default: m.default }))
);
const WorkspacesPage = lazy(() =>
  import("@/pages/WorkspacesPage").then((m) => ({ default: m.WorkspacesPage }))
);
const WorkspaceDetailPage = lazy(() =>
  import("@/pages/WorkspaceDetail").then((m) => ({ default: m.WorkspaceDetailPage }))
);
const ProjectsPage = lazy(() =>
  import("@/pages/Projects").then((m) => ({ default: m.ProjectsPage }))
);
const ProjectDetailPage = lazy(() =>
  import("@/pages/ProjectDetail").then((m) => ({ default: m.ProjectDetailPage }))
);
const ProfilePage = lazy(() =>
  import("@/pages/ProfilePage").then((m) => ({ default: m.ProfilePage }))
);
const SettingsPage = lazy(() =>
  import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);
const NotFoundPage = lazy(() =>
  import("@/pages/NotFound").then((m) => ({ default: m.NotFoundPage }))
);
const AppShell = lazy(() =>
  import("@/components/layout/AppShell").then((m) => ({ default: m.default }))
);
const DatasetCenter = lazy(() =>
  import("@/pages/DatasetCenter").then((m) => ({ default: m.DatasetCenter }))
);
const DocumentCenter = lazy(() =>
  import("@/pages/DocumentCenter").then((m) => ({ default: m.DocumentCenter }))
);
const AgentMonitor = lazy(() =>
  import("@/pages/AgentMonitor").then((m) => ({ default: m.AgentMonitor }))
);
const DatasetAnalysis = lazy(() =>
  import("@/pages/DatasetAnalysis").then((m) => ({ default: m.DatasetAnalysis }))
);
const MLDashboard = lazy(() =>
  import("@/pages/MLDashboard").then((m) => ({ default: m.MLDashboard }))
);
const KnowledgeCenter = lazy(() =>
  import("@/pages/KnowledgeCenter").then((m) => ({ default: m.KnowledgeCenter }))
);
const ResearchDashboard = lazy(() =>
  import("@/pages/ResearchDashboard").then((m) => ({ default: m.ResearchDashboard }))
);
const MemoryCenter = lazy(() =>
  import("@/pages/MemoryCenter").then((m) => ({ default: m.MemoryCenter }))
);
const LearningDashboard = lazy(() =>
  import("@/pages/LearningDashboard").then((m) => ({ default: m.LearningDashboard }))
);
const EvaluationCenter = lazy(() =>
  import("@/pages/EvaluationCenter").then((m) => ({ default: m.EvaluationCenter }))
);
const ReviewerDashboard = lazy(() =>
  import("@/pages/ReviewerDashboard").then((m) => ({ default: m.ReviewerDashboard }))
);
const ExecutiveDashboard = lazy(() =>
  import("@/pages/ExecutiveDashboard").then((m) => ({ default: m.ExecutiveDashboard }))
);
const ReportLibrary = lazy(() =>
  import("@/pages/ReportLibrary").then((m) => ({ default: m.ReportLibrary }))
);
const InsightsDashboard = lazy(() =>
  import("@/pages/InsightsDashboard").then((m) => ({ default: m.InsightsDashboard }))
);

const LoadingFallback = () => (
  <div className="flex items-center justify-center min-h-screen bg-slate-950">
    <motion.div
      animate={{ rotate: 360 }}
      transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
    >
      <Loader className="w-7 h-7 text-violet-500" />
    </motion.div>
  </div>
);

function App() {
  return (
    <>
      <BrowserRouter>
        <Suspense fallback={<LoadingFallback />}>
          <Routes>
            {/* Public landing page */}
            <Route path="/" element={<LandingPage />} />

            {/* Auth routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Protected app routes */}
            <Route
              element={
                <ProtectedRoute>
                  <AppShell />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/workspaces" element={<WorkspacesPage />} />
              <Route path="/workspaces/:id" element={<WorkspaceDetailPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/projects/:id" element={<ProjectDetailPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/datasets" element={<DatasetCenter />} />
              <Route path="/documents" element={<DocumentCenter />} />
              <Route path="/analytics" element={<ExecutiveDashboard />} />
              <Route path="/projects/:id/datasets" element={<DatasetCenter />} />
              <Route path="/projects/:id/documents" element={<DocumentCenter />} />
              <Route path="/agents" element={<AgentMonitor />} />
              <Route path="/datasets/:id/analysis" element={<DatasetAnalysis />} />
              <Route path="/ml" element={<MLDashboard />} />
              <Route path="/knowledge" element={<KnowledgeCenter />} />
              <Route path="/research" element={<ResearchDashboard />} />
              <Route path="/memory" element={<MemoryCenter />} />
              <Route path="/learning" element={<LearningDashboard />} />
              <Route path="/evaluation" element={<EvaluationCenter />} />
              <Route path="/reviewer" element={<ReviewerDashboard />} />
              <Route path="/executive" element={<ExecutiveDashboard />} />
              <Route path="/reports" element={<ReportLibrary />} />
              <Route path="/insights" element={<InsightsDashboard />} />
            </Route>

            {/* 404 */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>

      {/* Global toast notifications */}
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#1e293b',
            color: '#f8fafc',
            border: '1px solid rgba(51,65,85,0.8)',
            borderRadius: '12px',
            fontSize: '14px',
          },
          success: { iconTheme: { primary: '#a78bfa', secondary: '#1e293b' } },
          error: { iconTheme: { primary: '#f87171', secondary: '#1e293b' } },
        }}
      />
    </>
  );
}

export default App;
