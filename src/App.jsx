import { BrowserRouter } from 'react-router-dom';
import AppNavigator from './navigation/AppNavigator';
import { useAuth } from './hooks';

export default function App() {
  const { isAuthenticated, login, logout } = useAuth();

  return (
    <BrowserRouter>
      <AppNavigator
        isAuthenticated={isAuthenticated}
        onLogin={login}
        onLogout={logout}
      />
    </BrowserRouter>
  );
}
