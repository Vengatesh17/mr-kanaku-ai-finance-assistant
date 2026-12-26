import { BrowserRouter } from 'react-router-dom';
import AppNavigator from './navigation/AppNavigator';
import { SecurityNotificationProvider } from './context/SecurityNotificationContext';
import { useAuth } from './hooks';

export default function App() {
  const { isAuthenticated, userEmail, login, logout } = useAuth();

  return (
    <BrowserRouter>
      <SecurityNotificationProvider isAuthenticated={isAuthenticated} userEmail={userEmail}>
        <AppNavigator
          isAuthenticated={isAuthenticated}
          onLogin={login}
          onLogout={logout}
        />
      </SecurityNotificationProvider>
    </BrowserRouter>
  );
}
