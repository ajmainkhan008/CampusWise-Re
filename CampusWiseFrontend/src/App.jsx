import { Routes, Route, Navigate } from 'react-router-dom'

import Login from './pages/Login'
import Register from './pages/Register'
import AdminRegister from './pages/AdminRegister'
import Dashboard from './pages/Dashboard'
import Profile from './pages/Profile'
import Internships from './pages/Internships'
import InternshipDetail from './pages/InternshipDetail'
import Events from './pages/Events'
import Chatbot from './pages/Chatbot'
import RoutinePage from './routine/RoutinePage'

import CampusWiseLayout from './components/CampusWiseLayout'

import AdminLayout from './pages/AdminLayout'
import AdminPanel from './pages/AdminPanel'
import AdminInternships from './pages/AdminInternships'
import AdminEvents from './pages/AdminEvents'
import AdminRoutine from './pages/AdminRoutine'
import AdminDocuments from './pages/AdminDocuments'
import AdminRequests from './pages/AdminRequests'
import AdminFeedback from './pages/AdminFeedback'
import AdminUnanswered from './pages/AdminUnanswered'
import AdminStudents from './pages/AdminStudents'

function App() {
  return (
    <Routes>
      {/* Public pages: no CampusWise sidebar */}
      <Route path="/" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/admin/register" element={<AdminRegister />} />
      <Route path="/guest-chat" element={<Chatbot guestMode />} />

      {/* Shared sidebar remains mounted while navigating between these pages */}
      <Route element={<CampusWiseLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/routine" element={<RoutinePage />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/chatbot" element={<Chatbot />} />
        <Route path="/internships" element={<Internships />} />
        <Route path="/internships/:id" element={<InternshipDetail />} />
        <Route path="/events" element={<Events />} />

        {/* Existing admin routing and admin permissions are unchanged.
            Note: AdminLayout may display its own secondary navigation. */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminPanel />} />
          <Route path="internships" element={<AdminInternships />} />
          <Route path="events" element={<AdminEvents />} />
          <Route path="routine" element={<AdminRoutine />} />
          <Route path="documents" element={<AdminDocuments />} />
          <Route path="feedback" element={<AdminFeedback />} />
          <Route path="unanswered" element={<AdminUnanswered />} />
          <Route path="requests" element={<AdminRequests />} />
          <Route path="students" element={<AdminStudents />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  )
}

export default App
