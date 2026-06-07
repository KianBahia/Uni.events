// Mirrors AssociationRepositoryLocal.kt — in-memory mock for dev/testing.
// Pre-seeded with example data from ExampleAssociations.kt.
import { AssociationRepository } from './associationRepository';
import { Association } from './Association';
import { AssociationImageType } from './AssociationImageType';
import { EventCategory } from '../event/EventAttributes';
import { eventRepositoryLocal } from '../event/eventRepositoryLocal';

let counter = 0;
const listeners: Array<(associations: Association[]) => void> = [];

const initialAssociations: Association[] = [
  {
    id: 'asso-sat',
    name: 'Satellite',
    description: 'A student association focused on space and satellite technology at EPFL.',
    pictureUrl: 'https://www.example.com/images/satellite.jpg',
    logoUrl: 'https://pbs.twimg.com/profile_images/966365519770275840/MbRv228G_400x400.jpg',
    eventCategory: EventCategory.ACADEMIC,
    about: 'Satellite is a student association dedicated to space exploration and satellite technology. We organize workshops, conferences, and hands-on projects to inspire students.',
    socialLinks: {
      instagram: 'https://www.instagram.com/satellite',
      telegram: 'https://t.me/satellite',
      website: 'https://satellite.epfl.ch',
    },
  },
  {
    id: 'asso-belec',
    name: 'Balélec',
    description: 'The organizing committee for the largest student-run music festival in Europe.',
    pictureUrl: 'https://www.example.com/images/balelec_logo.png',
    logoUrl: 'https://www.balelec.ch/uploads/CROCHE_6280b58b96.png',
    eventCategory: EventCategory.SOCIAL,
    about: 'Balélec is the largest student-run music festival in Europe, held annually at EPFL.',
    socialLinks: {
      instagram: 'https://www.instagram.com/balelec',
      facebook: 'https://www.facebook.com/balelec',
      website: 'https://balelec.ch',
      telegram: 'https://t.me/balelec',
    },
  },
  {
    id: 'asso-cs',
    name: 'AGEPoly',
    description: "The General Students' Association of EPFL, representing all students.",
    pictureUrl: null,
    logoUrl: 'https://old.agepoly.ch/wp-content/uploads/2019/05/ico-agepoly-vertical.png',
    eventCategory: EventCategory.TECH,
    about: null,
    socialLinks: null,
  },
  {
    id: 'asso-esn',
    name: 'ESN Lausanne',
    description: 'Erasmus Student Network at EPFL.',
    pictureUrl:
      'https://www.epfl.ch/campus/services/events/wp-content/uploads/2024/09/WEB_Image-Home-Events_ORGANISER.png',
    logoUrl: null,
    eventCategory: EventCategory.CULTURE,
    about: 'The Erasmus Student Network (ESN) Lausanne helps exchange students integrate into life at EPFL.',
    socialLinks: {
      instagram: 'https://www.instagram.com/esnlausanne',
      telegram: 'https://t.me/esnlausanne',
      whatsapp: 'https://wa.me/41791234567',
      linkedin: 'https://www.linkedin.com/company/esnlausanne',
      website: 'https://esnlausanne.ch',
    },
  },
];

const associations: Association[] = [...initialAssociations];

function notifyListeners() {
  listeners.forEach((fn) => fn([...associations]));
}

export const associationRepositoryLocal: AssociationRepository = {
  getNewUid(): string {
    return String(counter++);
  },

  async getAssociation(associationId: string): Promise<Association | null> {
    return associations.find((a) => a.id === associationId) ?? null;
  },

  async getAllAssociations(): Promise<Association[]> {
    return [...associations];
  },

  async createAssociation(association: Association) {
    if (associations.some((a) => a.id === association.id)) {
      return {
        success: false,
        error: new Error(`Association with id ${association.id} already exists`),
      };
    }
    associations.push(association);
    notifyListeners();
    return { success: true };
  },

  async updateAssociation(associationId: string, newAssociation: Association) {
    const index = associations.findIndex((a) => a.id === associationId);
    if (index === -1) {
      return { success: false, error: new Error(`Association not found: ${associationId}`) };
    }
    if (associationId !== newAssociation.id) {
      return { success: false, error: new Error('Association ID mismatch') };
    }
    associations[index] = newAssociation;
    notifyListeners();
    return { success: true };
  },

  async deleteAssociation(associationId: string) {
    const index = associations.findIndex((a) => a.id === associationId);
    if (index === -1) {
      return { success: false, error: new Error(`Association not found: ${associationId}`) };
    }
    associations.splice(index, 1);
    notifyListeners();
    return { success: true };
  },

  async getEventsForAssociation(associationId: string) {
    if (!associations.some((a) => a.id === associationId)) {
      return {
        success: false,
        error: new Error(`Association with id ${associationId} not found`),
      };
    }
    const allEvents = await eventRepositoryLocal.getAllEvents();
    return { success: true, data: allEvents.filter((e) => e.association.id === associationId) };
  },

  listenAll(onChange: (associations: Association[]) => void): () => void {
    listeners.push(onChange);
    onChange([...associations]);
    return () => {
      const i = listeners.indexOf(onChange);
      if (i !== -1) listeners.splice(i, 1);
    };
  },

  async uploadAssociationImage(
    _associationId: string,
    imageUri: string,
    _imageType: AssociationImageType
  ) {
    return { success: true, url: imageUri };
  },
};
