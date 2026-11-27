// Render-based accessibility audit (R18). Walks the HOST tree of a rendered screen
// (@testing-library/react-native) and checks every interactive element for an accessible name and role.
//
// Interactive = a host node with press handlers (TouchableOpacity/Pressable render a host View with
// onClick/onResponderRelease), or an explicit role of button/link/switch/checkbox/tab, or a host
// TextInput, or a host Switch.
// Accessible name = accessibilityLabel / aria-label, else the element's descendant text. Text rendered
// by the icon mock (__mocks__/@expo/vector-icons.tsx renders the icon NAME, testID "icon-…") is ignored:
// on a device an icon has no text, so an icon-only button has no name.
// Role = accessibilityRole / role. TextInputs pass the name check with a label OR a placeholder
// (screen readers announce the placeholder while the field is empty; recorded as "placeholder only").
import type { ReactTestInstance } from 'react-test-renderer';

const ROLES = new Set(['button', 'link', 'switch', 'checkbox', 'tab', 'togglebutton', 'radio']);

export interface A11yIssue { what: string; missingName: boolean; missingRole: boolean }
export interface A11yReport {
  interactive: number;
  missingName: number;
  missingRole: number;
  placeholderOnly: number;
  issues: A11yIssue[];
}

const isHost = (n: ReactTestInstance) => typeof n.type === 'string';

function textOf(node: ReactTestInstance): string {
  const parts: string[] = [];
  const visit = (n: ReactTestInstance | string) => {
    if (typeof n === 'string') { parts.push(n); return; }
    if (typeof n.props?.testID === 'string' && n.props.testID.startsWith('icon-')) return; // icon mock
    for (const c of n.children) visit(c as ReactTestInstance | string);
  };
  visit(node);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function describe(n: ReactTestInstance, index: number): string {
  if (n.props.testID) return `testID=${n.props.testID}`;
  const text = textOf(n);
  const icons = n.findAll((c) => typeof c.props?.testID === 'string' && c.props.testID.startsWith('icon-'))
    .map((c) => String(c.props.testID).replace(/^icon-[A-Za-z]+-/, ''));
  return `${String(n.type)}#${index}${text ? ` "${text.slice(0, 30)}"` : ''}${icons.length ? ` [icon: ${icons[0]}]` : ''}`;
}

export function auditA11y(root: ReactTestInstance): A11yReport {
  const hosts = root.findAll(isHost);
  const interactive = hosts.filter((n) => {
    const p = n.props;
    const role = p.accessibilityRole ?? p.role;
    return typeof p.onClick === 'function' || typeof p.onResponderRelease === 'function' ||
      (typeof role === 'string' && ROLES.has(role)) ||
      String(n.type) === 'TextInput' || /Switch/i.test(String(n.type));
  });
  const report: A11yReport = { interactive: interactive.length, missingName: 0, missingRole: 0, placeholderOnly: 0, issues: [] };
  interactive.forEach((n, i) => {
    const p = n.props;
    const label = (p.accessibilityLabel ?? p['aria-label'] ?? '').toString().trim();
    const isInput = String(n.type) === 'TextInput';
    let hasName = label.length > 0 || textOf(n).length > 0;
    if (isInput && !label) {
      hasName = typeof p.placeholder === 'string' && p.placeholder.trim().length > 0;
      if (hasName) report.placeholderOnly++;
    }
    // TextInputs have an implied role (a text field); everything else needs an explicit role.
    const hasRole = isInput || typeof (p.accessibilityRole ?? p.role) === 'string';
    if (!hasName) report.missingName++;
    if (!hasRole) report.missingRole++;
    if (!hasName || !hasRole) report.issues.push({ what: describe(n, i), missingName: !hasName, missingRole: !hasRole });
  });
  return report;
}
