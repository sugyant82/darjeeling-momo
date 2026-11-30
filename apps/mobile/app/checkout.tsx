import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  InputAccessoryView,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalendarClock, Lock, MapPin, Phone, Zap, type LucideIcon } from 'lucide-react-native';
import {
  confirmMockPayment,
  createOrderInputSchema,
  createPayment,
  fetchProfile,
  formatNZD,
  formatSlotTime,
  type CreatePaymentResponse,
  type FunctionError,
} from '@darjeeling/shared';
import type { CartLine } from '@darjeeling/shared/types';
import { supabase } from '@/lib/supabase';
import { payWithStripe } from '@/lib/stripe-pay';
import { colors, font, radii, shadows, tint, useTheme } from '@/lib/theme';
import { useT, useVenue, type MsgKey } from '@/lib/i18n';
import { haptics } from '@/lib/haptics';
import { useAvailableSlots } from '@/hooks/queries';
import { useAuth } from '@/state/auth';
import { useCart } from '@/state/cart';
import { useToast } from '@/state/toast';
import { Button } from '@/components/Button';
import { Banner, EmptyState, ErrorState, LoadingScreen } from '@/components/ui';

const DONE_ACCESSORY = 'checkout-done';
type PickupMode = 'asap' | 'scheduled';

/** The dictionary key for each order validation error. */
function friendlyIssueKey(path: PropertyKey | undefined): MsgKey {
  switch (path) {
    case 'phone':
      return 'checkout.phoneIssue';
    case 'items':
      return 'checkout.nothingBody';
    case 'notes':
      return 'checkout.notesIssue';
    case 'pickupSlotIso':
      return 'checkout.chooseTimeError';
    default:
      return 'checkout.checkDetails';
  }
}

export default function CheckoutScreen() {
  const { styles } = useTheme();
  const { t } = useT();
  const { user, loading: authLoading } = useAuth();
  const cart = useCart();
  const slots = useAvailableSlots();

  if (authLoading || cart.loading) return <LoadingScreen label={t('checkout.ready')} />;

  if (!user) {
    return (
      <View style={[styles.screen, { padding: 16 }]}>
        <EmptyState
          title={t('signin.title')}
          message={t('signin.subtitle')}
          action={<Button title={t('acct.signIn')} variant="primary" onPress={() => router.push('/signin')} />}
        />
      </View>
    );
  }
  if (cart.lines.length === 0) {
    return (
      <View style={[styles.screen, { padding: 16 }]}>
        <EmptyState
          title={t('checkout.nothingTitle')}
          message={t('checkout.nothingBody')}
          action={<Button title={t('cart.browseMenu')} variant="action" onPress={() => router.navigate('/menu')} />}
        />
      </View>
    );
  }
  if (slots.isLoading) return <LoadingScreen label={t('checkout.checkingTimes')} />;
  if (slots.isError || !slots.data) {
    return (
      <View style={[styles.screen, { padding: 16 }]}>
        <ErrorState message={t('checkout.loadTimesError')} onRetry={() => slots.refetch()} />
      </View>
    );
  }
  return <CheckoutForm userId={user.id} slotData={slots.data} />;
}

type SlotData = NonNullable<ReturnType<typeof useAvailableSlots>['data']>;

function CheckoutForm({ userId, slotData }: { userId: string; slotData: SlotData }) {
  const { styles, type, colors: c, mode } = useTheme();
  const { t } = useT();
  const { user } = useAuth();
  const email = user?.email ?? '';
  const { noun: venue, nounCap: venueCap } = useVenue();
  const dark = mode === 'dark';
  const insets = useSafeAreaInsets();
  const cart = useCart();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [mode_, setMode] = useState<PickupMode>('asap');
  const [slotIso, setSlotIso] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [payment, setPayment] = useState<CreatePaymentResponse | null>(null);
  const snapshot = useRef<CartLine[]>([]);

  useEffect(() => {
    let active = true;
    fetchProfile(supabase, userId)
      .then((p) => {
        if (active && p?.phone) setPhone((prev) => prev || (p.phone ?? ''));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId]);

  const availableSlots = slotData.slots.filter((s) => !s.full);
  const open = slotData.open;
  const canOrder = open && availableSlots.length > 0;
  const chosenSlot = availableSlots.some((s) => s.startIso === slotIso) ? slotIso : '';
  const firstSlot = availableSlots[0]?.startIso;

  const blockedReason = !open
    ? t('checkout.closedNow', { venue })
    : availableSlots.length === 0
      ? t('checkout.allFull')
      : !phone.trim()
        ? t('checkout.addPhone')
        : !email
          ? t('checkout.emailRequired')
          : mode_ === 'scheduled' && !chosenSlot
            ? t('checkout.chooseTimeError')
            : null;

  function finish(orderId: string) {
    setPayment(null);
    router.replace(`/order/${orderId}`);
    haptics.success();
    void cart.clear().catch(() => {});
    void queryClient.invalidateQueries({ queryKey: ['order-history'] });
    void queryClient.invalidateQueries({ queryKey: ['slots'] });
  }

  async function submit() {
    Keyboard.dismiss();
    setFormError(null);
    const pickup =
      mode_ === 'asap'
        ? { pickupSlotIso: firstSlot ?? null, pickupAsap: true }
        : { pickupSlotIso: chosenSlot || null, pickupAsap: false };
    if (mode_ === 'scheduled' && !chosenSlot) {
      setFormError(t('checkout.chooseTimeError'));
      haptics.error();
      return;
    }
    const parsed = createOrderInputSchema.safeParse({
      items: cart.lines.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity, selectedOptions: l.selectedOptions })),
      ...pickup,
      locationId: slotData.schedule?.id ?? null,
      phone,
      notes,
    });
    if (!parsed.success) {
      setFormError(t(friendlyIssueKey(parsed.error.issues[0]?.path[0])));
      haptics.error();
      return;
    }

    snapshot.current = cart.lines;
    setSubmitting(true);
    try {
      const res = await createPayment(supabase, parsed.data);
      if (res.provider === 'stripe') {
        const result = await payWithStripe(res.clientSecret, res.publishableKey);
        if (result.ok) finish(res.orderId);
        else {
          await cart.restore(snapshot.current).catch(() => {});
          setFormError(result.error ?? t('checkout.payFailed'));
        }
      } else {
        setPayment(res);
      }
    } catch (err) {
      const e = err as FunctionError;
      setFormError(e.message || t('checkout.couldNotStart'));
      haptics.error();
      if (e.soldOut) {
        void queryClient.invalidateQueries({ queryKey: ['menu'] });
        void cart.reload().catch(() => {});
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function abandon(orderId: string, message: string, kind: 'info' | 'error') {
    setPayment(null);
    await confirmMockPayment(supabase, orderId, 'decline').catch(() => {});
    await cart.restore(snapshot.current).catch(() => {});
    toast.show(message, kind);
  }

  const selectedSlotBg = dark ? 'rgba(232,163,61,0.14)' : tint.selected;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
      >
        {!open || availableSlots.length === 0 ? (
          <Banner kind="warn">{!open ? t('checkout.pausedBanner', { venue }) : t('checkout.allFull')}</Banner>
        ) : null}

        <Section title={t('checkout.pickup')} Icon={MapPin}>
          <View style={{ gap: 2 }}>
            <Text style={type.bodyBold}>{slotData.schedule?.place ?? venueCap}</Text>
            {slotData.schedule?.address ? <Text style={type.caption}>{slotData.schedule.address}</Text> : null}
          </View>
          <Segmented value={mode_} onChange={setMode} disabled={!canOrder} />
          {mode_ === 'asap' ? (
            <Text style={type.label}>
              {firstSlot ? t('checkout.readyAround', { time: formatSlotTime(firstSlot) }) : t('checkout.noTimesNow')}
            </Text>
          ) : (
            <Animated.View entering={FadeIn.duration(200)} style={s.slotGrid}>
              {availableSlots.map((slot) => {
                const selected = chosenSlot === slot.startIso;
                return (
                  <Pressable
                    key={slot.startIso}
                    onPress={() => {
                      haptics.select();
                      setSlotIso(slot.startIso);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={formatSlotTime(slot.startIso)}
                    style={[
                      s.slot,
                      { borderColor: c.border, backgroundColor: c.card },
                      selected && { borderColor: colors.marigold, backgroundColor: selectedSlotBg },
                    ]}
                  >
                    <Text style={[s.slotText, { color: selected ? colors.indigo : c.muted }]}>{formatSlotTime(slot.startIso)}</Text>
                  </Pressable>
                );
              })}
            </Animated.View>
          )}
        </Section>

        <Section title={t('checkout.contact')} Icon={Phone}>
          <Field label={t('checkout.phone')}>
            <TextInput
              style={styles.input}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              value={phone}
              onChangeText={setPhone}
              placeholder="021 123 4567"
              placeholderTextColor={c.disabled}
              maxLength={20}
              inputAccessoryViewID={DONE_ACCESSORY}
              accessibilityLabel={t('checkout.phone')}
            />
          </Field>
          {email ? (
            <Text style={[type.caption, { marginTop: -4 }]}>{t('checkout.receiptTo', { email })}</Text>
          ) : null}
          <Field label={t('checkout.notesOptional')} hint={`${notes.length}/500`}>
            <TextInput
              style={[styles.input, { minHeight: 90, paddingTop: 12, textAlignVertical: 'top' }]}
              multiline
              value={notes}
              onChangeText={setNotes}
              placeholder={t('checkout.notesPlaceholder')}
              placeholderTextColor={c.disabled}
              maxLength={500}
              inputAccessoryViewID={DONE_ACCESSORY}
              accessibilityLabel={t('checkout.notes')}
            />
          </Field>
        </Section>

        <Section title={t('checkout.yourOrder')} Icon={Zap}>
          {cart.lines.map((l) => (
            <View key={l.id} style={{ flexDirection: 'row', gap: 10 }}>
              <Text style={[type.body, { flex: 1 }]}>
                <Text style={type.bodyBold}>{l.quantity} × </Text>
                {l.name}
                {l.selectedOptions.length > 0 ? (
                  <Text style={type.caption}> · {l.selectedOptions.map((o) => o.choiceLabel).join(', ')}</Text>
                ) : null}
              </Text>
              <Text style={type.body}>{formatNZD(l.unitPriceCents * l.quantity)}</Text>
            </View>
          ))}
          <View style={{ height: 1, backgroundColor: c.border, marginVertical: 4 }} />
          <View style={styles.rowBetween}>
            <Text style={type.label}>{t('cart.gst')}</Text>
            <Text style={type.body}>{formatNZD(cart.totals.gstCents)}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={type.h3}>{t('cart.total')}</Text>
            <Text style={[type.h3, { fontFamily: font.display }]}>{formatNZD(cart.totals.totalCents)}</Text>
          </View>
        </Section>
      </ScrollView>

      <View style={[s.bar, { backgroundColor: c.card, borderTopColor: c.border, paddingBottom: Math.max(insets.bottom, 16) }]}>
        {formError ? (
          <Animated.View entering={FadeIn.duration(200)}>
            <Banner kind="error">{formError}</Banner>
          </Animated.View>
        ) : blockedReason ? (
          <Text style={[type.label, { textAlign: 'center' }]}>{blockedReason}</Text>
        ) : null}
        <Button
          title={t('checkout.pay', { price: formatNZD(cart.totals.totalCents) })}
          variant="primary"
          size="lg"
          icon={<Lock color={colors.white} size={18} />}
          loading={submitting}
          disabled={Boolean(blockedReason) || submitting}
          onPress={submit}
        />
      </View>

      {Platform.OS === 'ios' ? (
        <InputAccessoryView nativeID={DONE_ACCESSORY}>
          <View style={[s.accessory, { backgroundColor: dark ? '#1B2233' : '#F1EADB', borderTopColor: c.border }]}>
            <Button title={t('checkout.done')} variant="ghost" size="sm" onPress={Keyboard.dismiss} />
          </View>
        </InputAccessoryView>
      ) : null}

      {payment?.provider === 'mock' ? (
        <MockPaymentSheet
          payment={payment}
          onPaid={() => finish(payment.orderId)}
          onDeclined={() => abandon(payment.orderId, t('checkout.paymentDeclined'), 'error')}
          onCancel={() => abandon(payment.orderId, t('checkout.paymentCancelled'), 'info')}
        />
      ) : null}
    </View>
  );
}

function Section({ title, Icon, children }: { title: string; Icon: LucideIcon; children: ReactNode }) {
  const { styles, type } = useTheme();
  return (
    <View style={[styles.card, { gap: 12, padding: 18 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={s.sectionIcon}>
          <Icon color={colors.marigold} size={18} />
        </View>
        <Text style={type.h2} accessibilityRole="header">
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const { styles, type } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.rowBetween}>
        <Text style={type.label}>{label}</Text>
        {hint ? <Text style={type.caption}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

/** ASAP / Schedule toggle with a sliding thumb. */
function Segmented({
  value,
  onChange,
  disabled,
}: {
  value: PickupMode;
  onChange: (mode: PickupMode) => void;
  disabled?: boolean;
}) {
  const { colors: c, mode } = useTheme();
  const { t } = useT();
  const dark = mode === 'dark';
  const [width, setWidth] = useState(0);
  const x = useSharedValue(value === 'asap' ? 0 : 1);
  useEffect(() => {
    x.value = withSpring(value === 'asap' ? 0 : 1, { damping: 18, stiffness: 220 });
  }, [value, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * (width / 2) }] }));
  const options: { key: PickupMode; label: string; Icon: LucideIcon }[] = [
    { key: 'asap', label: t('checkout.asap'), Icon: Zap },
    { key: 'scheduled', label: t('checkout.schedule'), Icon: CalendarClock },
  ];
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[s.segTrack, { backgroundColor: dark ? 'rgba(255,255,255,0.06)' : tint.indigoFaint }, disabled && { opacity: 0.5 }]}
      accessibilityRole="radiogroup"
    >
      {width ? <Animated.View style={[s.segThumb, { width: width / 2 - 4, backgroundColor: c.card }, thumb]} /> : null}
      {options.map(({ key, label, Icon }) => {
        const selected = value === key;
        return (
          <Pressable
            key={key}
            disabled={disabled}
            onPress={() => {
              haptics.select();
              onChange(key);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled }}
            style={s.segOption}
          >
            <Icon color={selected ? colors.indigo : c.muted} size={16} />
            <Text style={[s.segText, { color: selected ? colors.indigo : c.muted }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The test-mode payment sheet. Errors show inside it (a toast would be hidden behind the modal). */
function MockPaymentSheet({
  payment,
  onPaid,
  onDeclined,
  onCancel,
}: {
  payment: CreatePaymentResponse;
  onPaid: () => void;
  onDeclined: () => void;
  onCancel: () => void;
}) {
  const { type, colors: c } = useTheme();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState<'pay' | 'decline' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    setBusy('pay');
    setError(null);
    try {
      const res = await confirmMockPayment(supabase, payment.orderId, 'pay');
      if (res.paid) onPaid();
      else setError(t('checkout.payDeclined'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('checkout.payError'));
      haptics.error();
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => { if (!busy) onCancel(); }}>
      <View style={s.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => !busy && onCancel()}
          accessibilityRole="button"
          accessibilityLabel={t('checkout.cancel')}
        />
        <Animated.View
          entering={SlideInDown.springify().damping(20).stiffness(180)}
          style={[s.sheet, { backgroundColor: c.bg, paddingBottom: Math.max(insets.bottom, 20) }]}
        >
          <View style={[s.handle, { backgroundColor: c.border }]} />
          <Banner kind="warn">Test payment - no real money. Uses the same server path as Stripe.</Banner>
          <View style={{ alignItems: 'center', gap: 2, marginVertical: 6 }}>
            <Text style={type.label}>{t('checkout.orderNum', { number: payment.orderNumber })}</Text>
            <Text style={[type.display, { fontSize: 40, lineHeight: 46 }]}>{formatNZD(payment.amountCents)}</Text>
          </View>
          {error ? <Banner kind="error">{error}</Banner> : null}
          <Button
            title={t('checkout.pay', { price: formatNZD(payment.amountCents) })}
            variant="success"
            size="lg"
            loading={busy === 'pay'}
            disabled={busy !== null}
            haptic={false}
            onPress={pay}
          />
          <Button
            title={t('checkout.decline')}
            variant="danger"
            loading={busy === 'decline'}
            disabled={busy !== null}
            onPress={() => {
              setBusy('decline');
              onDeclined();
            }}
          />
          <Button title={t('checkout.cancel')} variant="ghost" disabled={busy !== null} onPress={onCancel} />
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  sectionIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.indigo,
  },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    minWidth: 88,
    alignItems: 'center',
  },
  slotText: { fontFamily: font.bold, fontSize: 14 },
  segTrack: { flexDirection: 'row', padding: 4, borderRadius: radii.pill },
  segThumb: { position: 'absolute', top: 4, left: 4, bottom: 4, borderRadius: radii.pill, ...shadows.card },
  segOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
  },
  segText: { fontFamily: font.bold, fontSize: 15 },
  bar: { paddingHorizontal: 16, paddingTop: 12, gap: 10, borderTopWidth: 1, ...shadows.bar },
  accessory: { alignItems: 'flex-end', paddingHorizontal: 8, paddingVertical: 4, borderTopWidth: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(31,42,68,0.55)' },
  sheet: {
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    gap: 12,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, marginBottom: 6 },
});
