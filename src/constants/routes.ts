// All route name constants — mirrors NavigationActions.kt's Screen sealed class.
// Never hardcode route strings in screen or navigation code; always reference these.
export const Routes = {
  // Auth
  SIGN_IN: '/sign-in',

  // Bottom tabs (Expo Router root segments)
  HOME: '/',
  ASSOCIATIONS: '/associations',
  CALENDAR: '/calendar',
  SETTINGS: '/settings',

  // Event stack
  EVENT_DETAILS: '/event-details/[id]',
  ATTENDEE_LIST: '/event-details/[id]/attendees',
  EVENT_MAP: '/event-details/[id]/map',

  // Association stack
  ASSOCIATION_DETAILS: '/association/[id]',

  // Calendar stack
  CALENDAR_GRID: '/calendar/grid',

  // Profile
  PUBLIC_PROFILE: '/profile/[userId]',

  // Settings stack
  MANAGE_PROFILE: '/settings/manage-profile',
  MANAGE_FRIENDS: '/settings/manage-friends',

  // Admin stack
  SELECT_ASSOCIATION: '/admin',
  ASSOCIATION_ADMIN: '/admin/[associationId]',
  ADD_EDIT_ASSOCIATION: '/admin/[associationId]/edit',
  MANAGE_EVENTS: '/admin/[associationId]/events',
  ADD_EDIT_EVENT: '/admin/[associationId]/events/add',
  EDIT_EVENT: '/admin/[associationId]/events/[eventId]/edit',
} as const;

export type RouteKey = keyof typeof Routes;

// Deep link the password-reset email sends the user back to (R19 C8). It must also be listed in
// Supabase Dashboard -> Authentication -> URL Configuration -> Redirect URLs (assumption A7).
export const RESET_PASSWORD_DEEP_LINK = 'uni-events://reset-password';
