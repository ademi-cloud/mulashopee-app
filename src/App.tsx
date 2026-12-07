import { Navigate, Route, Routes } from 'react-router-dom'
import Landing from './pages/Landing'
import Login from './pages/Login'
import MemberHome from './pages/MemberHome'
import Lessons from './pages/Lessons'
import AdminDashboard from './pages/AdminDashboard'
import GuidePage from './pages/GuidePage'
import Calculator from './pages/Calculator'
import SavedProducts from './pages/SavedProducts'
import MemberLayout from './components/MemberLayout'
import { RequireAdmin, RequireAuth } from './components/Guards'
import Tracker from './components/Tracker'

export default function App() {
  return (
    <>
    <Tracker />
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/kalkulator" element={<Calculator />} />
      <Route path="/kalkulator/produk" element={<RequireAuth><SavedProducts /></RequireAuth>} />
      <Route element={<RequireAuth><MemberLayout /></RequireAuth>}>
        <Route path="/ahli" element={<MemberHome />} />
        <Route path="/ahli/video" element={<Lessons kind="video" />} />
        <Route path="/ahli/panduan" element={<Lessons kind="panduan" />} />
        <Route path="/ahli/panduan/:id" element={<GuidePage />} />
        <Route path="/ahli/ebook" element={<Navigate to="/ahli/panduan" replace />} />
        <Route path="/admin" element={<RequireAdmin><AdminDashboard /></RequireAdmin>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  )
}
