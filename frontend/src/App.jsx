import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import ComingSoon from "./pages/ComingSoon.jsx";
import ExperienceList from "./pages/ExperienceList.jsx";
import Home from "./pages/Home.jsx";
import NotFound from "./pages/NotFound.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="experiences" element={<ExperienceList />} />
        <Route path="experiences/:id" element={<ComingSoon title="Experience details" />} />
        <Route path="book/:slotId" element={<ComingSoon title="Book a place" />} />
        <Route path="login" element={<ComingSoon title="Log in" />} />
        <Route path="register" element={<ComingSoon title="Sign up" />} />
        <Route path="profile" element={<ComingSoon title="My profile" />} />
        <Route path="dashboard" element={<ComingSoon title="My bookings" />} />
        <Route path="host" element={<ComingSoon title="Host dashboard" />} />
        <Route path="admin" element={<ComingSoon title="Admin approvals" />} />
        <Route path="planner" element={<ComingSoon title="AI trip planner" />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}