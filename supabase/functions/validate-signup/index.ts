// Edge Function: validate-signup
// Runs after every new signup. Checks the email domain against the universities
// table. Creates the user profile if valid; deletes the auth account if not.
//
// Deploy:  npx supabase functions deploy validate-signup
// Register: Authentication → Hooks → After signup → set URL to the function URL
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (req) => {
  const { email, user_id } = await req.json()

  if (!email || !user_id) {
    return new Response(JSON.stringify({ error: 'Missing email or user_id' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const domain = email.split('@')[1]?.toLowerCase()
  if (!domain) {
    return new Response(JSON.stringify({ error: 'Invalid email format' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  const { data: university, error } = await supabase
    .from('universities')
    .select('id, name')
    .eq('email_domain', domain)
    .single()

  if (error || !university) {
    await supabase.auth.admin.deleteUser(user_id)
    return new Response(
      JSON.stringify({
        error: `Your university is not supported yet. Contact us to get ${domain} added.`,
      }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    )
  }

  const { error: insertError } = await supabase.from('users').insert({
    id: user_id,
    email: email,
    university_id: university.id,
    role: 'student',
  })

  if (insertError) {
    return new Response(JSON.stringify({ error: insertError.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  return new Response(
    JSON.stringify({ success: true, university: university.name }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  )
})
