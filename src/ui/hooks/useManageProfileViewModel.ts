// Mirrors ManageProfileViewModel.kt
import { useCallback, useEffect, useState } from 'react';
import { userRepositoryLocal } from '../../model/user/userRepositoryLocal';
import { User } from '../../model/user/User';

type State = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

export function useManageProfileViewModel() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [userSnapshot, setUserSnapshot] = useState<User | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    userRepositoryLocal.getCurrentUser().then((user) => {
      if (user) {
        setUserSnapshot(user);
        setDisplayName(user.name);
        setPhotoUrl(user.photoUrl ?? '');
        setState({ status: 'ready' });
      } else {
        setState({ status: 'error', message: 'Not logged in' });
      }
    });
  }, []);

  const isFormValid = displayName.trim().length > 0 && !saving;

  const submit = useCallback(
    async (onSuccess: () => void) => {
      if (!userSnapshot || !isFormValid) return;
      setSaving(true);
      const updated: User = {
        ...userSnapshot,
        name: displayName.trim(),
        photoUrl: photoUrl.trim() || null,
      };
      const result = await userRepositoryLocal.updateUser(userSnapshot.id, updated);
      setSaving(false);
      if (result.success) onSuccess();
      else setState({ status: 'error', message: 'Failed to update profile' });
    },
    [userSnapshot, displayName, photoUrl, isFormValid]
  );

  return {
    state,
    displayName,
    setDisplayName,
    photoUrl,
    setPhotoUrl,
    isFormValid,
    saving,
    submit,
  };
}
