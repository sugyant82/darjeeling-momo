import { useRef, useState, type ComponentRef } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOutLeft, LinearTransition } from 'react-native-reanimated';
import { router, useScrollToTop } from 'expo-router';
import { ArrowRight, Minus, Plus, Trash2 } from 'lucide-react-native';
import { formatNZD } from '@darjeeling/shared';
import type { CartLine } from '@darjeeling/shared/types';
import { colors, font, radii, shadows, useTheme } from '@/lib/theme';
import { useT } from '@/lib/i18n';
import { useAuth } from '@/state/auth';
import { MAX_LINE_QTY, useCart } from '@/state/cart';
import { useToast } from '@/state/toast';
import { Button, IconButton } from '@/components/Button';
import { FoodImage } from '@/components/FoodImage';
import { ScreenHeader } from '@/components/ScreenHeader';
import { LogoMark } from '@/components/brand';
import { EmptyState, Loading } from '@/components/ui';

export default function CartScreen() {
  const { styles, type, colors: c } = useTheme();
  const { t } = useT();
  const cart = useCart();
  const { user } = useAuth();
  const toast = useToast();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  const [refreshing, setRefreshing] = useState(false);

  const report = () => toast.show(t('cart.updateError'), 'error');

  async function onRefresh() {
    setRefreshing(true);
    await cart.reload().catch(() => {});
    setRefreshing(false);
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title={t('cart.title')} />
      {cart.loading ? (
        <Loading label={t('cart.loading')} />
      ) : cart.lines.length === 0 ? (
        <View style={{ padding: 16 }}>
          <EmptyState
            art={<LogoMark height={64} />}
            title={t('cart.emptyTitle')}
            message={t('cart.emptyBody')}
            action={
              <Button
                title={t('cart.browseMenu')}
                variant="action"
                iconRight={<ArrowRight color={colors.indigo} size={18} />}
                onPress={() => router.navigate('/menu')}
              />
            }
          />
        </View>
      ) : (
        <>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 24 }}
            refreshControl={
              user ? (
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.marigold} colors={[colors.marigold]} />
              ) : undefined
            }
          >
            {cart.lines.map((line) => (
              <Animated.View
                key={line.id}
                entering={FadeIn.duration(250)}
                exiting={FadeOutLeft.duration(220)}
                layout={LinearTransition.springify().damping(18)}
              >
                <LineCard
                  line={line}
                  onChange={(q) => cart.updateQuantity(line.id, q).catch(report)}
                  onRemove={() => cart.removeItem(line.id).catch(report)}
                />
              </Animated.View>
            ))}

            <Animated.View layout={LinearTransition.springify().damping(18)} style={styles.card}>
              <Row label={t('cart.subtotal')} value={formatNZD(cart.totals.subtotalCents)} />
              <Row label={t('cart.gst')} value={formatNZD(cart.totals.gstCents)} />
              <View style={{ height: 1, backgroundColor: c.border, marginVertical: 4 }} />
              <View style={styles.rowBetween}>
                <Text style={type.h3}>{t('cart.total')}</Text>
                <Text style={[type.h3, { fontFamily: font.display }]}>{formatNZD(cart.totals.totalCents)}</Text>
              </View>
              <Text style={type.caption}>{t('cart.gstNote')}</Text>
            </Animated.View>
          </ScrollView>

          <View style={[s.bar, { backgroundColor: c.card, borderTopColor: c.border }]}>
            <Button
              title={`${t('cart.checkout')} · ${formatNZD(cart.totals.totalCents)}`}
              variant="primary"
              size="lg"
              iconRight={<ArrowRight color={colors.white} size={20} />}
              onPress={() => router.push('/checkout')}
            />
          </View>
        </>
      )}
    </View>
  );
}

function LineCard({
  line,
  onChange,
  onRemove,
}: {
  line: CartLine;
  onChange: (quantity: number) => void;
  onRemove: () => void;
}) {
  const { styles, type, colors: c } = useTheme();
  const { t } = useT();
  const options = line.selectedOptions.map((o) => o.choiceLabel).join(' · ');
  return (
    <View style={[styles.card, { flexDirection: 'row', gap: 12, padding: 12 }]}>
      <FoodImage url={line.imageUrl} size={72} radius={14} />
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Text style={[type.h3, { flex: 1 }]} numberOfLines={2}>
            {line.name}
          </Text>
          <Text style={type.price}>{formatNZD(line.unitPriceCents * line.quantity)}</Text>
        </View>
        {options ? (
          <Text style={type.caption} numberOfLines={2}>
            {options}
          </Text>
        ) : null}
        <Text style={type.caption}>{t('cart.each', { price: formatNZD(line.unitPriceCents) })}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
          <View style={[s.stepper, { borderColor: c.border, backgroundColor: c.card }]}>
            {line.quantity > 1 ? (
              <IconButton
                icon={<Minus color={c.text} size={16} />}
                onPress={() => onChange(line.quantity - 1)}
                accessibilityLabel={t('cart.decrease', { name: line.name })}
                size={36}
                variant="ghost"
              />
            ) : (
              <IconButton
                icon={<Trash2 color={colors.achar} size={16} />}
                onPress={onRemove}
                accessibilityLabel={t('cart.remove', { name: line.name })}
                size={36}
                variant="ghost"
              />
            )}
            <Animated.Text
              key={line.quantity}
              entering={FadeIn.duration(150)}
              style={[s.qty, { color: c.text }]}
              accessibilityLabel={`Quantity ${line.quantity}`}
            >
              {line.quantity}
            </Animated.Text>
            <IconButton
              icon={<Plus color={c.text} size={16} />}
              onPress={() => onChange(line.quantity + 1)}
              disabled={line.quantity >= MAX_LINE_QTY}
              accessibilityLabel={t('cart.increase', { name: line.name })}
              size={36}
              variant="ghost"
            />
          </View>
          <View style={{ flex: 1 }} />
          {line.quantity > 1 ? (
            <IconButton
              icon={<Trash2 color={colors.achar} size={18} />}
              onPress={onRemove}
              accessibilityLabel={t('cart.remove', { name: line.name })}
              size={40}
              variant="ghost"
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const { styles, type } = useTheme();
  return (
    <View style={styles.rowBetween}>
      <Text style={type.label}>{label}</Text>
      <Text style={type.body}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.pill,
    borderWidth: 1.5,
    paddingHorizontal: 2,
  },
  qty: { fontFamily: font.bold, fontSize: 16, minWidth: 26, textAlign: 'center' },
  bar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    ...shadows.bar,
  },
});
