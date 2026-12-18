import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './lib/authContext.tsx';
import { BlogDetailPage } from './pages/BlogDetailPage.tsx';
import { BlogListPage } from './pages/BlogListPage.tsx';
import { CustomPageView } from './pages/CustomPageView.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { AdminLayout } from './pages/admin/AdminLayout.tsx';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/blog" element={<BlogListPage />} />
          <Route path="/blog/:slug" element={<BlogDetailPage />} />
          <Route path="/admin" element={<AdminLayout />} />
          <Route path="/:slug" element={<CustomPageView />} />
          <Route path="/:pageSlug/:slug" element={<BlogDetailPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
