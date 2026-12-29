import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import logo from '../rsa-logo.jpg';

export default function Login() {
  const { login, logout } = useAuth();
  const navigate = useNavigate();
  const { t, language, setLanguage } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needCode, setNeedCode] = useState(false);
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
      const signedIn = await login(email, password, needCode ? code : '');
      if (signedIn.needCode) {
        setNeedCode(true);
        return;
      }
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
      setError(err.response?.data?.message || 'Could not reach the server. It may be waking up - try again in about 30 seconds.');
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
        <img className="login-logo" src={logo} alt="" />
        <h1>{t('login.title')}</h1>
        <p className="login-sub">{language === 'ta' ? 'உரிமையாளர் உள்நுழைவு' : 'Owner sign-in'}</p>
        {error && <div className="alert alert-error">{error}</div>}
        <label htmlFor="sa-email">{t('login.email')}</label>
        <input id="sa-email" type="email" autoComplete="username" value={email} readOnly={needCode} onChange={(e) => setEmail(e.target.value)} required />
        <label htmlFor="sa-password">{t('login.password')}</label>
        <input id="sa-password" type="password" autoComplete="current-password" value={password} readOnly={needCode} onChange={(e) => setPassword(e.target.value)} required />
        {needCode && (
          <>
            <label htmlFor="sa-code">{language === 'ta' ? 'மின்னஞ்சலில் வந்த 6 இலக்க குறியீடு' : '6-digit code from your email'}</label>
            <input
              id="sa-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              autoFocus
              required
            />
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setNeedCode(false);
                setCode('');
                setError('');
              }}
            >
              {language === 'ta' ? 'மீண்டும் தொடங்கு' : 'Start again'}
            </button>
          </>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? t('login.signingIn') : t('login.signIn')}
        </button>
      </form>
    </div>
  );
}
