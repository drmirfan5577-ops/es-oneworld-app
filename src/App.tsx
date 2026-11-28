import { BrowserRouter, Route, Routes } from "react-router-dom";
import { DefaultProviders } from "./components/providers/default.tsx";
import { useServiceWorker } from "@/hooks/use-service-worker.ts";
import AuthCallback from "./pages/auth/Callback.tsx";
import NotFound from "./pages/NotFound.tsx";
import AppLayout from "./pages/layout/AppLayout.tsx";
import ChatPage from "./pages/chat/page.tsx";
import RecordsPage from "./pages/records/page.tsx";
import TasksPage from "./pages/tasks/page.tsx";
import AdminPage from "./pages/admin/page.tsx";
import HomePage from "./pages/home/page.tsx";
import LegalPage from "./pages/legal/page.tsx";
import BrowserPage from "./pages/browser/page.tsx";

export default function App() {
  useServiceWorker();
  return (
    <DefaultProviders>
      <BrowserRouter>
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route element={<AppLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/records" element={<RecordsPage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/legal/:type" element={<LegalPage />} />
            <Route path="/browser" element={<BrowserPage />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </DefaultProviders>
  );
}
