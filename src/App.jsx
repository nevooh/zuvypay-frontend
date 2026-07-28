import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Signup from './pages/Signup';
import VerifyOtp from './pages/VerifyOtp';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Company from './pages/Company';
import Employees from './pages/Employees';
import Allowances from './pages/Allowances';
import RunPayroll from './pages/RunPayroll';
import Team from './pages/Team';
import Pay from './pages/Pay';
import Downloads from './pages/Downloads';
import History from './pages/History';
import AdminBankSubmissions from './pages/AdminBankSubmissions';
import AdminCompanies from './pages/AdminCompanies';
import RequireAuth from './components/RequireAuth';
import Layout from './components/Layout';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* public */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/verify-otp" element={<VerifyOtp />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* protected */}
        <Route element={<RequireAuth />}>
          <Route path="/app" element={<Layout />}>
            <Route index element={<Navigate to="company" replace />} />
            <Route path="company" element={<Company />} />
            <Route path="employees" element={<Employees />} />
            <Route path="allowances" element={<Allowances />} />
            <Route path="run" element={<RunPayroll />} />
            <Route path="team" element={<Team />} />
            <Route path="pay" element={<Pay />} />
            <Route path="downloads" element={<Downloads />} />
            <Route path="history" element={<History />} />
            {/* deliberately not in the sidebar — admin-only, URL-only, gated server-side */}
            <Route path="admin/bank-submissions" element={<AdminBankSubmissions />} />
            <Route path="admin/companies" element={<AdminCompanies />} />
          </Route>
        </Route>

        <Route path="*" element={<Login />} />
      </Routes>
    </BrowserRouter>
  );
}