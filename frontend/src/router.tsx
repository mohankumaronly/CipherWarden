import { createBrowserRouter, Navigate } from "react-router-dom";
import { LandingPage } from "./pages/LandingPage";
import { SetupVaultPage } from "./pages/SetupVaultPage";
import { UnlockVaultPage } from "./pages/UnlockVaultPage";
import { DashboardPage } from "./pages/DashboardPage";
import { SettingsPage } from "./pages/SettingsPage";

export const router = createBrowserRouter([
  { path: "/", element: <LandingPage /> },
  { path: "/setup", element: <SetupVaultPage /> },
  { path: "/unlock", element: <UnlockVaultPage /> },
  { path: "/dashboard", element: <DashboardPage /> },
  { path: "/settings", element: <SettingsPage /> },
  { path: "*", element: <Navigate to="/" replace /> },
]);
