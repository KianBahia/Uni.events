// R19 reset-password view model. Spec: docs/testing/requirements.md (R19).
// Input is the recovery deep link. Supabase's implicit flow puts the tokens in the URL fragment;
// the query string is accepted as a fallback (assumptions A1–A4).
import { useMemo, useState } from 'react'
import { useRouter } from 'expo-router'
import { supabase } from '../../model/db/supabaseClient'
import { MIN_PASSWORD_LENGTH } from '../../model/user/passwordPolicy'
import i18n from '../../i18n'

export type ResetLinkState = 'checking' | 'valid' | 'invalid'

export interface RecoveryTokens {
  access_token: string
  refresh_token: string
}

function parseParams(part: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const pair of part.split('&')) {
    if (!pair) continue
    const [rawKey, ...rest] = pair.split('=')
    const decode = (s: string) => decodeURIComponent(s.replace(/\+/g, ' '))
    out[decode(rawKey)] = decode(rest.join('='))
  }
  return out
}

/**
 * Extracts the recovery tokens from a Supabase password-reset deep link. Returns null for
 * anything that is not a usable recovery link: error redirects, other link types, missing
 * tokens, or PKCE `?code=` links (C1, A3, A4).
 */
export function parseRecoveryLink(url: string | null): RecoveryTokens | null {
  if (!url) return null
  const hashIndex = url.indexOf('#')
  const beforeHash = hashIndex >= 0 ? url.slice(0, hashIndex) : url
  const fragment = hashIndex >= 0 ? url.slice(hashIndex + 1) : ''
  const queryIndex = beforeHash.indexOf('?')
  const query = queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : ''

  const params = { ...parseParams(query), ...parseParams(fragment) }
  if (params.error || params.error_code) return null
  if (params.type !== 'recovery') return null
  if (!params.access_token || !params.refresh_token) return null
  return { access_token: params.access_token, refresh_token: params.refresh_token }
}

export function useResetPasswordViewModel(url: string | null) {
  const router = useRouter()
  const tokens = useMemo(() => parseRecoveryLink(url), [url])
  const linkState: ResetLinkState = tokens ? 'valid' : 'invalid'

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit() {
    if (!tokens) return
    setError(null)

    // C3: validation order is empty, then length, then match
    if (!newPassword || !confirmPassword) { setError(i18n.t('reset_password.errors.empty')); return }
    if (newPassword.length < MIN_PASSWORD_LENGTH) { setError(i18n.t('reset_password.errors.too_short')); return }
    if (newPassword !== confirmPassword) { setError(i18n.t('reset_password.errors.mismatch')); return }

    setLoading(true)
    try {
      // C4/C5: establish the recovery session from the link before updating
      let sessionOk = false
      try {
        const { error: sessionError } = await supabase.auth.setSession(tokens)
        sessionOk = !sessionError
      } catch {
        sessionOk = false
      }
      if (!sessionOk) { setError(i18n.t('reset_password.errors.session')); return }

      // C4/C6
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
      if (updateError) { setError(updateError.message); return }

      // C7
      router.replace('/(tabs)')
    } finally {
      setLoading(false)
    }
  }

  return {
    linkState,
    newPassword, setNewPassword,
    confirmPassword, setConfirmPassword,
    error, loading,
    submit,
  }
}
