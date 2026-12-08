import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import ErrorBoundary from "./components/ErrorBoundary";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import SignUp from "./pages/SignUp";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/Dashboard";
import AdminApprovals from "./pages/AdminApprovals";
import CodeSandbox from "./pages/CodeSandbox";
import CoursesPage from "./pages/CoursesPage";
import CourseDetailPage from "./pages/CourseDetailPage";

import TaskPage from "./pages/TaskPage";
import TeacherDashboard from "./pages/TeacherDashboard";
import TeacherStudents from "./pages/TeacherStudents";
import SubmissionReview from "./pages/SubmissionReview";
import Leaderboard from "./pages/Leaderboard";
import StudentProfile from "./pages/StudentProfile";
import AdminCourses from "./pages/AdminCourses";
import AuditLog from "./pages/AuditLog";
import FeatureGate from "./components/FeatureGate";
import { EntitlementsProvider } from "./contexts/EntitlementsContext";
import Pricing from "./pages/billing/Pricing";
import PackageBuilder from "./pages/billing/PackageBuilder";
import Checkout from "./pages/billing/Checkout";
import MyPlan from "./pages/billing/MyPlan";
import SchoolSeats from "./pages/billing/SchoolSeats";
import AdminSubscriptions from "./pages/admin/subscriptions/AdminSubscriptions";
import ProjectsPage from "./pages/ProjectsPage";
import ProjectEditor from "./pages/ProjectEditor";
import LiveClassesPage from "./pages/LiveClassesPage";
import LiveClassRoom from "./pages/LiveClassRoom";
import CreateClass from "./pages/CreateClass";
import SiteSettings from "./pages/SiteSettings";
import PaymentPage from "./pages/PaymentPage";
import AdminPayments from "./pages/admin/AdminPayments";
import Learn from "./pages/Learn";
import AdminAnalytics from "./pages/AdminAnalytics";
import AdminUserManagement from "./pages/AdminUserManagement";
import DesignTemplates from "./pages/admin/DesignTemplates";
import AdminOverview from "./pages/admin/AdminOverview";
import AdminCoursePage from "./pages/admin/AdminCoursePage";
import CoursePublic from "./pages/CoursePublic";
import AdminLayout from "./components/admin/AdminLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import BottomNav from "./components/BottomNav";
import LogoLoader from "./components/brand/LogoLoader";
import { supabase } from "./lib/supabase";
import { LanguageProvider } from "./i18n/LanguageContext";
import RouteTracker from "./components/RouteTracker";
import ConsentBanner from "./components/ConsentBanner";
import Try from "./pages/Try";
import Schools from "./pages/Schools";
import Privacy from "./pages/Privacy";
import ParentDashboard from "./pages/ParentDashboard";
import AdminSchools from "./pages/admin/AdminSchools";
import AdminPartners from "./pages/admin/AdminPartners";
import AdminEmails from "./pages/admin/AdminEmails";
import AdminGrowth from "./pages/admin/AdminGrowth";

// The robot lab pulls in three.js and the Rapier physics engine: load it only when opened.
const RobotLab = lazy(() => import("./pages/robotlab/RobotLab"));
// The drone lab (part of the Robot Lab): its 3D room and Python runner load only when opened.
const DroneLab = lazy(() => import("./pages/dronelab/DroneLab"));

// Keep the language choice on the profile of a signed-in person.
function saveLangToProfile(lang) {
  supabase.auth.getSession().then(({ data }) => {
    if (data?.session) supabase.rpc("update_my_details", { p: { preferred_lang: lang } }).then(() => {}, () => {});
  });
}

// Unknown URL: signed-in users go to the dashboard instead of the public
// landing page; signed-out visitors see the landing page.
function FallbackRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LogoLoader />;
  return user ? <Navigate to="/dashboard" replace /> : <Landing />;
}

export default function App() {
  return (
    <ErrorBoundary>
    <BrowserRouter>
      <AuthProvider>
        <LanguageProvider onChange={saveLangToProfile}>
        <RouteTracker />
        <EntitlementsProvider>
        <ThemeProvider>
        {/* Keyboard/screen-reader skip link; main wraps the routes with
            display:contents so page layouts are completely unaffected.
            The reveal on focus is pure CSS (.skip-link:focus in index.css). */}
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <main id="main-content" tabIndex={-1} style={{ display: "contents" }}>
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<SignUp />} />
          {/* Password-reset link target (recovery session, not gated) */}
          <Route path="/reset-password" element={<ResetPassword />} />
          {/* Pricing and the package builder are public */}
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/pricing/build" element={<PackageBuilder />} />
          <Route path="/try" element={<Try />} />
          <Route path="/schools" element={<Schools />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/course/:courseId" element={<CoursePublic />} />

          <Route
            path="/tasks/:taskId"
            element={
              <ProtectedRoute>
                <TaskPage />
              </ProtectedRoute>
            }
          />

          {/* Sandbox */}
          <Route
            path="/sandbox"
            element={
              <ProtectedRoute>
                <CodeSandbox />
              </ProtectedRoute>
            }
          />

          {/* Signed-in home, courses, classes, projects, leaderboard and
              profile share the sidebar shell; it shows each role its own navigation. */}
          <Route
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/courses/:courseId" element={<CourseDetailPage />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/profile" element={<StudentProfile />} />
            <Route path="/classes" element={<LiveClassesPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/payment" element={<PaymentPage />} />
            <Route path="/my-plan" element={<MyPlan />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/school" element={<SchoolSeats />} />
            <Route path="/parent" element={<ParentDashboard />} />
          </Route>

          {/* Teacher area — same shell as admin (sidebar + top bar); the
              layout shows teacher navigation to teachers, admin navigation
              to admins. requiredRole="teacher" also admits admins. */}
          <Route
            element={
              <ProtectedRoute requiredRole="teacher">
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/teacher" element={<TeacherDashboard />} />
            <Route path="/teacher/students" element={<TeacherStudents />} />
            <Route path="/teacher/review" element={<SubmissionReview />} />
          </Route>

          {/* Admin area — every page shares AdminLayout (sidebar + top bar).
              The layout route is guarded for admin; super-admin pages add
              their own stricter guard inside. */}
          <Route
            element={
              <ProtectedRoute requiredRole="admin">
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/admin" element={<AdminOverview />} />
            <Route path="/admin/courses" element={<AdminCourses />} />
            <Route path="/admin/payments" element={<AdminPayments />} />
            <Route path="/admin/schools" element={<AdminSchools />} />
            <Route path="/admin/partners" element={<AdminPartners />} />
            <Route path="/admin/growth" element={<AdminGrowth />} />
            <Route path="/admin/analytics" element={<AdminAnalytics />} />
            <Route path="/admin/site-settings" element={<SiteSettings />} />
            <Route path="/admin/designs" element={<DesignTemplates />} />
            <Route
              path="/admin/courses/:courseId/page"
              element={
                <ProtectedRoute requiredRole="super_admin">
                  <AdminCoursePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute requiredRole="super_admin">
                  <AdminUserManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/approvals"
              element={
                <ProtectedRoute requiredRole="super_admin">
                  <AdminApprovals />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/subscriptions"
              element={
                <ProtectedRoute requiredRole="super_admin">
                  <AdminSubscriptions />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/emails"
              element={
                <ProtectedRoute requiredRole="super_admin">
                  <AdminEmails />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/audit-log"
              element={
                <ProtectedRoute requiredRole="super_admin">
                  <AuditLog />
                </ProtectedRoute>
              }
            />
          </Route>
          <Route path="/super-admin" element={<Navigate to="/admin" replace />} />

          <Route
            path="/projects/:projectId"
            element={
              <ProtectedRoute>
                <ProjectEditor />
              </ProtectedRoute>
            }
          />

          <Route
            path="/classes/create"
            element={
              <ProtectedRoute>
                <CreateClass />
              </ProtectedRoute>
            }
          />
          <Route
            path="/classes/:classId"
            element={
              <ProtectedRoute>
                <LiveClassRoom />
              </ProtectedRoute>
            }
          />


          {/* Robot lab (3D work cell, teach pendant, lessons) */}
          <Route
            path="/simulation"
            element={
              <ProtectedRoute>
                <FeatureGate
                  feature="robot_lab"
                  page
                  taster={
                    // Free members get a taste: lesson 1 and jogging.
                    <Suspense fallback={<LogoLoader label="Loading the robot lab…" />}>
                      <RobotLab taster />
                    </Suspense>
                  }
                >
                  <Suspense fallback={<LogoLoader label="Loading the robot lab…" />}>
                    <RobotLab />
                  </Suspense>
                </FeatureGate>
              </ProtectedRoute>
            }
          />

          {/* Drone lab: program a drone in Python. Same feature as the robot arm; free members get mission 1. */}
          <Route
            path="/simulation/drone"
            element={
              <ProtectedRoute>
                <FeatureGate
                  feature="robot_lab"
                  page
                  taster={
                    <Suspense fallback={<LogoLoader label="Loading the drone lab…" />}>
                      <DroneLab taster />
                    </Suspense>
                  }
                >
                  <Suspense fallback={<LogoLoader label="Loading the drone lab…" />}>
                    <DroneLab />
                  </Suspense>
                </FeatureGate>
              </ProtectedRoute>
            }
          />

          {/* Learning Engine: open to everyone. The library and course books are free; the labs need Data Lab
              (the engine locks them; signed out there are no features, so they stay locked). */}
          <Route path="/learn" element={<Learn />} />

          {/* Catch all */}
          <Route path="*" element={<FallbackRoute />} />
        </Routes>
        </main>
        <BottomNav />
        <ConsentBanner />
        </ThemeProvider>
        </EntitlementsProvider>
        </LanguageProvider>
      </AuthProvider>
    </BrowserRouter>
    </ErrorBoundary>
  );
}
