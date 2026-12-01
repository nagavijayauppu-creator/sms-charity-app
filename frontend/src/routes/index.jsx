import { createBrowserRouter, Navigate, Outlet } from "react-router-dom";

import App from "../App.jsx";
import Login from "../Pages/Login/Login.jsx";
import Signup from "../Pages/Signup/Signup.jsx";
import ForgotPassword from "../Pages/ForgotPassword/ForgotPassword.jsx";
import Dashboard from "../Pages/DashBoard/DashBoard.jsx";
import Home from "../Pages/Home/Home.jsx";
import GalleryViewAll from "../components/home/GalleryViewAll.jsx";
import ProgramsViewAll from "../components/home/ProgramsViewAll.jsx";

// Protected Route
const ProtectedRoute = () => {
  const isLoggedIn = sessionStorage.getItem("isLoggedIn") === "true";

  return isLoggedIn ? (
    // Follow as per routing
    <Outlet />
  ) : (
    // Navigate to default route
    <Navigate to="/" replace />
  );
};

// Public Route - Prevent logged-in users from accessing login
const PublicRoute = () => {
  const isLoggedIn = sessionStorage.getItem("isLoggedIn") === "true";

  return isLoggedIn ? (
    // Navigate to dashboard if already logged in
    <Navigate to="/dashboard" replace />
  ) : (
    // Follow as per routing
    <Outlet />
  );
};

const router = createBrowserRouter([
  {
    path: "/*",
    element: <App />,
    children: [
      {
        index: true,
        element: <Home />,
      },
      {
        path: "gallery/all",
        element: <GalleryViewAll />,
      },
      {
        path: "programs/all",
        element: <ProgramsViewAll />,
      },
      {
        element: <PublicRoute />,
        children: [
          {
            path: "login",
            element: <Login />,
          },
          {
            path: "signup",
            element: <Signup />,
          },
          {
            path: "forgot-password",
            element: <ForgotPassword />,
          },
        ],
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            path: "dashboard/*",
            element: <Dashboard />,
          },
        ],
      },
      // Catch-all route for undefined paths
      {
        path: "*",
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);

export default router;
