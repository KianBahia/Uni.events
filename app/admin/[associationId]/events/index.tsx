import { useLocalSearchParams } from 'expo-router';
import ManageEventsScreen from '../../../../src/ui/screens/admin/ManageEventsScreen';

export default function ManageEventsRoute() {
  const { associationId } = useLocalSearchParams<{ associationId: string }>();
  return <ManageEventsScreen associationId={associationId} />;
}
