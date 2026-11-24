// Change-password flow — re-authenticates with the old password before updating it,
// since Supabase's client SDK has no direct "verify current password" call.
import { useState } from 'react'
import { supabase } from '../../model/db/supabaseClient'
import { RESET_PASSWORD_DEEP_LINK } from '../../constants/routes'
import { MIN_PASSWORD_LENGTH } from '../../model/user/passwordPolicy'
import { userRepository } from '../../model/db/repositoryFactory'

function friendlyError(message: string): string {
  if (message.includes('Invalid login credentials')) return 'Old password is incorrect.'
  if (message.includes('Password should be at least')) return 'New password must be at least 6 characters.'
  if (message.includes('rate limit') || message.includes('too many')) return 'Too many attempts. Wait a moment and try again.'
  return message
}

export function useChangePasswordViewModel() {
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const isFormValid =
    oldPassword.length > 0 &&
    newPassword.length > 0 &&
    newPassword === confirmPassword &&
    !loading

  async function submit(onSuccess: () => void) {
    setError(null)
    if (!oldPassword) { setError('Enter your current password.'); return }
    if (newPassword.length < MIN_PASSWORD_LENGTH) { setError('New password must be at least 6 characters.'); return }
    if (newPassword !== confirmPassword) { setError('New passwords do not match.'); return }

    setLoading(true)
    try {
      const currentUser = await userRepository.getCurrentUser()
      if (!currentUser) { setError('Not logged in.'); return }

      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: currentUser.email,
        password: oldPassword,
      })
      if (reauthError) { setError('Old password is incorrect.'); return }

      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
      if (updateError) { setError(friendlyError(updateError.message)); return }

      onSuccess()
    } finally {
      setLoading(false)
    }
  }

  // Escape hatch for a signed-in user who has forgotten their current password (which
  // `submit` requires): email them a reset link instead. The link opens the in-app reset
  // screen (app/reset-password.tsx, R19).
  async function forgotPassword() {
    setError(null)
    setInfo(null)
    setLoading(true)
    try {
      const currentUser = await userRepository.getCurrentUser()
      if (!currentUser) { setError('Not logged in.'); return }

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(currentUser.email, {
        redirectTo: RESET_PASSWORD_DEEP_LINK,
      })
      if (resetError) {
        setError(friendlyError(resetError.message))
      } else {
        setInfo(`We've emailed a password reset link to ${currentUser.email}. Check your inbox to set a new password.`)
      }
    } finally {
      setLoading(false)
    }
  }

  return {
    oldPassword, setOldPassword,
    newPassword, setNewPassword,
    confirmPassword, setConfirmPassword,
    isFormValid, loading, error, info,
    submit, forgotPassword,
  }
}
