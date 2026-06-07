// Mirrors EventDetailsViewModel.kt
import { useCallback, useEffect, useState } from 'react';
import { Event } from '../../model/event/Event';
import { User } from '../../model/user/User';
import { eventRepositoryLocal } from '../../model/event/eventRepositoryLocal';
import { userRepositoryLocal } from '../../model/user/userRepositoryLocal';
import { useUserStore } from '../../model/store/userStore';

type State =
  | { status: 'loading' }
  | { status: 'success'; event: Event; attendees: User[]; currentUserName: string }
  | { status: 'error'; message: string };

export function useEventDetailsViewModel(eventId: string) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const { enrolledEventIds, enroll, unenroll } = useUserStore();
  const isEnrolled = enrolledEventIds.includes(eventId);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const [event, currentUser] = await Promise.all([
        eventRepositoryLocal.getEvent(eventId),
        userRepositoryLocal.getCurrentUser(),
      ]);
      if (!event) {
        setState({ status: 'error', message: 'Event not found' });
        return;
      }
      const attendees = await userRepositoryLocal.getUsersEnrolledInEvent(eventId);
      setState({
        status: 'success',
        event,
        attendees,
        currentUserName: currentUser?.name ?? 'Someone',
      });
    } catch {
      setState({ status: 'error', message: 'Failed to load event' });
    }
  }, [eventId]);

  useEffect(() => { load(); }, [load]);

  const handleEnroll = useCallback(async () => {
    const result = await userRepositoryLocal.subscribeToEvent(eventId);
    if (result.success) {
      enroll(eventId);
      load();
    }
  }, [eventId, enroll, load]);

  const handleUnenroll = useCallback(async () => {
    const result = await userRepositoryLocal.unsubscribeFromEvent(eventId);
    if (result.success) {
      unenroll(eventId);
      load();
    }
  }, [eventId, unenroll, load]);

  return { state, isEnrolled, handleEnroll, handleUnenroll };
}
