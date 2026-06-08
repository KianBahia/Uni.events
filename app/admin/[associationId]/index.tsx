import { useLocalSearchParams } from 'expo-router';
import AssociationAdminScreen from '../../../src/ui/screens/admin/AssociationAdminScreen';

export default function AssociationAdminRoute() {
  const { associationId } = useLocalSearchParams<{ associationId: string }>();
  return <AssociationAdminScreen associationId={associationId} />;
}
