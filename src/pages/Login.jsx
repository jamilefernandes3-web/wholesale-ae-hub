import { useState } from 'react';
import { api } from '../data/api.js';

export default function Login() {
  const [mode, setMode] = useState('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      if (mode === 'in') await api.auth.signIn(email, password);
      else if (mode === 'up') {
        const r = await api.auth.signUp(email, password);
        if (r.exists) { setMode('in'); setPassword(''); setMsg({ ok: true, text: 'You already have an account. Sign in with your password below.' }); }
        else if (r.needsConfirm) { setMode('in'); setPassword(''); setMsg({ ok: true, text: 'Account created. Click the link in the confirmation email (if it opens a blank or error page, that is fine), then come back here and sign in.' }); }
      } else {
        await api.auth.resetPassword(email);
        setMsg({ ok: true, text: 'If that email has an account, a reset link is on its way.' });
      }
    } catch (err) {
      const m = err.message || '';
      setMsg({ ok: false, text: /restricted|saving new user/i.test(m) ? 'This CRM is private. That email is not allowed to create an account.'
        : /not confirmed/i.test(m) ? 'Please confirm your email first using the link we sent, then sign in.'
        : /invalid login/i.test(m) ? 'Email or password is incorrect. Use "Forgot password" if you need a new one.' : m });
    } finally { setBusy(false); }
  }

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit}>
        <div className="brand big"><span className="logo" />Wholesale AE Hub</div>
        <p className="muted">Your private territory and account workspace.</p>
        <label>Email<input id="login-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        {mode !== 'reset' && (
          <label>Password<input id="login-password" type="password" required minLength={8} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        )}
        {msg && <div className={msg.ok ? 'note ok' : 'note err'}>{msg.text}</div>}
        <button className="btn primary wide" disabled={busy} id="login-submit">
          {mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create my account' : 'Send reset link'}
        </button>
        <div className="login-links">
          {mode !== 'in' && <button type="button" className="link" onClick={() => setMode('in')}>Sign in</button>}
          {mode !== 'up' && <button type="button" className="link" onClick={() => setMode('up')}>First time? Create account</button>}
          {mode !== 'reset' && <button type="button" className="link" onClick={() => setMode('reset')}>Forgot password</button>}
        </div>
      </form>
    </div>
  );
}
