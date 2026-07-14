// Drives the sign-in screen. Auth is Microsoft Entra ID OAuth only — Microsoft
// owns account creation, passwords, and resets, so there are no email/password,
// sign-up, or forgot-password paths here anymore.
import { useState } from 'react'
import i18n from 'i18next'
import { signInWithMicrosoft, signOut } from '../../model/authentication/auth'
import { userRepository } from '../../model/db/repositoryFactory'

export function useSignInViewModel() {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleMicrosoftSignIn() {
    setIsLoading(true)
    setError(null)

    const result = await signInWithMicrosoft()

    if (result.type === 'cancelled') {
      setIsLoading(false)
      return
    }
    if (result.type === 'failure') {
      setError(i18n.t('signin.error'))
      setIsLoading(false)
      return
    }

    // Signed in with Microsoft — now confirm the email domain maps to a supported
    // university. getCurrentUser() creates the profile row on first login and returns
    // null when the domain isn't in the universities table, which is our "unsupported"
    // signal. Reject that account instead of stranding it in a half-set-up state.
    const user = await userRepository.getCurrentUser()
    if (!user) {
      await signOut()
      setError(i18n.t('signin.university_not_supported'))
      setIsLoading(false)
      return
    }

    // Success: the auth-state listener in app/_layout.tsx redirects to the tabs.
    // Keep isLoading true so the button stays disabled through the navigation.
  }

  return { isLoading, error, handleMicrosoftSignIn }
}
