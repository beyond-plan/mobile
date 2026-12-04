// F6 design-system review gallery. Temporary: not a product screen; removed with F8 cleanup.
// Shows tokens, typography and shared components with SAMPLE data from src/__fixtures__.
import { Stack } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import {
  sampleBar,
  sampleDays,
  sampleFilters,
  sampleRing,
  sampleShortcuts,
  sampleStatuses,
  sampleTabs,
  sampleTimeline,
} from '@/__fixtures__/design-system-gallery';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  ChartNoAxesColumnIncreasing,
  Ellipsis,
  Sparkles,
  Wallet,
} from '@/components/ui/icons';
import {
  AppText,
  Card,
  DaySelector,
  Divider,
  Icon,
  IconButton,
  IconWell,
  InsightBanner,
  MissingImageArea,
  ProgressBar,
  ProgressRing,
  Screen,
  ScreenHeader,
  SectionHeader,
  SegmentedFilter,
  ShortcutTile,
  StatusPill,
  TabBar,
  Timeline,
  TitleBlock,
  type TextVariant,
} from '@/components/ui';
import { devOnly } from '@/lib/devOnly';
import { provisional } from '@/theme/provisional';
import { colors, type ColorToken } from '@/theme/tokens';

// Approved weight per variant (sizes provisional), shown next to each specimen.
const TEXT_VARIANTS: [TextVariant, string][] = [
  ['screenTitle', 'Manrope 700'],
  ['figureLarge', 'Manrope 700'],
  ['figure', 'Manrope 700'],
  ['sectionHeading', 'Manrope 600'],
  ['cardHeading', 'Manrope 600'],
  ['figureSmall', 'Manrope 600'],
  ['body', 'Inter 400'],
  ['label', 'Inter 400'],
  ['caption', 'Inter 400'],
  ['control', 'Inter 500'],
  ['labelEmphasis', 'Inter 600'],
  ['tileTitle', 'Inter 600'],
  ['tileHelper', 'Inter 400'],
  ['filterLabel', 'Inter 500'],
  ['filterLabelSelected', 'Inter 600'],
];

const SWATCH_CLASS: Record<ColorToken, string> = {
  background: 'bg-background',
  card: 'bg-card',
  ivoryPrimary: 'bg-ivory-primary',
  ivorySecondary: 'bg-ivory-secondary',
  white: 'bg-white',
  darkText: 'bg-dark',
  secondaryText: 'bg-secondary',
  border: 'bg-border',
};

function Section({ name, children }: { name: string; children: ReactNode }) {
  return (
    <View className="gap-3" testID={`gallery-${name}`}>
      <AppText variant="caption" tone="secondary">
        {name.toUpperCase()}
      </AppText>
      {children}
    </View>
  );
}

function DesignSystemGallery() {
  const [tab, setTab] = useState<(typeof sampleTabs)[number]['key']>('home');
  const [filter, setFilter] = useState<(typeof sampleFilters)[number]['key']>('all');
  const [day, setDay] = useState(sampleDays[0].key);

  return (
    <Screen
      testID="design-system-gallery"
      header={
        <ScreenHeader
          left={<IconButton icon={ArrowLeft} accessibilityLabel="Back (presentational)" />}
          right={<IconButton icon={Bell} accessibilityLabel="Notifications (presentational)" />}
        />
      }>
      <Stack.Screen options={{ headerShown: false }} />
      <TitleBlock title="Design system" subtitle="F6 review: tokens, type, components" />

      <Section name="colour tokens">
        <View className="flex-row flex-wrap gap-3">
          {(Object.keys(colors) as ColorToken[]).map((k) => (
            <View key={k} className="items-center gap-1" style={{ width: 80 }} testID={`swatch-${k}`}>
              <View className={`h-12 w-12 rounded-card border border-border ${SWATCH_CLASS[k]}`} />
              <AppText variant="caption" tone="secondary">
                {k}
              </AppText>
              <AppText variant="caption">{colors[k]}</AppText>
            </View>
          ))}
        </View>
      </Section>

      <Section name="typography (sizes provisional)">
        {TEXT_VARIANTS.map(([v, weight]) => (
          <AppText key={v} variant={v} testID={`type-${v}`}>
            {v} · {weight} · ₹1,32,500
          </AppText>
        ))}
      </Section>

      <Section name="icon buttons">
        <View className="flex-row items-center gap-3">
          <IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={() => {}} />
          <IconButton icon={Ellipsis} accessibilityLabel="More actions" onPress={() => {}} />
          <IconButton icon={ArrowRight} variant="ivory" accessibilityLabel="Open" onPress={() => {}} />
          <Card surface="ivory">
            <IconButton icon={ArrowRight} variant="dark" accessibilityLabel="Open" onPress={() => {}} />
          </Card>
        </View>
      </Section>

      <Section name="cards and icon wells">
        <Card surface="ivory">
          <View className="flex-row items-center gap-4">
            <IconWell icon={Wallet} surface="onIvory" />
            <Divider orientation="vertical" surface="onIvory" />
            <View className="flex-1">
              <AppText variant="label" tone="dark">
                Ivory summary card
              </AppText>
              <AppText variant="figure" tone="dark">
                ₹4,40,000
              </AppText>
            </View>
            <ProgressRing
              value={sampleRing.value}
              label={sampleRing.label}
              caption={sampleRing.caption}
              accessibilityLabel="55 percent spent (sample)"
            />
          </View>
        </Card>
        <Card surface="dark">
          <View className="flex-row items-center gap-4">
            <IconWell surface="onDark" />
            <View className="flex-1 gap-2">
              <AppText variant="cardHeading">Dark card · empty icon well</AppText>
              <ProgressBar value={sampleBar.value} accessibilityLabel="55 percent of budget used (sample)" />
            </View>
          </View>
        </Card>
      </Section>

      <Section name="status pills (fixture labels only; status rules wait for F7)">
        <View className="flex-row gap-3">
          {sampleStatuses.map((s) => (
            <StatusPill key={s.label} label={s.label} tone={s.tone} />
          ))}
        </View>
      </Section>

      <Section name="missing destination image (plain card token, no art)">
        <View className="flex-row items-center gap-4">
          <MissingImageArea
            description="Next Trip destination photo"
            testID="missing-image-hero"
            className="flex-1 rounded-card"
            style={{ height: provisional.iconWell * 2 }}
          />
          <MissingImageArea
            description="Trip thumbnail"
            testID="missing-image-thumb"
            className="rounded-xl"
            style={{ width: provisional.iconWell, height: provisional.iconWell }}
          />
        </View>
      </Section>

      <Section name="section header">
        <SectionHeader title="Your Trips" actionLabel="View All" />
      </Section>

      <Section name="shortcut tiles">
        <View className="flex-row" style={{ gap: provisional.shortcutTile.gap }}>
          {sampleShortcuts.map((s) => (
            <ShortcutTile key={s.key} icon={s.icon} title={s.title} helper={s.helper} testID={`tile-${s.key}`} />
          ))}
        </View>
      </Section>

      <Section name="segmented filter (interactive)">
        <SegmentedFilter options={sampleFilters} value={filter} onChange={setFilter} accessibilityLabel="Trip status" />
      </Section>

      <Section name="day selector (interactive)">
        <DaySelector days={sampleDays} selectedKey={day} onSelect={setDay} />
      </Section>

      <Section name="timeline">
        <Timeline entries={sampleTimeline} />
      </Section>

      <Section name="insight banners">
        <InsightBanner
          icon={Sparkles}
          title="Plan B"
          body="Sample banner copy."
          trailing={<IconButton icon={ArrowRight} variant="dark" accessibilityLabel="Open Plan B (presentational)" />}
        />
        <InsightBanner
          icon={Sparkles}
          title="Budget Insight"
          body="Sample banner copy."
          trailing={<Icon icon={ChartNoAxesColumnIncreasing} tone="darkText" />}
        />
      </Section>

      <Section name="tab bar (interactive, phase 1: four tabs)">
        <TabBar items={sampleTabs} activeKey={tab} onSelect={setTab} />
      </Section>
    </Screen>
  );
}

// Development builds only: production builds redirect this URL to Home.
export default devOnly(DesignSystemGallery);
