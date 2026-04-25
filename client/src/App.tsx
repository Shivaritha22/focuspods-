import { Navigate, Route, Routes } from "react-router-dom";
import { Login } from "./pages/Login";
import { MapHome } from "./pages/MapHome";
import { Grove } from "./pages/Grove";
import { Focus } from "./pages/Focus";
import { Tools } from "./pages/Tools";
import { useAuth } from "./hooks/useAuth";

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-8 text-bark/55">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <Protected>
            <MapHome />
          </Protected>
        }
      />
      <Route
        path="/grove/:groveId"
        element={
          <Protected>
            <Grove />
          </Protected>
        }
      />
      <Route
        path="/focus/:seedId"
        element={
          <Protected>
            <Focus />
          </Protected>
        }
      />
      <Route
        path="/tools"
        element={
          <Protected>
            <Tools />
          </Protected>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
