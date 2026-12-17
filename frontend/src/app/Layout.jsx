import { Boxes, ClipboardList, Folder, LayoutDashboard, LogOut, Menu, MonitorSmartphone, Package, Settings, Users, Wrench, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Alert } from '../components/Feedback.jsx';
import { initials } from './format.js';
import { useAuth } from './AuthProvider.jsx';

const navigation = [
  { label: 'General', items: [{ path: '/gestion', label: 'Inicio', Icon: LayoutDashboard }] },
  { label: 'Taller', items: [
    { path: '/ordenes', label: 'Órdenes de reparación', Icon: ClipboardList },
    { path: '/clientes', label: 'Clientes', Icon: Users },
    { path: '/dispositivos', label: 'Dispositivos', Icon: MonitorSmartphone },
  ] },
  { label: 'Inventario', items: [
    { path: '/inventario', label: 'Productos', Icon: Package },
    { path: '/movimientos', label: 'Movimientos de stock', Icon: Boxes },
    { path: '/categorias', label: 'Categorías', Icon: Folder },
  ] },
];

export function Wordmark() {
  return <span className="wordmark">
    <span className="brand-mark"><Wrench size={20} strokeWidth={2.35} aria-hidden="true" /></span>
    <span>TALLER <strong>PRO</strong></span>
  </span>;
}

function Navigation({ canAccess, onNavigate }) {
  return <nav className="navigation" aria-label="Navegación principal">
    {canAccess && navigation.map(({ label, items }) => <div key={label} className="nav-group">
      <span className="nav-label">{label}</span>
      {items.map(({ path, label: title, Icon }) => <NavLink key={path} to={path} end={path === '/gestion'} onClick={onNavigate}>
        <Icon size={19} aria-hidden="true" /> <span>{title}</span>
      </NavLink>)}
    </div>)}
    <div className="nav-group nav-group--profile">
      <NavLink to="/perfil" onClick={onNavigate}><Settings size={19} aria-hidden="true" /> <span>Mi perfil</span></NavLink>
    </div>
  </nav>;
}

export function Layout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const drawer = useRef(null);
  const mobileMenu = useRef(null);
  const area = navigation.flatMap(({ items }) => items).find(({ path }) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`),
  )?.label ?? 'Mi perfil';

  useEffect(() => {
    const dialog = drawer.current;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  function closeMenu() {
    setOpen(false);
    mobileMenu.current?.focus();
  }

  return <div className="layout">
    <a className="skip-link" href="#contenido">Ir al contenido</a>
    <aside className="sidebar">
      <Link to={user.canAccessWorkshop ? '/gestion' : '/perfil'} className="logo-link"><Wordmark /></Link>
      <Navigation canAccess={user.canAccessWorkshop} />
    </aside>
    <dialog ref={drawer} className="nav-drawer" aria-label="Menú principal" onCancel={(event) => {
      event.preventDefault();
      closeMenu();
    }}>
      <div className="drawer-header"><Wordmark />
        <button type="button" className="button button--icon" onClick={closeMenu} aria-label="Cerrar menú"><X size={20} /></button>
      </div>
      <Navigation canAccess={user.canAccessWorkshop} onNavigate={closeMenu} />
    </dialog>
    <div className="layout-main">
      <header className="topbar">
        <div className="topbar-start">
          <button ref={mobileMenu} type="button" className="button button--icon menu-toggle" aria-label="Abrir menú"
            aria-expanded={open} onClick={() => setOpen(true)}><Menu size={22} /></button>
          <span className="topbar-title">{area}</span>
        </div>
        <div className="topbar-user">
          <Link className="account" to="/perfil" aria-label={`Mi perfil de ${user.name}`}>
            <span className="avatar" aria-hidden="true">{initials(user.name)}</span>
            <span className="account-name">{user.name}</span>
          </Link>
          <button type="button" className="button button--icon logout" aria-label="Cerrar sesión" title="Cerrar sesión"
            onClick={() => { signOut(); navigate('/ingresar', { replace: true }); }}><LogOut size={19} /></button>
        </div>
      </header>
      <main id="contenido" className="workspace" tabIndex={-1}>
        {location.state?.notice && <Alert tone="success">{location.state.notice}</Alert>}
        <Outlet />
      </main>
    </div>
  </div>;
}
