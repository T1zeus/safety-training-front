import { Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import AdminProtectedRoute from '../../components/admin/AdminProtectedRoute';
import AdminCompanies from './Companies';
import AdminEmployees from './Employees';
import AdminCategories from './Categories';
import AdminVideos from './Videos';
import AdminQuestions from './Questions';
import AdminExams from './Exams';
import AdminExamRecords from './ExamRecords';
import AdminLearningRecords from './LearningRecords';

function AdminApp() {
  return (
    <AdminProtectedRoute>
      <AdminLayout>
        <Routes>
          <Route path="/companies" element={<AdminCompanies />} />
          <Route path="/employees" element={<AdminEmployees />} />
          <Route path="/categories" element={<AdminCategories />} />
          <Route path="/videos" element={<AdminVideos />} />
          <Route path="/questions" element={<AdminQuestions />} />
          <Route path="/exams" element={<AdminExams />} />
          <Route path="/exam-records" element={<AdminExamRecords />} />
          <Route path="/learning-records" element={<AdminLearningRecords />} />
          <Route path="*" element={<Navigate to="/admin/companies" replace />} />
        </Routes>
      </AdminLayout>
    </AdminProtectedRoute>
  );
}

export default AdminApp;
