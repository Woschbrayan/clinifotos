import { Navigate, Outlet, createBrowserRouter } from 'react-router';
import { AppLayout } from '@/components/layout/app-layout';
import { PageLoader } from '@/components/ui/misc';
import { useAuth } from '@/features/auth/auth-context';
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from '@/features/auth/auth-pages';
import { OnboardingPage } from '@/features/auth/onboarding-page';
import { BeforeAfterPage } from '@/features/before-after/before-after-page';
import { DashboardPage } from '@/features/dashboard/dashboard-page';
import { PatientDetailPage } from '@/features/patients/patient-detail-page';
import { PatientsPage } from '@/features/patients/patients-page';
import { SettingsPage } from '@/features/settings/settings-page';

function RequireAuth() {
  const { status, user } = useAuth();
  if (status === 'loading') return <PageLoader />;
  if (status === 'anonymous') return <Navigate to="/login" replace />;
  if (!user?.onboardingCompleted) return <Navigate to="/boas-vindas" replace />;
  return <Outlet />;
}

function RequireOnboarding() {
  const { status, user } = useAuth();
  if (status === 'loading') return <PageLoader />;
  if (status === 'anonymous') return <Navigate to="/login" replace />;
  if (user?.onboardingCompleted) return <Navigate to="/" replace />;
  return <Outlet />;
}

function GuestOnly() {
  const { status } = useAuth();
  if (status === 'loading') return <PageLoader />;
  if (status === 'authenticated') return <Navigate to="/" replace />;
  return <Outlet />;
}

export const router = createBrowserRouter([
  {
    element: <GuestOnly />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/cadastro', element: <RegisterPage /> },
      { path: '/esqueci-senha', element: <ForgotPasswordPage /> },
    ],
  },
  { path: '/redefinir-senha', element: <ResetPasswordPage /> },
  {
    element: <RequireOnboarding />,
    children: [{ path: '/boas-vindas', element: <OnboardingPage /> }],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <DashboardPage /> },
          { path: '/pacientes', element: <PatientsPage /> },
          { path: '/pacientes/:id', element: <PatientDetailPage /> },
          { path: '/pacientes/:id/antes-e-depois', element: <BeforeAfterPage /> },
          { path: '/configuracoes', element: <SettingsPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
