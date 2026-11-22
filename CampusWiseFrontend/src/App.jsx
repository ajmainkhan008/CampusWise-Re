
import { Routes, Route, Navigate } from 'react-router-dom'

import Login from './pages/Login'
import Register from './pages/Register'
import AdminRegister from './pages/AdminRegister'
import Dashboard from './pages/Dashboard'
import Profile from './pages/Profile'
import Internships from './pages/Internships'
import InternshipDetail from './pages/InternshipDetail'
import Chatbot from './pages/Chatbot'
import RoutinePage from './routine/RoutinePage'

import AdminPanel from './pages/AdminPanel'
import AdminInternships from './pages/AdminInternships'
import AdminEvents from './pages/AdminEvents'
import AdminRoutine from './pages/AdminRoutine'
import AdminDocuments from './pages/AdminDocuments'
import AdminRequests from './pages/AdminRequests'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />

      <Route path="/register" element={<Register />} />
      <Route path="/admin/register" element={<AdminRegister />} />

      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/routine" element={<RoutinePage />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/chatbot" element={<Chatbot />} />

      <Route path="/internships" element={<Internships />} />
      <Route path="/internships/:id" element={<InternshipDetail />} />

      <Route path="/admin" element={<AdminPanel />} />
      <Route path="/admin/internships" element={<AdminInternships />} />
      <Route path="/admin/events" element={<AdminEvents />} />
      <Route path="/admin/routine" element={<AdminRoutine />} />
      <Route path="/admin/documents" element={<AdminDocuments />} />
      <Route path="/admin/requests" element={<AdminRequests />} />

      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  )
}

export default App
