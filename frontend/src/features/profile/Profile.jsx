import { useQuery } from '../../api/useQuery.js';
import { dateLabel, initials } from '../../app/format.js';
import { Alert, QueryState } from '../../components/Feedback.jsx';
import { Card, DetailFields, PageHeader } from '../../components/UI.jsx';

export function Profile() {
  const query = useQuery('/auth/me');
  return <>
    <PageHeader title="Mi perfil" />
    <QueryState query={query}>{(profile) => <>
      {!profile.canAccessWorkshop && <Alert tone="info">Tu correo está verificado. Pedile al responsable del taller que habilite tu acceso.</Alert>}
      <Card title="Datos de la cuenta">
        <div className="profile-head"><span className="avatar avatar--large">{initials(profile.name)}</span><strong>{profile.name}</strong></div>
        <DetailFields fields={[
          ['Correo electrónico', profile.email],
          ['Verificación', profile.isVerified ? 'Correo verificado' : 'Pendiente'],
          ['Acceso al taller', profile.canAccessWorkshop ? 'Habilitado' : 'Pendiente de habilitación'],
          ['Fecha de registro', dateLabel(profile.createdAt)],
        ]} />
      </Card>
    </>}</QueryState>
  </>;
}
