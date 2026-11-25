/**
 * notify-new-event — Supabase Edge Function
 *
 * Triggered by a database webhook whenever a row is inserted into the `events`
 * table. Looks up all users subscribed to that association, fetches their push
 * tokens, and sends an Expo push notification to each device.
 *
 * WHO MAY CALL IT (finding 19)
 * ────────────────────────────
 * Only the database webhook. It sends the header `x-webhook-secret`, which must equal the
 * function secret NOTIFY_WEBHOOK_SECRET (compared in constant time). Any caller without it, or with
 * a wrong value, gets 401 before anything is read or sent; the public anon key or a user's JWT is
 * not enough. If NOTIFY_WEBHOOK_SECRET is not set, the function fails closed (500).
 * The Authorization header is not part of this check. An earlier version compared the bearer with
 * SUPABASE_SERVICE_ROLE_KEY, but in production the webhook's bearer is not that (now deprecated)
 * key, so the real webhook got 401. The check is done here, not left to the gateway's verify_jwt,
 * which accepts any valid JWT. SUPABASE_SERVICE_ROLE_KEY is still used for the database client.
 * The payload is not trusted: the event is re-read from the database by record.id, and only the
 * stored title and association_id are used. An unknown event id sends nothing (200).
 *
 * ERRORS (findings 20, 21)
 * ────────────────────────
 * Every query's error is checked and reported as a 500 naming the step, with nothing sent.
 * Expo accepts at most 100 messages per request, so messages go in chunks of 100. Each chunk's
 * HTTP status and body are checked; `sent` counts only accepted chunks, and a failed chunk is
 * reported with a 502 naming it. (Per-ticket errors such as DeviceNotRegistered are not handled:
 * docs/testing/requirements.md, O8.)
 *
 * HOW TO DEPLOY
 * ─────────────
 * 1. Install the Supabase CLI:  npm install -g supabase
 * 2. Login:                     supabase login
 * 3. Link your project:         supabase link --project-ref <YOUR_PROJECT_REF>
 * 4. Deploy this function:      supabase functions deploy notify-new-event
 *
 * HOW TO WIRE UP THE TRIGGER
 * ──────────────────────────
 * In the Supabase Dashboard → Database → Webhooks → Create a new webhook:
 *   • Name:     notify-new-event
 *   • Table:    events
 *   • Events:   INSERT
 *   • Type:     Supabase Edge Functions
 *   • Function: notify-new-event
 *   • Headers:  x-webhook-secret: <the value of NOTIFY_WEBHOOK_SECRET>
 *               (set NOTIFY_WEBHOOK_SECRET in Edge Functions > Secrets first)
 *
 * REQUIRED DATABASE TABLES (run these SQL migrations in the Supabase SQL editor)
 * ───────────────────────────────────────────────────────────────────────────────
 * See supabase/migrations/006_add_push_tokens.sql
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Overridable for local tests only (they point it at a capture server); unset or empty = Expo.
const EXPO_PUSH_URL = Deno.env.get('EXPO_PUSH_URL') || 'https://exp.host/--/api/v2/push/send'
const EXPO_CHUNK = 100 // Expo's documented maximum number of messages per request
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface WebhookPayload {
  type: string
  table: string
  record?: { id?: unknown; [key: string]: unknown }
}

interface ExpoPushMessage {
  to: string
  sound: string
  title: string
  body: string
  data: Record<string, unknown>
  channelId?: string
}

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** Compares two secrets in constant time (SHA-256 both, then compare every byte). */
async function sameSecret(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder()
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ])
  const x = new Uint8Array(ha)
  const y = new Uint8Array(hb)
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}

const failed = (step: string, error: { message?: string }) =>
  json({ error: `Failed reading ${step}: ${error.message ?? String(error)}` }, 500)

Deno.serve(async (req: Request) => {
  try {
    // 0. Only the database webhook may call this function: it sends x-webhook-secret, which must
    //    equal NOTIFY_WEBHOOK_SECRET. The Authorization header plays no part in this check.
    const webhookSecret = Deno.env.get('NOTIFY_WEBHOOK_SECRET')
    if (!webhookSecret) {
      return json({ error: 'Server missing NOTIFY_WEBHOOK_SECRET' }, 500)
    }
    const presented = req.headers.get('x-webhook-secret')
    if (!presented || !(await sameSecret(presented, webhookSecret))) {
      return json({ error: 'Unauthorized' }, 401)
    }

    // The database client still needs the service-role key.
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!serviceRoleKey) {
      return json({ error: 'Server missing SUPABASE_SERVICE_ROLE_KEY' }, 500)
    }

    const payload: WebhookPayload = JSON.parse(await req.text())
    if (payload.type !== 'INSERT' || payload.table !== 'events') {
      return new Response('Not an event insert', { status: 200 })
    }

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, serviceRoleKey)

    // 1. Re-read the event: never trust the payload's title or association_id.
    const recordId = payload.record?.id
    if (typeof recordId !== 'string' || !UUID.test(recordId)) {
      return new Response('Event not found', { status: 200 })
    }
    const { data: event, error: eventError } = await supabase
      .from('events')
      .select('id, title, association_id')
      .eq('id', recordId)
      .maybeSingle()
    if (eventError) return failed('event', eventError)
    if (!event) return new Response('Event not found', { status: 200 })

    const eventId: string = event.id
    const associationId: string = event.association_id
    const eventTitle: string = event.title
    console.log('notify-new-event: event', eventId, 'assoc', associationId)

    // 2. The association name
    const { data: association, error: associationError } = await supabase
      .from('associations')
      .select('name')
      .eq('id', associationId)
      .maybeSingle()
    if (associationError) return failed('club', associationError)
    const assocName = association?.name ?? 'A club'

    // 3. Users subscribed to this association
    const { data: subscriptions, error: subscriptionsError } = await supabase
      .from('user_association_subscriptions')
      .select('user_id')
      .eq('association_id', associationId)
    if (subscriptionsError) return failed('subscriptions', subscriptionsError)
    if (!subscriptions?.length) {
      return new Response('No subscribers', { status: 200 })
    }

    const userIds = subscriptions.map((s: { user_id: string }) => s.user_id)

    // 4. Their push tokens
    const { data: tokenRows, error: tokensError } = await supabase
      .from('push_tokens')
      .select('token, user_id')
      .in('user_id', userIds)
    if (tokensError) return failed('push tokens', tokensError)
    if (!tokenRows?.length) {
      return new Response('No push tokens', { status: 200 })
    }

    // 5. Only users who have new-event notifications enabled
    const { data: userPrefs, error: prefsError } = await supabase
      .from('users')
      .select('id, notif_new_events')
      .in('id', userIds)
      .eq('notif_new_events', true)
    if (prefsError) return failed('notification preferences', prefsError)

    const enabledUserIds = new Set((userPrefs ?? []).map((u: { id: string }) => u.id))
    const tokens = tokenRows
      .filter((r: { user_id: string; token: string }) => enabledUserIds.has(r.user_id))
      .map((r: { token: string }) => r.token)

    if (!tokens.length) {
      return new Response('All subscribers have notifications muted', { status: 200 })
    }

    // 6. Build the messages from the stored event
    const messages: ExpoPushMessage[] = tokens.map((token: string) => ({
      to: token,
      sound: 'default',
      title: `New ${assocName} event`,
      body: `"${eventTitle}" — would you like to enrol?`,
      data: { type: 'newEventsFromSubscriptions', eventId, associationId },
      channelId: 'uni-events-new-events',
    }))

    // 7. Send in chunks of at most 100; check every chunk; count only accepted ones.
    const chunks: ExpoPushMessage[][] = []
    for (let i = 0; i < messages.length; i += EXPO_CHUNK) chunks.push(messages.slice(i, i + EXPO_CHUNK))

    let sent = 0
    const failures: { chunk: number; reason: string }[] = []
    for (const [index, chunk] of chunks.entries()) {
      const label = `${index + 1}/${chunks.length}`
      try {
        const response = await fetch(EXPO_PUSH_URL, {
          method: 'POST',
          headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(chunk),
        })
        const text = await response.text()
        let result: { data?: unknown } | null = null
        try {
          result = JSON.parse(text)
        } catch {
          result = null
        }
        if (!response.ok) {
          failures.push({ chunk: index + 1, reason: `chunk ${label}: HTTP ${response.status} ${text.slice(0, 200)}` })
        } else if (!Array.isArray(result?.data) || result.data.length !== chunk.length) {
          failures.push({ chunk: index + 1, reason: `chunk ${label}: unexpected response ${text.slice(0, 200)}` })
        } else {
          sent += chunk.length
        }
      } catch (err) {
        failures.push({ chunk: index + 1, reason: `chunk ${label}: ${String(err)}` })
      }
    }

    if (failures.length) {
      console.error('notify-new-event: Expo push failed', JSON.stringify(failures))
      return json({
        error: `Expo push failed for ${failures.map((f) => f.reason).join('; ')}`,
        sent,
        failedChunks: failures.map((f) => f.chunk),
      }, 502)
    }

    return json({ sent }, 200)
  } catch (err) {
    console.error('notify-new-event error:', err)
    return new Response(String(err), { status: 500 })
  }
})
