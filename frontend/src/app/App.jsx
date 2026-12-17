import { Fragment } from 'react';
import { Link, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Login, Register, VerifyEmail } from '../features/auth/AuthPages.jsx';
import { CatalogDetail, CatalogForm, CatalogList } from '../features/catalog/CatalogPages.jsx';
import { catalogs } from '../features/catalog/catalog.js';
import { Dashboard } from '../features/dashboard/Dashboard.jsx';
import { PublicWorkshop } from '../features/dashboard/PublicWorkshop.jsx';
import { Profile } from '../features/profile/Profile.jsx';
import { RepairDetail, RepairForm, RepairList } from '../features/repairs/RepairPages.jsx';
import { StockDetail, StockForm, StockList } from '../features/stock/StockPages.jsx';
import { PageHeader } from '../components/UI.jsx';
import { useAuth } from './AuthProvider.jsx';
import { Layout } from './Layout.jsx';

function SignedIn() {
  const { user } = useAuth();
  return user ? <Layout /> : <Navigate to="/ingresar" replace />;
}

function Workshop() {
  const { user } = useAuth();
  return user.canAccessWorkshop ? <Outlet /> : <Navigate to="/perfil" replace />;
}

function Administrator() {
  const { user } = useAuth();
  return user.canManageWorkshop ? <Outlet /> : <Navigate to="/gestion" replace />;
}

function Guest({ children }) {
  const { user } = useAuth();
  return user ? <Navigate to={user.canAccessWorkshop ? '/gestion' : '/perfil'} replace /> : children;
}

function MissingPage() {
  return <PageHeader title="Página no encontrada" actions={<Link className="button button--primary" to="/">Volver al inicio</Link>} />;
}

export function App() {
  return <Routes>
    <Route path="/" element={<PublicWorkshop />} />
    <Route path="/demo" element={<Navigate to="/" replace />} />
    <Route path="/ingresar" element={<Guest><Login /></Guest>} />
    <Route path="/registro" element={<Guest><Register /></Guest>} />
    <Route path="/verificar-correo" element={<VerifyEmail />} />
    <Route element={<SignedIn />}>
      <Route path="/perfil" element={<Profile />} />
      <Route element={<Workshop />}>
        <Route path="/gestion" element={<Dashboard />} />
        {Object.entries(catalogs).map(([resource, { path }]) => <Fragment key={resource}>
          <Route path={path} element={<CatalogList key={resource} resource={resource} />} />
          <Route path={`${path}/:id`} element={<CatalogDetail key={resource} resource={resource} />} />
        </Fragment>)}
        <Route path="/ordenes" element={<RepairList />} />
        <Route path="/ordenes/:id" element={<RepairDetail />} />
        <Route path="/movimientos" element={<StockList />} />
        <Route path="/movimientos/:id" element={<StockDetail />} />
        <Route element={<Administrator />}>
          {Object.entries(catalogs).map(([resource, { path, newPath }]) => <Fragment key={resource}>
            <Route path={`${path}/${newPath}`} element={<CatalogForm resource={resource} />} />
            <Route path={`${path}/:id/editar`} element={<CatalogForm resource={resource} editing />} />
          </Fragment>)}
          <Route path="/ordenes/nueva" element={<RepairForm />} />
          <Route path="/ordenes/:id/editar" element={<RepairForm editing />} />
          <Route path="/movimientos/nuevo" element={<StockForm />} />
        </Route>
        <Route path="*" element={<MissingPage />} />
      </Route>
    </Route>
  </Routes>;
}
