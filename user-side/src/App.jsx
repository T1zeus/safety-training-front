import { Routes, Route } from 'react-router-dom';

import './App.css';
import MainLayout from './components/MainLayout';
import AdminLayout from './components/AdminLayout';
import Login from './pages/Login';
import Home from './pages/Home';
import CourseDetail from './pages/CourseDetail';
import VideoPlayer from './pages/VideoPlayer';
import ExamTaking from './pages/ExamTaking';
import UserManagement from './pages/UserManagement';
import AdminCompanies from './pages/Admin/Companies';
import AdminEmployees from './pages/Admin/Employees';
import AdminCategories from './pages/Admin/Categories';
import AdminVideos from './pages/Admin/Videos';
import AdminExams from './pages/Admin/Exams';
import AdminQuestions from './pages/Admin/Questions';
import AdminSettings from './pages/Admin/Settings';

function App() {
  return (
    <div className='App'>
      <Routes>
        <Route path='/login' element={<Login />} />
        <Route path='/exam/record/:recordId/taking' element={<ExamTaking />} />
        <Route path='/exam/:courseId/taking' element={<ExamTaking />} />
        <Route
          path='/admin/*'
          element={
            <AdminLayout>
              <Routes>
                <Route path='/companies' element={<AdminCompanies />} />
                <Route path='/employees' element={<AdminEmployees />} />
                <Route path='/categories' element={<AdminCategories />} />
                <Route path='/videos' element={<AdminVideos />} />
                <Route path='/exams' element={<AdminExams />} />
                <Route path='/questions' element={<AdminQuestions />} />
                <Route path='/settings' element={<AdminSettings />} />
                <Route path='/' element={<AdminCompanies />} />
              </Routes>
            </AdminLayout>
          }
        />
        <Route
          path='/*'
          element={
            <MainLayout>
              <Routes>
                <Route path='/' element={<Home />} />
                <Route path='/course/:courseId' element={<CourseDetail />} />
                <Route path='/player/resource/:resourceId' element={<VideoPlayer />} />
                <Route path='/my-learning' element={<div>我的学习页面（待开发）</div>} />
                <Route path='/learning-record' element={<div>学习记录页面（待开发）</div>} />
                <Route path='/user-management' element={<UserManagement />} />
              </Routes>
            </MainLayout>
          }
        />
      </Routes>
    </div>
  );
}

export default App;
