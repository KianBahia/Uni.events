import { useState } from 'react'
import { supabase } from '../../model/db/supabaseClient'
import { RESET_PASSWORD_DEEP_LINK } from '../../constants/routes'
import { MIN_PASSWORD_LENGTH } from '../../model/user/passwordPolicy'
import { userRepository } from '../../model/db/repositoryFactory'

export type SignInMode = 'sign-in' | 'sign-up'

function friendlyError(message: string): string {
  if (message.includes('Invalid login credentials')) return 'Incorrect email or password.'
  if (message.includes('Email not confirmed')) return 'Check your inbox and confirm your email first, then sign in.'
  if (message.includes('User already registered')) return 'An account with this email already exists. Sign in instead.'
  if (message.includes('Password should be at least')) return 'Password must be at least 6 characters.'
  if (message.includes('Unable to validate') || message.includes('domain')) return 'This email domain is not supported. Use your university email.'
  if (message.includes('rate limit') || message.includes('too many')) return 'Too many attempts. Wait a moment and try again.'
  return message
}

export function useSignInViewModel() {
  const [mode, setMode] = useState<SignInMode>('sign-in')
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  function toggleMode() {
    setMode(m => (m === 'sign-in' ? 'sign-up' : 'sign-in'))
    setError(null)
    setInfo(null)
  }

  async function submit() {
    setError(null)
    setInfo(null)

    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail) { setError('Please enter your email.'); return }
    if (!password) { setError('Please enter your password.'); return }

    if (mode === 'sign-up') {
      if (!displayName.trim()) { setError('Please enter your name.'); return }
      if (password.length < MIN_PASSWORD_LENGTH) { setError('Password must be at least 6 characters.'); return }
      if (password !== confirmPassword) { setError('Passwords do not match.'); return }
    }

    setLoading(true)
    try {
      if (mode === 'sign-in') {
        const { error } = await supabase.auth.signInWithPassword({ email: trimmedEmail, password })
        if (error) {
          setError(friendlyError(error.message))
        } else {
          // Sign-in succeeded. getCurrentUser() creates the profile row on first login,
          // mapping the confirmed email's domain to a supported university. It returns
          // null when the domain isn't in the universities table — reject that account
          // with a clear message instead of stranding it in a session with no profile.
          const currentUser = await userRepository.getCurrentUser()
          if (!currentUser) {
            await supabase.auth.signOut()
            setError(
              'Your university is not yet supported. Contact hello@uni.events to get your university added.'
            )
          }
          // Otherwise _layout.tsx's auth listener redirects to /(tabs) automatically.
        }
      } else {
        const { error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: { data: { display_name: displayName.trim() } },
        })
        if (error) {
          setError(friendlyError(error.message))
        } else {
          setInfo('Account created! If email confirmation is enabled, check your inbox before signing in.')
          setMode('sign-in')
          setPassword('')
          setConfirmPassword('')
        }
      }
    } finally {
      setLoading(false)
    }
  }

  async function forgotPassword() {
    setError(null)
    setInfo(null)
    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail) { setError('Enter your email first, then tap Forgot Password.'); return }
    setLoading(true)
    const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
      redirectTo: RESET_PASSWORD_DEEP_LINK,
    })
    setLoading(false)
    if (error) setError(friendlyError(error.message))
    else setInfo('Password reset email sent. Check your inbox.')
  }

  return {
    mode, toggleMode,
    email, setEmail,
    displayName, setDisplayName,
    password, setPassword,
    confirmPassword, setConfirmPassword,
    loading, error, info,
    submit, forgotPassword,
  }
}
