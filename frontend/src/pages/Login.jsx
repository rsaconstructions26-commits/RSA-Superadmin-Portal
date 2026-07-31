import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { IconBrandMark } from '../components/common/icons.jsx';

export default function Login() {
  const { login, logout } = useAuth();
  const navigate = useNavigate();
  const { t, language, setLanguage } = useLanguage();
  const [email, setEmail] = useState('admin@rsaconstruction.com');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      // Changed from the source project's navigate('/dashboard'): there is no
      // dashboard in this app. The credentials are checked by the backend as
      // before; the superadmin flag decides whether there is anywhere to go.
      const signedIn = await login(email, password);
      if (!signedIn?.isSuperAdmin) {
        // Deliberately generic - it says the account can't be used here, and
        // nothing about what this portal contains. Dropping the session keeps
        // the user on a login form that still works, instead of leaving them
        // authenticated on a screen that silently redirects back to itself.
        logout();
        setError('This portal is restricted to superadmin accounts.');
        return;
      }
      navigate('/superadmin');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-screen">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="toggle-row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
          <select className="lang-select" value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="en">English</option>
            <option value="ta">தமிழ்</option>
          </select>
        </div>
        <IconBrandMark className="login-brand-mark" />
        <h1>{t('login.title')}</h1>
        <p className="login-sub">{t('login.subtitle')}</p>
        {error && <div className="alert alert-error">{error}</div>}
        <label>{t('login.email')}</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <label>{t('login.password')}</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? t('login.signingIn') : t('login.signIn')}
        </button>
      </form>
    </div>
  );
}
