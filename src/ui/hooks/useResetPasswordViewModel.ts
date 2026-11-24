// R19 reset-password view model. RED-PHASE STUB: inert values only, so the R19 tests compile
// and fail on their assertions. The behaviour is implemented in the green phase.
// Spec: docs/testing/requirements.md (R19).

export type ResetLinkState = 'checking' | 'valid' | 'invalid'

export function useResetPasswordViewModel(_url: string | null) {
  return {
    linkState: 'checking' as ResetLinkState,
    newPassword: '',
    setNewPassword: (_value: string) => {},
    confirmPassword: '',
    setConfirmPassword: (_value: string) => {},
    error: null as string | null,
    loading: false,
    submit: async () => {},
  }
}
