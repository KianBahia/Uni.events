/**
 * isUniEventsNotificationData: equivalence partitioning + boundary values.
 *
 * Spec (UniEventsNotificationData): an object with
 *   type: 'newEventsFromSubscriptions' | 'friendsEnrolling'   (required)
 *   eventId?: string, associationId?: string                  (optional)
 *
 * Valid partitions (expect true)
 *   V1  each accepted type with all fields present
 *   V2  minimal payload: type only (both optional fields absent)       [boundary]
 *   V3  optional field explicitly undefined                             [boundary]
 *   V4  valid payload with extra, unknown fields
 *
 * Invalid partitions (expect false)
 *   I1  not an object: null, undefined, string, number, boolean
 *   I2  array (typeof 'object' but not a payload)                       [boundary]
 *   I3  empty object {}                                                 [boundary]
 *   I4  type missing (other fields valid)
 *   I5  type is a string outside the accepted set: unknown, '' and wrong case
 *   I6  type has the wrong JS type (number)
 *   I7  optional field with the wrong JS type: number, null
 */
import { isUniEventsNotificationData } from '../../src/model/notifications/notificationService';

describe('isUniEventsNotificationData', () => {
  describe('valid payloads', () => {
    it.each([
      ['V1 newEventsFromSubscriptions with all fields', { type: 'newEventsFromSubscriptions', eventId: 'e1', associationId: 'a1' }],
      ['V1 friendsEnrolling with all fields', { type: 'friendsEnrolling', eventId: 'e1', associationId: 'a1' }],
      ['V2 newEventsFromSubscriptions, type only', { type: 'newEventsFromSubscriptions' }],
      ['V2 friendsEnrolling, type only', { type: 'friendsEnrolling' }],
      ['V3 eventId explicitly undefined', { type: 'friendsEnrolling', eventId: undefined, associationId: 'a1' }],
      ['V3 associationId explicitly undefined', { type: 'newEventsFromSubscriptions', eventId: 'e1', associationId: undefined }],
      ['V4 extra unknown fields', { type: 'friendsEnrolling', eventId: 'e1', title: 'Hi', badge: 3, nested: { a: 1 } }],
    ])('%s → true', (_label, payload) => {
      expect(isUniEventsNotificationData(payload)).toBe(true);
    });
  });

  describe('invalid payloads', () => {
    it.each([
      ['I1 null', null],
      ['I1 undefined', undefined],
      ['I1 string', 'newEventsFromSubscriptions'],
      ['I1 number', 42],
      ['I1 boolean', true],
      ['I2 empty array', []],
      ['I2 array containing a valid payload', [{ type: 'friendsEnrolling' }]],
      ['I3 empty object', {}],
      ['I4 type missing', { eventId: 'e1', associationId: 'a1' }],
      ['I5 unknown type string', { type: 'newMessage', eventId: 'e1' }],
      ['I5 empty type string', { type: '', eventId: 'e1' }],
      ['I5 wrong-case type string', { type: 'FriendsEnrolling', eventId: 'e1' }],
      ['I6 type is a number', { type: 1, eventId: 'e1' }],
      ['I7 eventId is a number', { type: 'friendsEnrolling', eventId: 123 }],
      ['I7 associationId is a number', { type: 'newEventsFromSubscriptions', associationId: 456 }],
      ['I7 eventId is null', { type: 'friendsEnrolling', eventId: null }],
    ])('%s → false', (_label, payload) => {
      expect(isUniEventsNotificationData(payload)).toBe(false);
    });
  });
});
