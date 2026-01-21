import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from './components/AdminLayout';
import ProtectedRoute from './components/ProtectedRoute';
import PublicRoute from './components/PublicRoute';
import Login from './pages/Login';
// 导入所有页面
import AdminCompanies from './pages/Companies';
import AdminEmployees from './pages/Employees';
import AdminCategories from './pages/Categories';
import AdminVideos from './pages/Videos';
import AdminExams from './pages/Exams';
import AdminQuestions from './pages/Questions';
import AdminExamRecords from './pages/ExamRecords';
import AdminLearningRecords from './pages/LearningRecords';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* 登录页面 - 使用 PublicRoute，已登录用户会被重定向 */}
        <Route 
          path="/login" 
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          } 
        />
        
        {/* 需要登录的管理后台路由 - 使用 ProtectedRoute 保护整个 AdminLayout */}
        <Route
          path="/*"
          element={
            <ProtectedRoute>
            <AdminLayout>
              <Routes>
                <Route path="/companies" element={<AdminCompanies />} />
                <Route path="/employees" element={<AdminEmployees />} />
                <Route path="/categories" element={<AdminCategories />} />
                <Route path="/videos" element={<AdminVideos />} />
                <Route path="/exams" element={<AdminExams />} />
                <Route path="/questions" element={<AdminQuestions />} />
                <Route path="/exam-records" element={<AdminExamRecords />} />
                <Route path="/learning-records" element={<AdminLearningRecords />} />
                <Route path="/" element={<Navigate to="/companies" replace />} />
              </Routes>
            </AdminLayout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
