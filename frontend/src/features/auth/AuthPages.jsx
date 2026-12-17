import { ArrowLeft, CircleCheck, Eye, EyeOff, Mail, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiError } from '../../api/client.js';
import { useMutation } from '../../api/useMutation.js';
import { useAuth } from '../../app/AuthProvider.jsx';
import { Wordmark } from '../../app/Layout.jsx';
import { Alert } from '../../components/Feedback.jsx';
import { Field, onField } from '../../components/Forms.jsx';

const mailField = { type: 'email', autoComplete: 'email', required: true, maxLength: 254 };

function AuthShell({ title, description, children }) {
  return <main className="auth-layout">
    <div className="auth-side">
      <Link to="/ingresar" className="logo-link"><Wordmark /></Link>
      <section className="auth-content">
        <header><h1>{title}</h1><p>{description}</p></header>
        {children}
      </section>
    </div>
    <div className="auth-art" aria-hidden="true">
      <div className="auth-grid"></div>
      <div className="auth-emblem"><Wrench size={115} strokeWidth={1.25} /></div>
    </div>
  </main>;
}

function PasswordField({ label = 'Contraseña', ...props }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return <div className="password-field">
    <Field label={label} type={visible ? 'text' : 'password'} required maxLength={72} {...props} />
    <button type="button" className="password-toggle" aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
      aria-pressed={visible} onClick={() => setVisible(!visible)}><Icon size={19} /></button>
  </div>;
}

export function Login() {
  const [search] = useSearchParams();
  const auth = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (search.get('reenviar') === '1') return <ResendVerification initialEmail={values.email} />;

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user = await auth.signIn(values);
      navigate(user.canAccessWorkshop ? '/' : '/perfil', { replace: true });
    } catch (cause) {
      setError(apiError(cause));
    } finally {
      setBusy(false);
    }
  }

  return <AuthShell title="Iniciar sesión" description="Ingresá a tu cuenta del taller.">
    <form className="auth-form" onSubmit={handleSubmit}>
      <Alert error={error} />
      <Field label="Correo electrónico" value={values.email} onChange={onField(setValues, 'email')} {...mailField} />
      <PasswordField autoComplete="current-password" value={values.password} onChange={onField(setValues, 'password')} />
      <button type="submit" className="button button--primary auth-submit" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'}</button>
    </form>
    <div className="auth-links">
      <p>¿Todavía no tenés cuenta? <Link to="/registro">Registrate</Link></p>
      <Link to="/demo">Ver demostración</Link>
      <Link to="/ingresar?reenviar=1">Reenviar correo de verificación</Link>
    </div>
  </AuthShell>;
}

export function Register() {
  const [values, setValues] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [includeExampleData, setIncludeExampleData] = useState(true);
  const [confirmed, setConfirmed] = useState(false);
  const [validation, setValidation] = useState(null);
  const mutation = useMutation();

  async function handleSubmit(event) {
    event.preventDefault();
    setValidation(null);
    if (values.password !== values.confirmPassword) {
      setValidation({ message: 'Las contraseñas deben coincidir.' });
      return;
    }
    if (new TextEncoder().encode(values.password).length > 72) {
      setValidation({ message: 'La contraseña supera el límite de 72 bytes.' });
      return;
    }
    const result = await mutation.submit('/auth/register', { ...values, includeExampleData });
    if (result.ok) setConfirmed(true);
  }

  return <AuthShell title={confirmed ? 'Revisá tu correo' : 'Crear una cuenta'}
    description={confirmed ? 'Si corresponde, recibirás un enlace para verificar tu cuenta.' : 'Completá tus datos y verificá tu correo electrónico.'}>
    {confirmed ? <div className="auth-links">
      <Link className="button button--primary auth-submit" to="/ingresar">Ir al inicio de sesión</Link>
      <Link to="/ingresar?reenviar=1">Reenviar correo</Link>
    </div> : <>
      <form className="auth-form" onSubmit={handleSubmit}>
        <Alert error={validation || mutation.error} />
        <Field label="Nombre completo" autoComplete="name" required maxLength={200} value={values.name} onChange={onField(setValues, 'name')} />
        <Field label="Correo electrónico" value={values.email} onChange={onField(setValues, 'email')} {...mailField} />
        <PasswordField autoComplete="new-password" minLength={10} hint="Usá al menos 10 caracteres." value={values.password} onChange={onField(setValues, 'password')} />
        <PasswordField label="Confirmar contraseña" autoComplete="new-password" minLength={10} value={values.confirmPassword} onChange={onField(setValues, 'confirmPassword')} />
        <label className="auth-example-option">
          <input type="checkbox" checked={includeExampleData} onChange={(event) => setIncludeExampleData(event.target.checked)} />
          <span>Empezar con datos de ejemplo</span>
        </label>
        <button className="button button--primary auth-submit" type="submit" disabled={mutation.busy}>
          {mutation.busy ? 'Registrando…' : 'Registrarme'}
        </button>
      </form>
      <div className="auth-links">
        <p>¿Ya tenés cuenta? <Link to="/ingresar">Ingresá</Link></p>
        <Link to="/demo">Ver demostración</Link>
      </div>
    </>}
  </AuthShell>;
}

function ResendVerification({ initialEmail }) {
  const [email, setEmail] = useState(initialEmail);
  const [notice, setNotice] = useState('');
  const mutation = useMutation();

  async function handleSubmit(event) {
    event.preventDefault();
    setNotice('');
    const result = await mutation.submit('/auth/resend-verification', { email });
    if (result.ok) setNotice(result.data.message);
  }

  return <AuthShell title="Reenviar verificación" description="Ingresá el correo con el que creaste tu cuenta.">
    <form className="auth-form" onSubmit={handleSubmit}>
      <Alert error={mutation.error} />
      <Alert tone="success">{notice}</Alert>
      <Field label="Correo electrónico" value={email} onChange={(event) => setEmail(event.target.value)} {...mailField} />
      <button type="submit" className="button button--primary auth-submit" disabled={mutation.busy}>
        <Mail size={18} aria-hidden="true" /> {mutation.busy ? 'Enviando…' : 'Reenviar correo'}
      </button>
    </form>
    <div className="auth-links"><Link to="/ingresar" className="back-link"><ArrowLeft size={16} /> Volver a ingresar</Link></div>
  </AuthShell>;
}

export function VerifyEmail() {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token'));
  const [verified, setVerified] = useState(false);
  const mutation = useMutation();

  useEffect(() => {
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname);
  }, []);

  async function verify() {
    const result = await mutation.submit('/auth/verify-email', { token });
    if (result.ok) setVerified(true);
  }

  return <AuthShell title={verified ? 'Correo verificado' : 'Verificar correo'}
    description={verified ? 'Ya podés iniciar sesión con tu cuenta.' : 'Confirmá tu dirección de correo para activar tu cuenta.'}>
    <Alert error={mutation.error} />
    {!token && <Alert>El enlace está incompleto. Podés pedir uno nuevo.</Alert>}
    <div className="auth-links">
      {verified ? <Link className="button button--primary auth-submit" to="/ingresar"><CircleCheck size={19} /> Iniciar sesión</Link>
        : token && <button type="button" className="button button--primary auth-submit" disabled={mutation.busy} onClick={verify}>
          {mutation.busy ? 'Verificando…' : 'Verificar mi correo'}
        </button>}
      {!verified && <Link to="/ingresar?reenviar=1">Solicitar un nuevo enlace</Link>}
    </div>
  </AuthShell>;
}
