// Mirrors AssociationRepository.kt interface
// imageUri is a string (URI) instead of android.net.Uri — platform-agnostic.
import { Association } from './Association';
import { AssociationImageType } from './AssociationImageType';
import { Event } from '../event/Event';

export interface AssociationRepository {
  getNewUid(): string;
  getAssociation(associationId: string): Promise<Association | null>;
  getAllAssociations(): Promise<Association[]>;
  createAssociation(association: Association): Promise<{ success: true } | { success: false; error: Error }>;
  updateAssociation(
    associationId: string,
    newAssociation: Association
  ): Promise<{ success: true } | { success: false; error: Error }>;
  deleteAssociation(associationId: string): Promise<{ success: true } | { success: false; error: Error }>;
  getEventsForAssociation(
    associationId: string
  ): Promise<{ success: true; data: Event[] } | { success: false; error: Error }>;
  listenAll(onChange: (associations: Association[]) => void): () => void;
  uploadAssociationImage(
    associationId: string,
    imageUri: string,
    imageType: AssociationImageType
  ): Promise<{ success: true; url: string } | { success: false; error: Error }>;
}
