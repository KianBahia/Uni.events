import { useLocalSearchParams } from 'expo-router';
import AddEditAssociationScreen from '../../../src/ui/screens/admin/AddEditAssociationScreen';

export default function EditAssociationRoute() {
  const { associationId } = useLocalSearchParams<{ associationId: string }>();
  // 'new' is a sentinel meaning create mode — no real association to load
  const id = associationId === 'new' ? null : associationId;
  return <AddEditAssociationScreen associationId={id} />;
}
