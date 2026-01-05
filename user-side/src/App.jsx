import { Routes, Route } from 'react-router-dom';

import './App.css';
import MainLayout from './components/MainLayout';
import Login from './pages/Login';
import Home from './pages/Home';
import CategoryDetail from './pages/CategoryDetail';
import CourseDetail from './pages/CourseDetail';
import VideoPlayer from './pages/VideoPlayer';
import ExamTaking from './pages/ExamTaking';
import UserManagement from './pages/UserManagement';

function App() {
  return (
    <div className='App'>
      <Routes>
        <Route path='/login' element={<Login />} />
        <Route path='/exam/record/:recordId/taking' element={<ExamTaking />} />
        <Route path='/exam/:courseId/taking' element={<ExamTaking />} />
        <Route
          path='/*'
          element={
            <MainLayout>
              <Routes>
                <Route path='/' element={<Home />} />
                <Route path='/category/:categoryId' element={<CategoryDetail />} />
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
