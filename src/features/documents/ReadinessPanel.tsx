import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Avatar, Card, CardList, Icon, PressableOpacity, ProgressBar } from '@/components/ui';
import { ChevronRight, Circle, CircleCheck, ExternalLink } from '@/components/ui/icons';
import type { ReadinessItemView, ReadinessView } from '@/data/readiness';
import type { EntryCardView } from '@/data/visaHints';
import { percentFloor } from '@/lib/money';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type ReadinessPanelProps = {
  view: ReadinessView;
  /** Items with a save in flight; they ignore taps until it finishes. */
  busyKeys: ReadonlySet<string>;
  onToggle: (itemKey: string) => void;
  onOpenSource: () => void;
  /** Visa and passport hints for me; absent when hints are switched off. */
  entry?: EntryCardView | null;
  onEditPassport?: () => void;
  onOpenEntrySource?: () => void;
};

const MAX_FACES = 3;

/** The small row of faces for people who have ticked an item, with "+N" for the rest. */
function ReadyFaces({ item }: { item: ReadinessItemView }) {
  const shown = item.readyBy.slice(0, MAX_FACES);
  const extra = item.readyBy.length - shown.length;
  if (shown.length === 0) return null;
  return (
    <View className="flex-row items-center" style={{ gap: 4 }} aria-hidden>
      {shown.map((p) => (
        <Avatar key={p.id} name={p.name} photoUrl={p.photoUrl} size={provisional.avatar.smallSize} />
      ))}
      {extra > 0 ? (
        <AppText variant="caption" tone="secondary">
          +{extra}
        </AppText>
      ) : null}
    </View>
  );
}

function rowLabel(item: ReadinessItemView, travellerCount: number): string {
  const state = item.done ? 'ticked' : 'not ticked';
  const who = travellerCount > 1 ? `. Ready: ${item.readyBy.length === 0 ? 'nobody yet' : item.readyBy.map((p) => (p.isMe ? 'You' : p.name)).join(', ')}` : '';
  return `${item.label}, ${state}${who}`;
}

/**
 * "Ready to go": the documents and things this destination needs, grouped in sections. Tap an item to
 * tick it for yourself. The card at the top shows how ready everyone is; each item shows who has ticked
 * it. A tick holds no file, so nobody sees anyone else's documents (user decision 2026-12-06).
 */
export function ReadinessPanel({ view, busyKeys, onToggle, onOpenSource, entry, onEditPassport, onOpenEntrySource }: ReadinessPanelProps) {
  const me = view.progress.find((p) => p.isMe);
  const total = me?.total ?? 0;
  const done = me?.done ?? 0;
  const others = view.progress.filter((p) => !p.isMe);
  // Sections start closed; tapping a heading opens or closes it.
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <View style={{ gap: provisional.layout.section }}>
      <Card surface="dark" style={{ padding: spacing.screenMargin }} testID="readiness-summary">
        <View style={{ gap: provisional.layout.group }}>
          <AppText variant="overline" tone="secondary">
            Your list
          </AppText>
          <AppText variant="heading" testID="readiness-progress">
            {done} of {total} ready
          </AppText>
          <ProgressBar value={total ? done / total : 0} accessibilityLabel={`You are ${done} of ${total} ready, ${percentFloor(done, total)} percent`} />
          {others.length > 0 ? (
            <View style={{ gap: provisional.layout.group, paddingTop: spacing.grid }}>
              <AppText variant="overline" tone="secondary">
                Everyone else
              </AppText>
              {others.map((p) => (
                <View key={p.id} className="flex-row items-center" style={{ gap: provisional.layout.group }} testID={`readiness-person-${p.id}`}>
                  <Avatar name={p.name} photoUrl={p.photoUrl} size={provisional.avatar.smallSize} />
                  <View className="flex-1" style={{ gap: 6 }}>
                    <View className="flex-row items-center justify-between">
                      <AppText variant="label" numberOfLines={1} className="flex-1">
                        {p.name}
                      </AppText>
                      <AppText variant="caption" tone="secondary">
                        {p.done} of {p.total}
                      </AppText>
                    </View>
                    <ProgressBar value={p.total ? p.done / p.total : 0} accessibilityLabel={`${p.name} is ${p.done} of ${p.total} ready`} />
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <AppText variant="caption" tone="secondary">
              When friends join the trip you will see how ready everyone is. Only the ticks are shared, never your documents.
            </AppText>
          )}
        </View>
      </Card>

      {entry ? (
        <Card surface="dark" style={{ padding: spacing.screenMargin }} testID="entry-hint">
          <View style={{ gap: provisional.layout.group }}>
            <AppText variant="overline" tone="secondary">
              Entry for your passport
            </AppText>
            {entry.askPassport ? (
              <AppText variant="label" testID="entry-ask-passport">
                Add your passport country to see what you usually need to enter. It stays private to you.
              </AppText>
            ) : null}
            {entry.lines.map((line, i) => (
              <AppText key={i} variant={i === 0 ? 'labelEmphasis' : 'label'} testID={i === 0 ? 'entry-verdict' : undefined}>
                {line}
              </AppText>
            ))}
            {entry.cautions.map((c, i) => (
              <AppText key={i} variant="label" tone="negative" testID="entry-caution">
                {c}
              </AppText>
            ))}
            <AppText variant="caption" tone="secondary">
              {entry.footnote}
            </AppText>
            <View className="flex-row flex-wrap" style={{ columnGap: provisional.layout.section }}>
              {entry.sourceUrl && onOpenEntrySource ? (
                <AppText variant="labelEmphasis" tone="ivory" accessibilityRole="link" onPress={onOpenEntrySource} className="min-h-touch" style={{ paddingVertical: spacing.grid }} testID="entry-source">
                  Official site
                </AppText>
              ) : null}
              {onEditPassport ? (
                <AppText variant="labelEmphasis" tone="ivory" accessibilityRole="button" onPress={onEditPassport} className="min-h-touch" style={{ paddingVertical: spacing.grid }} testID="entry-edit-passport">
                  {entry.askPassport ? 'Add passport details' : 'Change passport details'}
                </AppText>
              ) : null}
            </View>
          </View>
        </Card>
      ) : null}

      {view.sections.map((section) => {
        const sectionDone = section.items.filter((i) => i.done).length;
        const complete = section.items.length > 0 && sectionDone === section.items.length;
        const expanded = open.has(section.id);
        return (
          <View key={section.id} style={{ gap: provisional.layout.group }} testID={`readiness-section-${section.id}`}>
            <PressableOpacity
              onPress={() => toggle(section.id)}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              accessibilityLabel={`${section.title}, ${complete ? 'all ready' : `${sectionDone} of ${section.items.length} ready`}, ${expanded ? 'open' : 'closed'}`}
              testID={`readiness-section-toggle-${section.id}`}
              className="min-h-touch flex-row items-center"
              style={{ gap: provisional.layout.group }}>
              <View className="flex-1" style={{ gap: 4 }}>
                <AppText variant="sectionHeading" accessibilityRole="header">
                  {section.title}
                </AppText>
                {expanded && section.subtitle ? (
                  <AppText variant="caption" tone="secondary">
                    {section.subtitle}
                  </AppText>
                ) : null}
              </View>
              <View className="flex-row items-center" style={{ gap: spacing.grid }}>
                {complete ? <Icon icon={CircleCheck} tone="positive" size={provisional.icon.smallSize} /> : null}
                <AppText variant="caption" tone={complete ? 'positive' : 'secondary'} testID={`readiness-section-status-${section.id}`}>
                  {complete ? 'Done' : `${sectionDone} of ${section.items.length}`}
                </AppText>
                <View style={{ transform: [{ rotate: expanded ? '90deg' : '0deg' }] }}>
                  <Icon icon={ChevronRight} tone="secondaryText" size={provisional.icon.smallSize} />
                </View>
              </View>
            </PressableOpacity>
            {expanded ? (
              <CardList>
                {section.items.map((item) => {
                  const busy = busyKeys.has(item.key);
                  return (
                    <PressableOpacity
                      key={item.key}
                      onPress={busy ? undefined : () => onToggle(item.key)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: item.done, disabled: busy }}
                      accessibilityLabel={rowLabel(item, view.travellerCount)}
                      testID={`readiness-item-${item.key}`}
                      className="min-h-touch flex-row items-center"
                      style={{ gap: provisional.layout.group, paddingVertical: provisional.layout.group }}>
                      <Icon icon={item.done ? CircleCheck : Circle} tone={item.done ? 'ivoryPrimary' : 'secondaryText'} size={provisional.icon.size} />
                      <View className="flex-1" style={{ gap: 2 }}>
                        <AppText variant="body" tone={item.done ? 'secondary' : 'white'} className={item.done ? 'line-through' : ''}>
                          {item.label}
                        </AppText>
                        {item.hint ? (
                          <AppText variant="caption" tone="secondary">
                            {item.hint}
                          </AppText>
                        ) : null}
                    </View>
                    {view.travellerCount > 1 ? <ReadyFaces item={item} /> : null}
                  </PressableOpacity>
                );
              })}
            </CardList>
            ) : null}
          </View>
        );
      })}

      <PressableOpacity
        onPress={view.source.url ? onOpenSource : undefined}
        accessibilityRole={view.source.url ? 'link' : undefined}
        accessibilityLabel={view.source.url ? `${view.source.label}, opens the official website` : view.source.label}
        testID="readiness-source"
        className="min-h-touch flex-row items-center"
        style={{ gap: provisional.layout.group }}>
        <Icon icon={ExternalLink} tone="secondaryText" size={provisional.icon.smallSize} />
        <AppText variant="caption" tone="secondary" className="flex-1">
          {view.source.url ? `Official source: ${view.source.label}` : view.source.label}
        </AppText>
      </PressableOpacity>
    </View>
  );
}
