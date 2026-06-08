// Mirrors AssociationCardTest.kt
import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { AssociationCard } from '../../src/ui/components/AssociationCard';
import { Association } from '../../src/model/association/Association';

const makeAssociation = (overrides: Partial<Association> = {}): Association => ({
  id: 'asso-1',
  university_id: 'uni-epfl',
  name: 'Satellite',
  description: 'A student association focused on space and satellite technology.',
  about: 'Satellite is a student association dedicated to space exploration.',
  category: 'ACADEMIC',
  logo_url: 'https://example.com/logo.png',
  banner_url: null,
  instagram_url: null,
  telegram_url: null,
  website_url: null,
  facebook_url: null,
  whatsapp_url: null,
  linkedin_url: null,
  discord_url: null,
  tiktok_url: null,
  youtube_url: null,
  email_contact: null,
  created_at: '2024-01-01T00:00:00Z',
  ...overrides,
});

describe('AssociationCard', () => {

  // ── Clickability ──────────────────────────────────────────────────

  it('calls onPress when the card is pressed', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <AssociationCard association={makeAssociation()} onPress={onPress} />
    );
    fireEvent.press(getByText('Satellite'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  // ── Content ───────────────────────────────────────────────────────

  it('displays the association name', () => {
    const { getByText } = render(
      <AssociationCard association={makeAssociation()} onPress={() => {}} />
    );
    expect(getByText('Satellite')).toBeTruthy();
  });

  it('displays the association description', () => {
    const { getByText } = render(
      <AssociationCard association={makeAssociation()} onPress={() => {}} />
    );
    expect(getByText('A student association focused on space and satellite technology.')).toBeTruthy();
  });

  it('renders without crashing when logo_url is null (uses fallback)', () => {
    const { getByText } = render(
      <AssociationCard association={makeAssociation({ logo_url: null })} onPress={() => {}} />
    );
    expect(getByText('Satellite')).toBeTruthy();
  });

  it('renders associations with different categories', () => {
    const social = makeAssociation({ id: 'asso-2', name: 'Balélec', category: 'SOCIAL' });
    const { getByText } = render(
      <AssociationCard association={social} onPress={() => {}} />
    );
    expect(getByText('Balélec')).toBeTruthy();
  });

  it('renders long descriptions without crashing', () => {
    const longDesc = 'A'.repeat(300);
    const { getByText } = render(
      <AssociationCard association={makeAssociation({ description: longDesc })} onPress={() => {}} />
    );
    // text component exists (truncation handled by numberOfLines prop)
    expect(getByText(longDesc)).toBeTruthy();
  });
});
