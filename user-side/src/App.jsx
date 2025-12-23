import { Routes, Route } from 'react-router-dom';

import './App.css';
import MainLayout from './components/MainLayout';
import Login from './pages/Login';
import Home from './pages/Home';
import VideoPlayer from './pages/VideoPlayer';
import ExamTaking from './pages/ExamTaking';

function App() {
  return (
    <div className='App'>
      <Routes>
        <Route path='/login' element={<Login />} />
        <Route path='/exam/:courseId/taking' element={<ExamTaking />} />
        <Route
          path='/*'
          element={
            <MainLayout>
              <Routes>
                <Route path='/' element={<Home />} />
                <Route path='/player/:videoId' element={<VideoPlayer />} />
                <Route path='/my-learning' element={<div>我的学习页面（待开发）</div>} />
                <Route path='/learning-record' element={<div>学习记录页面（待开发）</div>} />
              </Routes>
            </MainLayout>
          }
        />
      </Routes>
    </div>
  );
}

export default App;
