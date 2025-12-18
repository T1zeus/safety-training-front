import { useState } from 'react'
import { Routes, Route } from 'react-router-dom'

import './App.css'
import Login from './pages/Login'
import Home from './pages/Home'
import VideoPlayer from './pages/VideoPlayer'

function App() {

  return (
    <div className='App'>
      <Routes>
        <Route path='/player' element={<VideoPlayer />} />
        <Route path='/login' element={<Login />} />
        <Route path='/' element={<Home />} />
      </Routes>
    </div>
  )
}

export default App
