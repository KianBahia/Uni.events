import { useLocalSearchParams } from 'expo-router';
import AddEditEventScreen from '../../../../../src/ui/screens/admin/AddEditEventScreen';

export default function EditEventRoute() {
  const { associationId, eventId } = useLocalSearchParams<{ associationId: string; eventId: string }>();
  return <AddEditEventScreen associationId={associationId} eventId={eventId} />;
}
