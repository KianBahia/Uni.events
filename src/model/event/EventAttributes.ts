// Mirrors EventAttributes.kt (EventCategory + EventsStatus enums)
export enum EventCategory {
  CULTURE = 'CULTURE',
  SPORTS = 'SPORTS',
  TECH = 'TECH',
  SOCIAL = 'SOCIAL',
  ACADEMIC = 'ACADEMIC',
  CAREER = 'CAREER',
  OTHER = 'OTHER',
}

export enum EventsStatus {
  Subscribed = 'Subscribed',
  All = 'All',
}

export function eventCategoryDisplayString(category: EventCategory): string {
  return category.charAt(0) + category.slice(1).toLowerCase();
}
