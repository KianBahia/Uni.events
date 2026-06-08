// Mirrors AssociationRepositoryLocal.kt — in-memory mock for dev/testing.
// Updated to use flat Association shape matching the associations table schema.
import { AssociationRepository } from './associationRepository'
import { Association } from './Association'
import { AssociationImageType } from './AssociationImageType'
import { eventRepositoryLocal } from '../event/eventRepositoryLocal'

let counter = 0
const listeners: Array<(associations: Association[]) => void> = []

const MOCK_UNIVERSITY_ID = 'uni-epfl'

const initialAssociations: Association[] = [
  {
    id: 'asso-sat',
    university_id: MOCK_UNIVERSITY_ID,
    name: 'Satellite',
    description: 'A student association focused on space and satellite technology at EPFL.',
    about: 'Satellite is a student association dedicated to space exploration and satellite technology. We organize workshops, conferences, and hands-on projects to inspire students.',
    category: 'ACADEMIC',
    logo_url: 'https://pbs.twimg.com/profile_images/966365519770275840/MbRv228G_400x400.jpg',
    banner_url: 'https://www.example.com/images/satellite.jpg',
    instagram_url: 'https://www.instagram.com/satellite',
    telegram_url: 'https://t.me/satellite',
    website_url: 'https://satellite.epfl.ch',
    facebook_url: null,
    whatsapp_url: null,
    linkedin_url: null,
    discord_url: null,
    tiktok_url: null,
    youtube_url: null,
    email_contact: null,
    created_at: '2024-01-01T00:00:00Z',
  },
  {
    id: 'asso-belec',
    university_id: MOCK_UNIVERSITY_ID,
    name: 'Balélec',
    description: 'The organizing committee for the largest student-run music festival in Europe.',
    about: 'Balélec is the largest student-run music festival in Europe, held annually at EPFL. We bring world-class artists and create unforgettable experiences for thousands of festival-goers.',
    category: 'SOCIAL',
    logo_url: 'https://www.balelec.ch/uploads/CROCHE_6280b58b96.png',
    banner_url: 'https://www.example.com/images/balelec_logo.png',
    instagram_url: 'https://www.instagram.com/balelec',
    facebook_url: 'https://www.facebook.com/balelec',
    website_url: 'https://balelec.ch',
    telegram_url: 'https://t.me/balelec',
    whatsapp_url: null,
    linkedin_url: null,
    discord_url: null,
    tiktok_url: null,
    youtube_url: null,
    email_contact: null,
    created_at: '2024-01-01T00:00:00Z',
  },
  {
    id: 'asso-cs',
    university_id: MOCK_UNIVERSITY_ID,
    name: 'AGEPoly',
    description: "The General Students' Association of EPFL, representing all students.",
    about: '',
    category: 'TECH',
    logo_url: 'https://old.agepoly.ch/wp-content/uploads/2019/05/ico-agepoly-vertical.png',
    banner_url: null,
    instagram_url: null,
    facebook_url: null,
    whatsapp_url: null,
    telegram_url: null,
    linkedin_url: null,
    discord_url: null,
    tiktok_url: null,
    youtube_url: null,
    website_url: null,
    email_contact: null,
    created_at: '2024-01-01T00:00:00Z',
  },
  {
    id: 'asso-esn',
    university_id: MOCK_UNIVERSITY_ID,
    name: 'ESN Lausanne',
    description: 'Erasmus Student Network at EPFL.',
    about: 'The Erasmus Student Network (ESN) Lausanne helps exchange students integrate into life at EPFL through social and cultural activities.',
    category: 'CULTURE',
    logo_url: null,
    banner_url: 'https://www.epfl.ch/campus/services/events/wp-content/uploads/2024/09/WEB_Image-Home-Events_ORGANISER.png',
    instagram_url: 'https://www.instagram.com/esnlausanne',
    telegram_url: 'https://t.me/esnlausanne',
    whatsapp_url: 'https://wa.me/41791234567',
    linkedin_url: 'https://www.linkedin.com/company/esnlausanne',
    website_url: 'https://esnlausanne.ch',
    facebook_url: null,
    discord_url: null,
    tiktok_url: null,
    youtube_url: null,
    email_contact: null,
    created_at: '2024-01-01T00:00:00Z',
  },
]

const associations: Association[] = [...initialAssociations]

// In-memory admin junction table: userId → Set<associationId>
const adminMap = new Map<string, Set<string>>([
  ['assocAdmin1', new Set(['assoc1'])],
])

function notifyListeners() {
  listeners.forEach((fn) => fn([...associations]))
}

export const associationRepositoryLocal: AssociationRepository = {
  getNewUid(): string {
    return `local-assoc-${counter++}`
  },

  async getAssociation(associationId: string): Promise<Association | null> {
    return associations.find((a) => a.id === associationId) ?? null
  },

  async getAllAssociations(): Promise<Association[]> {
    return [...associations]
  },

  async createAssociation(association: Association) {
    if (associations.some((a) => a.id === association.id)) {
      return { success: false, error: new Error(`Association ${association.id} already exists`) }
    }
    associations.push(association)
    notifyListeners()
    return { success: true }
  },

  async updateAssociation(associationId: string, newAssociation: Association) {
    const index = associations.findIndex((a) => a.id === associationId)
    if (index === -1) {
      return { success: false, error: new Error(`Association not found: ${associationId}`) }
    }
    associations[index] = newAssociation
    notifyListeners()
    return { success: true }
  },

  async deleteAssociation(associationId: string) {
    const index = associations.findIndex((a) => a.id === associationId)
    if (index === -1) {
      return { success: false, error: new Error(`Association not found: ${associationId}`) }
    }
    associations.splice(index, 1)
    notifyListeners()
    return { success: true }
  },

  async getEventsForAssociation(associationId: string) {
    if (!associations.some((a) => a.id === associationId)) {
      return { success: false, error: new Error(`Association not found: ${associationId}`) }
    }
    const allEvents = await eventRepositoryLocal.getAllEvents()
    return { success: true, data: allEvents.filter((e) => e.association_id === associationId) }
  },

  async getManagedAssociations(userId: string): Promise<Association[]> {
    const managed = adminMap.get(userId) ?? new Set<string>()
    return associations.filter((a) => managed.has(a.id))
  },

  listenAll(onChange: (associations: Association[]) => void): () => void {
    listeners.push(onChange)
    onChange([...associations])
    return () => {
      const i = listeners.indexOf(onChange)
      if (i !== -1) listeners.splice(i, 1)
    }
  },

  async uploadAssociationImage(
    _associationId: string,
    imageUri: string,
    _imageType: AssociationImageType
  ) {
    return { success: true, url: imageUri }
  },
}
