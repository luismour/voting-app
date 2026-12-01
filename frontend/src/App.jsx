import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import Delegado from './pages/Delegado.jsx';
import Cadastro from './pages/Cadastro.jsx';
import Admin from './pages/Admin.jsx';
import Telao from './pages/Telao.jsx';
import { ToastProvider } from './components/Toast.jsx';
import OfflineBanner from './components/OfflineBanner.jsx';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Delegado />} />
            <Route path="/cadastro" element={<Cadastro />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/telao" element={<Telao />} />
          </Routes>
        </BrowserRouter>
        <OfflineBanner />
      </ToastProvider>
    </MotionConfig>
  );
}
