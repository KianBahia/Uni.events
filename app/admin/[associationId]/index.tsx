import { useLocalSearchParams } from 'expo-router';
import AssociationAdminScreen from '../../../src/ui/screens/admin/AssociationAdminScreen';

export default function AssociationAdminRoute() {
  const { associationId, name } = useLocalSearchParams<{ associationId: string; name?: string }>();
  return <AssociationAdminScreen associationId={associationId} initialName={name} />;
}
