// Mirrors associations table schema. All social links are individual nullable columns
// so they can be queried independently and rendered conditionally.
export interface Association {
  id: string
  university_id: string
  name: string
  description: string
  about: string
  category: string
  logo_url: string | null
  banner_url: string | null
  // Social links — render only non-null ones
  instagram_url: string | null
  facebook_url: string | null
  whatsapp_url: string | null
  telegram_url: string | null
  linkedin_url: string | null
  discord_url: string | null
  tiktok_url: string | null
  youtube_url: string | null
  website_url: string | null
  email_contact: string | null
  created_at: string
}
