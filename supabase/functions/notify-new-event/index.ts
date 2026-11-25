/**
 * notify-new-event — Supabase Edge Function
 *
 * Triggered by a database webhook whenever a row is inserted into the `events`
 * table. Looks up all users subscribed to that association, fetches their push
 * tokens, and sends an Expo push notification to each device.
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
 *
 * REQUIRED DATABASE TABLES (run these SQL migrations in the Supabase SQL editor)
 * ───────────────────────────────────────────────────────────────────────────────
 * See supabase/migrations/add_push_tokens.sql
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Overridable for local tests only (they point it at a capture server); unset or empty = Expo.
const EXPO_PUSH_URL = Deno.env.get('EXPO_PUSH_URL') || 'https://exp.host/--/api/v2/push/send'

interface WebhookPayload {
  type: 'INSERT'
  table: string
  record: {
    id: string
    association_id: string
    title: string
    [key: string]: unknown
  }
}

interface ExpoPushMessage {
  to: string
  sound: string
  title: string
  body: string
  data: Record<string, unknown>
  channelId?: string
}

Deno.serve(async (req: Request) => {
  console.log('notify-new-event: request received', req.method)
  try {
    const body = await req.text()
    console.log('notify-new-event: raw body', body.slice(0, 200))

    const payload: WebhookPayload = JSON.parse(body)
    console.log('notify-new-event: payload type', payload.type, 'table', payload.table)

    if (payload.type !== 'INSERT' || payload.table !== 'events') {
      return new Response('Not an event insert', { status: 200 })
    }

    const { id: eventId, association_id: associationId, title: eventTitle } = payload.record
    console.log('notify-new-event: event', eventId, 'assoc', associationId)

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )
    console.log('notify-new-event: supabase client created')

    // 1. Find the association name
    const { data: association } = await supabase
      .from('associations')
      .select('name')
      .eq('id', associationId)
      .single()

    const assocName = association?.name ?? 'A club'

    // 2. Find all users subscribed to this association
    const { data: subscriptions } = await supabase
      .from('user_association_subscriptions')
      .select('user_id')
      .eq('association_id', associationId)

    if (!subscriptions?.length) {
      return new Response('No subscribers', { status: 200 })
    }

    const userIds = subscriptions.map((s: { user_id: string }) => s.user_id)

    // 3. Fetch their push tokens and check notification preferences
    const { data: tokenRows } = await supabase
      .from('push_tokens')
      .select('token, user_id')
      .in('user_id', userIds)

    if (!tokenRows?.length) {
      return new Response('No push tokens', { status: 200 })
    }

    // 4. Filter to users who have new-event notifications enabled
    //    (preference stored as a column on the users table — add it via migration)
    const { data: userPrefs } = await supabase
      .from('users')
      .select('id, notif_new_events')
      .in('id', userIds)
      .eq('notif_new_events', true)

    const enabledUserIds = new Set((userPrefs ?? []).map((u: { id: string }) => u.id))

    const tokens = tokenRows
      .filter((r: { user_id: string; token: string }) => enabledUserIds.has(r.user_id))
      .map((r: { token: string }) => r.token)

    if (!tokens.length) {
      return new Response('All subscribers have notifications muted', { status: 200 })
    }

    // 5. Build notification messages (Expo chunks them automatically up to 100)
    const messages: ExpoPushMessage[] = tokens.map((token: string) => ({
      to: token,
      sound: 'default',
      title: `New ${assocName} event`,
      body: `"${eventTitle}" — would you like to enrol?`,
      data: { type: 'newEventsFromSubscriptions', eventId, associationId },
      channelId: 'uni-events-new-events',
    }))

    // 6. Send to Expo push service
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    })

    const result = await response.json()
    console.log('Expo push result:', JSON.stringify(result))

    return new Response(JSON.stringify({ sent: tokens.length }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    console.error('notify-new-event error:', err)
    return new Response(String(err), { status: 500 })
  }
})
