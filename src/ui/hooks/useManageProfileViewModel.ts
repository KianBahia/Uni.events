// Mirrors ManageProfileViewModel.kt
import { useCallback, useEffect, useState } from 'react';
import { userRepository } from '../../model/db/repositoryFactory';
import { User } from '../../model/user/User';

type State = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

export function useManageProfileViewModel() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [userSnapshot, setUserSnapshot] = useState<User | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [email, setEmail] = useState('');
  const [universityName, setUniversityName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    userRepository.getCurrentUser().then((user) => {
      if (user) {
        setUserSnapshot(user);
        setDisplayName(user.display_name);
        setPhotoUrl(user.photo_url ?? '');
        setEmail(user.email);
        setUniversityName(user.universities?.name ?? '');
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
        display_name: displayName.trim(),
        photo_url: photoUrl.trim() || null,
      };
      const result = await userRepository.updateUser(userSnapshot.id, updated);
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
    email,
    universityName,
    isFormValid,
    saving,
    submit,
  };
}
