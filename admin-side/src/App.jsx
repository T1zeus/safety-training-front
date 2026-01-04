import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from './components/AdminLayout';
import Login from './pages/Login';
// 导入所有页面
import AdminCompanies from './pages/Companies';
import AdminEmployees from './pages/Employees';
import AdminCategories from './pages/Categories';
import AdminVideos from './pages/Videos';
import AdminExams from './pages/Exams';
import AdminQuestions from './pages/Questions';
import AdminSettings from './pages/Settings';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/*"
          element={
            <AdminLayout>
              <Routes>
                <Route path="/companies" element={<AdminCompanies />} />
                <Route path="/employees" element={<AdminEmployees />} />
                <Route path="/categories" element={<AdminCategories />} />
                <Route path="/videos" element={<AdminVideos />} />
                <Route path="/exams" element={<AdminExams />} />
                <Route path="/questions" element={<AdminQuestions />} />
                <Route path="/settings" element={<AdminSettings />} />
                <Route path="/" element={<Navigate to="/companies" replace />} />
              </Routes>
            </AdminLayout>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
