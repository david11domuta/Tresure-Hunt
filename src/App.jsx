import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { TeamProvider } from './team/TeamContext.jsx';
import TeamApp from './team/TeamApp.jsx';
import { Spinner } from './components/ui.jsx';

// The admin panel is only loaded by organizers.
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

export default function App() {
  return (
    <Routes>
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<Spinner label="Se încarcă..." />}>
            <AdminApp />
          </Suspense>
        }
      />
      <Route
        path="/*"
        element={
          <TeamProvider>
            <TeamApp />
          </TeamProvider>
        }
      />
    </Routes>
  );
}
