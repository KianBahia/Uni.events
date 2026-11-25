// Edge Function: delete-account
// Lets a signed-in user permanently delete their own account. Identifies the
// caller from their own JWT (never trusts a client-supplied user id), then uses
// the service-role client to remove all of their data and their auth account.
//
// We delete the public rows explicitly (child/junction tables first, then the
// users row) rather than relying on ON DELETE CASCADE from auth.users, so this
// works regardless of how the foreign keys are configured. Only then do we delete
// the auth user — by which point nothing references it.
//
// Deploy:  npx supabase functions deploy delete-account
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const PHOTO_BUCKET = 'association-images'
const PAGE = 100 // storage list() returns at most this many entries per call

type AdminClient = ReturnType<typeof createClient>

/**
 * Deletes every object under `prefix` in `bucket`, page by page, including nested folders.
 * Returns an error message, or null on success. Stops if a pass makes no progress, so a remove that
 * silently deletes nothing can't loop forever.
 */
async function removeFolder(client: AdminClient, bucket: string, prefix: string): Promise<string | null> {
  let previousPass = ''
  for (;;) {
    const { data, error } = await client.storage.from(bucket).list(prefix, { limit: PAGE })
    if (error) return `list ${prefix}: ${error.message}`
    if (!data || data.length === 0) return null

    // Folder entries have no id: empty them recursively.
    for (const folder of data.filter((o) => o.id === null)) {
      const nested = await removeFolder(client, bucket, `${prefix}/${folder.name}`)
      if (nested) return nested
    }
    const files = data.filter((o) => o.id !== null).map((o) => `${prefix}/${o.name}`)
    if (files.length === 0) return null

    // Same page as last time: the previous remove deleted nothing, so stop with an error.
    const thisPass = files.join('\n')
    if (thisPass === previousPass) return `remove ${prefix}: no progress (objects still present)`
    previousPass = thisPass

    const { error: removeError } = await client.storage.from(bucket).remove(files)
    if (removeError) return `remove ${prefix}: ${removeError.message}`
  }
}

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return json({ error: 'Missing Authorization header' }, 401)
  }

  // Scoped to the caller's own session — used only to find out who is calling.
  const callerClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } }
  )

  const { data: { user }, error: userError } = await callerClient.auth.getUser()
  if (userError || !user) {
    return json({ error: 'Not authenticated' }, 401)
  }

  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!serviceRoleKey) {
    // Misconfiguration guard — surfaces a clear reason instead of a vague failure.
    return json({ error: 'Server missing SUPABASE_SERVICE_ROLE_KEY' }, 500)
  }

  const adminClient = createClient(Deno.env.get('SUPABASE_URL')!, serviceRoleKey)
  const userId = user.id

  // 0. Remove the user's profile photos from Storage FIRST (finding 16). They live in the public
  //    association-images bucket under users/<userId>/ (userRepositorySupabase.uploadUserImage), so
  //    they would otherwise stay reachable by URL after the account is gone.
  //    Storage goes first so that a storage failure leaves the account fully intact and a retry can
  //    complete it. Trade-off: if a LATER row delete fails, the photos are already gone while the
  //    account still exists. That's acceptable: the user asked for deletion, and a retry finishes it
  //    (see O7 in docs/testing/requirements.md).
  const photoError = await removeFolder(adminClient, PHOTO_BUCKET, `users/${userId}`)
  if (photoError) {
    return json({ error: `Failed deleting profile photos: ${photoError}` }, 500)
  }

  // 1. Remove all rows that reference this user, children first. Each delete is a
  //    no-op if there are no matching rows, so this is safe to run unconditionally.
  const steps: { table: string; run: () => Promise<{ error: unknown }> }[] = [
    { table: 'event_attendees', run: () => adminClient.from('event_attendees').delete().eq('user_id', userId) },
    { table: 'user_association_subscriptions', run: () => adminClient.from('user_association_subscriptions').delete().eq('user_id', userId) },
    { table: 'association_admins', run: () => adminClient.from('association_admins').delete().eq('user_id', userId) },
    { table: 'friend_requests', run: () => adminClient.from('friend_requests').delete().or(`requester_id.eq.${userId},addressee_id.eq.${userId}`) },
    { table: 'users', run: () => adminClient.from('users').delete().eq('id', userId) },
  ]

  for (const step of steps) {
    const { error } = await step.run()
    if (error) {
      const message = (error as { message?: string }).message ?? String(error)
      return json({ error: `Failed deleting from ${step.table}: ${message}` }, 500)
    }
  }

  // 2. Delete the auth account itself (requires the service-role key).
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId)
  if (deleteError) {
    return json({ error: `Failed deleting auth user: ${deleteError.message}` }, 500)
  }

  return json({ success: true }, 200)
})
