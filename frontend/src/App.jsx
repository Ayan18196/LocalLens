import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import BookingPage from "./pages/BookingPage.jsx";
import CustomerDashboard from "./pages/CustomerDashboard.jsx";
import ExperienceDetails from "./pages/ExperienceDetails.jsx";
import ExperienceList from "./pages/ExperienceList.jsx";
import HostDashboard from "./pages/HostDashboard.jsx";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import NotFound from "./pages/NotFound.jsx";
import Profile from "./pages/Profile.jsx";
import Register from "./pages/Register.jsx";
import TripPlanner from "./pages/TripPlanner.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="experiences" element={<ExperienceList />} />
        <Route path="experiences/:id" element={<ExperienceDetails />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="book/:slotId" element={<ProtectedRoute roles={["customer"]}><BookingPage /></ProtectedRoute>} />
        <Route path="profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="dashboard" element={<ProtectedRoute roles={["customer", "admin"]}><CustomerDashboard /></ProtectedRoute>} />
        <Route path="host" element={<ProtectedRoute roles={["host"]}><HostDashboard /></ProtectedRoute>} />
        <Route path="admin" element={<ProtectedRoute roles={["admin"]}><AdminDashboard /></ProtectedRoute>} />
        <Route path="planner" element={<ProtectedRoute><TripPlanner /></ProtectedRoute>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}