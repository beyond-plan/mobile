/**
 * Automated accessibility audit of a rendered screen (used by src/__tests__/accessibility-test.tsx).
 *
 * Walks the rendered native elements and reports, in plain words, every:
 *  - control (anything with a press handler) without a role, or without a name a screen reader can read
 *    (an accessibilityLabel, or its own visible text);
 *  - control whose touch target can't be shown to reach 48 dp (the approved minimum,
 *    spacing.minimumTouchTargetDp): its own min-h-touch / minHeight / height, or a child's;
 *    icon-only controls must also be 48 dp wide;
 *  - two controls on one screen with the same role and name (a screen-reader user can't tell them
 *    apart; a tab and a button both called "Sign in" are announced differently, so they are fine);
 *  - text field without a label;
 *  - message that appears after an action (testID ending -error, -success or -message) that screen
 *    readers aren't told about (AnnouncedText);
 *  - image with neither a description nor a mark that it's decorative.
 *
 * It reads declared sizes, not measured layout (tests have no layout engine), so it proves the rules
 * are in the code; on-device checks (5.2) remain separate.
 */
import type { render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { spacing } from '@/theme/tokens';

type Node = NonNullable<Awaited<ReturnType<typeof render>>['root']>;

const MIN = spacing.touchTarget;
const TOUCH_HEIGHT_CLASSES = ['min-h-touch', 'h-touch'];
const TOUCH_WIDTH_CLASSES = ['min-w-touch', 'w-touch', 'flex-1', 'w-full', 'self-stretch'];

const isNode = (c: unknown): c is Node => typeof c === 'object' && c !== null;

function isControl(n: Node): boolean {
  if (n.type !== 'View' && n.type !== 'Text') return false;
  const p = n.props;
  return typeof p.onPress === 'function' || typeof p.onClick === 'function' || typeof p.onResponderRelease === 'function';
}

function textOf(n: Node): string {
  return n.children.map((c) => (typeof c === 'string' ? c : textOf(c))).join('').trim();
}

function nameOf(n: Node): string {
  const label = n.props.accessibilityLabel ?? n.props['aria-label'];
  return (typeof label === 'string' && label.trim() ? label : textOf(n)).trim();
}

function classes(n: Node): string[] {
  return typeof n.props.className === 'string' ? n.props.className.split(/\s+/) : [];
}

function style(n: Node): Record<string, unknown> {
  return (StyleSheet.flatten(n.props.style) ?? {}) as Record<string, unknown>;
}

const atLeastMin = (v: unknown) => typeof v === 'number' && v >= MIN;

function hitSlopExtra(n: Node, sides: ['top', 'bottom'] | ['left', 'right']): number {
  const h = n.props.hitSlop;
  if (typeof h === 'number') return 2 * h;
  if (h && typeof h === 'object') return sides.reduce((sum, s) => sum + (typeof h[s] === 'number' ? h[s] : 0), 0);
  return 0;
}

/** Does this element, or anything inside it, declare a height of at least 48 dp? */
function declaresTallEnough(n: Node): boolean {
  const s = style(n);
  if (classes(n).some((c) => TOUCH_HEIGHT_CLASSES.includes(c))) return true;
  if (atLeastMin(s.minHeight) || atLeastMin(s.height)) return true;
  return n.children.some((c) => isNode(c) && declaresTallEnough(c));
}

function declaresWideEnough(n: Node): boolean {
  const s = style(n);
  if (classes(n).some((c) => TOUCH_WIDTH_CLASSES.includes(c))) return true;
  if (atLeastMin(s.minWidth) || atLeastMin(s.width) || (typeof s.flex === 'number' && s.flex > 0)) return true;
  return n.children.some((c) => isNode(c) && declaresWideEnough(c));
}

function isHidden(n: Node): boolean {
  for (let cur: Node | null = n; cur; cur = cur.parent) {
    const p = cur.props;
    if (p.accessibilityElementsHidden || p['aria-hidden'] || p.importantForAccessibility === 'no-hide-descendants') return true;
  }
  return false;
}

export function auditAccessibility(root: Node): string[] {
  const problems: string[] = [];
  const where = (n: Node) => (n.props.testID ? ` [${n.props.testID}]` : '');
  const names = new Map<string, number>();

  for (const n of root.queryAll(isControl)) {
    if (isHidden(n)) continue;
    const name = nameOf(n);
    const role = n.props.accessibilityRole ?? n.props.role;
    const label = name || '(no name)';
    if (!role) problems.push(`control "${label}"${where(n)} has no role`);
    if (!name) problems.push(`control${where(n)} has no name for screen readers`);
    else names.set(`${role ?? ''}|${name}`, (names.get(`${role ?? ''}|${name}`) ?? 0) + 1);

    const tall = declaresTallEnough(n) || hitSlopExtra(n, ['top', 'bottom']) > 0;
    if (!tall) problems.push(`control "${label}"${where(n)} has no 48 dp touch height`);
    const iconOnly = textOf(n) === '';
    if (iconOnly && !(declaresWideEnough(n) || hitSlopExtra(n, ['left', 'right']) > 0)) {
      problems.push(`icon-only control "${label}"${where(n)} has no 48 dp touch width`);
    }
  }
  for (const [key, count] of names) {
    const [role, name] = key.split('|');
    if (count > 1) problems.push(`${count} ${role || 'unroled'} controls share the name "${name}"`);
  }

  for (const n of root.queryAll((x) => x.type === 'TextInput')) {
    const label = n.props.accessibilityLabel ?? n.props['aria-label'] ?? n.props.accessibilityLabelledBy;
    if (!label) problems.push(`text field${where(n)} has no label`);
  }

  for (const n of root.queryAll((x) => x.type === 'Text' && /-(error|success|message)$/.test(String(x.props.testID ?? '')))) {
    if (n.props.accessibilityLiveRegion !== 'polite' && n.props.accessibilityLiveRegion !== 'assertive') {
      problems.push(`message${where(n)} isn't announced to screen readers`);
    }
  }

  for (const n of root.queryAll((x) => x.type === 'Image')) {
    if (isHidden(n) || n.props.accessible === false) continue;
    if (!n.props.accessibilityLabel && !n.props.alt && !n.props['aria-label']) {
      problems.push(`image${where(n)} has no description and isn't marked decorative`);
    }
  }
  return problems;
}
