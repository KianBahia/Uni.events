/**
 * R12: a notification tap whose payload isn't valid UniEventsNotificationData causes no
 * navigation. This file covers the WIRING in app/_layout.tsx (the response listener, the route
 * pushed for each payload, and listener cleanup). The guard itself is covered in
 * __tests__/model/notificationPayloadGuard.test.ts.
 * Spec: docs/testing/requirements.md (R12, finding 10). Technique: EP on the payload, BVA on the id.
 *
 * Every push in this file is checked by the same oracle (expectOnlySafePushes): a push must be
 * exactly `/event-details/<one segment>` or `/association/<one segment>`, where the segment is
 * not '.' or '..'.
 *
 * Partition table (data = response.notification.request.content.data; type = 'newEventsFromSubscriptions')
 * | ID  | Data                                   | Expected                                      |
 * |-----|----------------------------------------|-----------------------------------------------|
 * | N1  | { type, eventId: 'e1' }                | push /event-details/e1                        |
 * | N2  | { type, associationId: 'a1' }          | push /association/a1                          |
 * | N3  | { type, eventId: 'e1', associationId } | push /event-details/e1 only (eventId wins)    |
 * | N4  | { type } (no ids)                      | no push                                       |
 * | N5  | null                                   | no push                                       |
 * | N6  | 'string'                               | no push                                       |
 * | N7  | 42                                     | no push                                       |
 * | N8  | [ { type, eventId } ] (array)          | no push                                       |
 * | N9  | { type: 'unknown', eventId }           | no push                                       |
 * | N10 | { type, eventId: 123 }                 | no push                                       |
 * | B1  | { type, eventId: '' }                  | no push (empty id is not a target)            |
 * | B2  | { type, eventId: '', associationId }   | push /association/a1 (empty eventId falls through) |
 * | B3  | { type, eventId: 'x' } (1-char id)     | push /event-details/x                         |
 * | B4  | { type, eventId: '../admin' }          | push /event-details/..%2Fadmin: id encoded, stays one segment (finding 10 fix) |
 * | B5  | { type, eventId: '1/attendees' }       | push /event-details/1%2Fattendees: id encoded, stays one segment (finding 10 fix) |
 * | B6  | { type, associationId: '../admin' }    | push /association/..%2Fadmin: id encoded, stays one segment (finding 10 fix) |
 * | B7  | { type, eventId: '..' }                | no push: an id made only of dots is not a valid id (finding 10, residual) |
 * | B8  | { type, eventId: '.' }                 | no push: an id made only of dots is not a valid id (finding 10, residual) |
 * | L1  | unmount the layout                     | remove() called once on each listener         |
 *
 * Harness: USE_LOCAL_DATA (the default; no Supabase session flow). getExpoPushToken is mocked, so
 * there is no permission or network call. expo-router's shared mock has no renderable <Stack>, so
 * it is overridden here only. global.css is stubbed.
 */
import React from 'react';
import { act, render } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

jest.mock('../../global.css', () => ({}));
jest.mock('expo-router', () => {
  const actual = jest.requireActual('../../__mocks__/expo-router');
  const Stack = Object.assign(() => null, { Screen: () => null });
  return { ...actual, Stack };
});
jest.mock('../../src/model/notifications/notificationService', () => ({
  ...jest.requireActual('../../src/model/notifications/notificationService'),
  getExpoPushToken: jest.fn().mockResolvedValue(null),
}));

// eslint-disable-next-line import/first
import RootLayout from '../../app/_layout';

const { mockPush } = jest.requireActual('../../__mocks__/expo-router') as { mockPush: jest.Mock };
const addResponseListener = Notifications.addNotificationResponseReceivedListener as unknown as jest.Mock;
const addReceivedListener = Notifications.addNotificationReceivedListener as unknown as jest.Mock;

const TYPE = 'newEventsFromSubscriptions';

/** Renders the root layout, lets its async effects settle, and returns the captured tap listener. */
async function mountLayout() {
  const view = render(<RootLayout />);
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
  expect(addResponseListener).toHaveBeenCalledTimes(1);
  const onTap = addResponseListener.mock.calls[0][0] as (response: unknown) => void;
  return { view, onTap };
}

function tap(onTap: (response: unknown) => void, data: unknown) {
  act(() => {
    onTap({ notification: { request: { content: { data } } } });
  });
}

/** The single oracle for every push: exactly one safe segment after a known prefix. */
function expectOnlySafePushes() {
  const safe = /^\/(event-details|association)\/(?!\.\.?$)[^/]+$/;
  for (const [href] of mockPush.mock.calls) {
    expect(href).toMatch(safe);
  }
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('R12 notification tap wiring: payload partitions', () => {
  it.each([
    ['N1 eventId', { type: TYPE, eventId: 'e1' }, '/event-details/e1'],
    ['N2 associationId', { type: TYPE, associationId: 'a1' }, '/association/a1'],
    ['N3 both ids (eventId wins)', { type: TYPE, eventId: 'e1', associationId: 'a1' }, '/event-details/e1'],
    ['B2 empty eventId falls through to associationId', { type: TYPE, eventId: '', associationId: 'a1' }, '/association/a1'],
    ['B3 minimal 1-char id', { type: TYPE, eventId: 'x' }, '/event-details/x'],
  ])('%s -> navigates', async (_label, data, href) => {
    const { onTap } = await mountLayout();
    tap(onTap, data);
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(href);
    expectOnlySafePushes();
  });

  it.each([
    ['N4 valid type, no ids', { type: TYPE }],
    ['N5 null', null],
    ['N6 string', 'newEventsFromSubscriptions'],
    ['N7 number', 42],
    ['N8 array containing a valid payload', [{ type: TYPE, eventId: 'e1' }]],
    ['N9 unknown type', { type: 'unknown', eventId: 'e1' }],
    ['N10 eventId of the wrong type', { type: TYPE, eventId: 123 }],
    ['B1 empty eventId', { type: TYPE, eventId: '' }],
    // Finding 10 residual: encodeURIComponent leaves '.' and '..' unchanged, so a dot-only id
    // would still escape its route. A dot-only id is not a valid id, so it must not navigate.
    ['B7 eventId is ..', { type: TYPE, eventId: '..' }],
    ['B8 eventId is .', { type: TYPE, eventId: '.' }],
  ])('%s -> no navigation', async (_label, data) => {
    const { onTap } = await mountLayout();
    tap(onTap, data);
    expect(mockPush).not.toHaveBeenCalled();
  });

  // Requirements finding 10 (path injection from a push payload), TDD fix: ids must be URL-encoded
  // when building the route, so '..' and '/' inside an id can't change which screen opens. These
  // were pinned with it.failing and are now normal tests: red until the encoding lands in
  // app/_layout.tsx.
  it.each([
    ['B4 eventId with ..', { type: TYPE, eventId: '../admin' }, '/event-details/..%2Fadmin'],
    ['B5 eventId with /', { type: TYPE, eventId: '1/attendees' }, '/event-details/1%2Fattendees'],
    ['B6 associationId with ..', { type: TYPE, associationId: '../admin' }, '/association/..%2Fadmin'],
  ])('%s -> never leaves its route (finding 10)', async (_label, data, href) => {
    const { onTap } = await mountLayout();
    tap(onTap, data);
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(href);
    expectOnlySafePushes();
  });
});

describe('R12 notification listeners: lifecycle', () => {
  it('L1 unmounting the layout removes both notification listeners', async () => {
    const { view } = await mountLayout();
    const responseSub = addResponseListener.mock.results[0].value as { remove: jest.Mock };
    const receivedSub = addReceivedListener.mock.results[0].value as { remove: jest.Mock };
    expect(responseSub.remove).not.toHaveBeenCalled();
    expect(receivedSub.remove).not.toHaveBeenCalled();

    view.unmount();

    expect(responseSub.remove).toHaveBeenCalledTimes(1);
    expect(receivedSub.remove).toHaveBeenCalledTimes(1);
  });
});
