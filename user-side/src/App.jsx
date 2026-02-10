import { Routes, Route } from 'react-router-dom';

import './App.css';
import MainLayout from './components/MainLayout';
import ProtectedRoute from './components/ProtectedRoute';
import PublicRoute from './components/PublicRoute';
import Login from './pages/Login';
import Home from './pages/Home';
import CategoryDetail from './pages/CategoryDetail';
import CourseDetail from './pages/CourseDetail';
import VideoPlayer from './pages/VideoPlayer';
import ExamTaking from './pages/ExamTaking';
import UserManagement from './pages/UserManagement';
import LearningRecords from './pages/LearningRecords';
import ExamRecords from './pages/ExamRecords';

// 管理后台
import AdminApp from './pages/admin/AdminApp';

function App() {
  return (
    <div className='App'>
      <Routes>
        {/* 登录页面 - 使用 PublicRoute，已登录用户会被重定向 */}
        <Route
          path='/login'
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />

        {/* 考试页面 - 需要登录保护 */}
        <Route
          path='/exam/record/:recordId/taking'
          element={
            <ProtectedRoute>
              <ExamTaking />
            </ProtectedRoute>
          }
        />
        <Route
          path='/exam/:courseId/taking'
          element={
            <ProtectedRoute>
              <ExamTaking />
            </ProtectedRoute>
          }
        />

        {/* 管理后台路由 */}
        <Route path="/admin/*" element={<AdminApp />} />

        {/* 需要登录的主应用路由 - 使用 ProtectedRoute 保护整个 MainLayout */}
        <Route
          path='/*'
          element={
            <ProtectedRoute>
              <MainLayout>
                <Routes>
                  <Route path='/' element={<Home />} />
                  <Route path='/category/:categoryId' element={<CategoryDetail />} />
                  <Route path='/course/:courseId' element={<CourseDetail />} />
                  <Route path='/player/resource/:resourceId' element={<VideoPlayer />} />
                  <Route path='/learning-records' element={<LearningRecords />} />
                  <Route path='/exam-records' element={<ExamRecords />} />
                  <Route path='/user-management' element={<UserManagement />} />
                </Routes>
              </MainLayout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </div>
  );
}

export default App;
