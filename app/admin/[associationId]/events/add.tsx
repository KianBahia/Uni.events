import { useLocalSearchParams } from 'expo-router';
import AddEditEventScreen from '../../../../src/ui/screens/admin/AddEditEventScreen';

export default function AddEventRoute() {
  const { associationId } = useLocalSearchParams<{ associationId: string }>();
  return <AddEditEventScreen associationId={associationId} eventId={null} />;
}
