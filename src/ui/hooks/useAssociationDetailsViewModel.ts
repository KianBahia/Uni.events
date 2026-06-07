// Mirrors AssociationDetailsViewModel.kt
import { useCallback, useEffect, useState } from 'react';
import { Association } from '../../model/association/Association';
import { Event } from '../../model/event/Event';
import { associationRepositoryLocal } from '../../model/association/associationRepositoryLocal';
import { userRepositoryLocal } from '../../model/user/userRepositoryLocal';
import { useUserStore } from '../../model/store/userStore';

type State =
  | { status: 'loading' }
  | { status: 'success'; association: Association; events: Event[] }
  | { status: 'error'; message: string };

export function useAssociationDetailsViewModel(associationId: string) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const { subscribedAssociationIds, subscribe, unsubscribe, enrolledEventIds } = useUserStore();
  const isSubscribed = subscribedAssociationIds.includes(associationId);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const [association, eventsResult] = await Promise.all([
        associationRepositoryLocal.getAssociation(associationId),
        associationRepositoryLocal.getEventsForAssociation(associationId),
      ]);
      if (!association) {
        setState({ status: 'error', message: 'Association not found' });
        return;
      }
      setState({
        status: 'success',
        association,
        events: eventsResult.success ? eventsResult.data : [],
      });
    } catch {
      setState({ status: 'error', message: 'Failed to load association' });
    }
  }, [associationId]);

  useEffect(() => { load(); }, [load]);

  const handleSubscribe = useCallback(async () => {
    subscribe(associationId); // optimistic
    const result = await userRepositoryLocal.subscribeToAssociation(associationId);
    if (!result.success) unsubscribe(associationId); // revert
  }, [associationId, subscribe, unsubscribe]);

  const handleUnsubscribe = useCallback(async () => {
    unsubscribe(associationId); // optimistic
    const result = await userRepositoryLocal.unsubscribeFromAssociation(associationId);
    if (!result.success) subscribe(associationId); // revert
  }, [associationId, subscribe, unsubscribe]);

  return { state, isSubscribed, enrolledEventIds, handleSubscribe, handleUnsubscribe };
}
