import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { router, useScrollToTop } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import { ChevronRight, LogOut, RotateCcw, Trash2, UserRound } from 'lucide-react-native';
import {
  deleteAccount,
  fetchMenu,
  fetchOrder,
  formatNZD,
  profileInputSchema,
  TIME_ZONE,
  updateProfile,
} from '@darjeeling/shared';
import type { OrderSummary, ProfileRow, SelectedOption } from '@darjeeling/shared/types';
import { supabase } from '@/lib/supabase';
import { colors, font, radii, tint, useTheme } from '@/lib/theme';
import { useT } from '@/lib/i18n';
import { useOrderHistory } from '@/hooks/queries';
import { useAuth } from '@/state/auth';
import { useCart } from '@/state/cart';
import { useToast } from '@/state/toast';
import { Button } from '@/components/Button';
import { PressableScale } from '@/components/PressableScale';
import { PrefsSettings } from '@/components/PrefsSettings';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Banner, EmptyState, Loading, SectionTitle, StatusBadge } from '@/components/ui';

const dateFormat = new Intl.DateTimeFormat('en-NZ', {
  timeZone: TIME_ZONE,
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

export default function AccountScreen() {
  const { styles } = useTheme();
  const { t } = useT();
  const { user, loading, profile } = useAuth();
  const firstName = profile?.name?.trim().split(/\s+/)[0];

  return (
    <View style={styles.screen}>
      <ScreenHeader kicker={t('greet.kiaora')} title={firstName ? `Kia ora, ${firstName}` : t('account.title')} />
      {loading ? (
        <Loading />
      ) : !user ? (
        <View style={{ padding: 16 }}>
          <EmptyState
            art={<AvatarEmpty />}
            title={t('account.notSignedIn')}
            message={t('account.notSignedInBody')}
            action={<Button title={t('acct.signIn')} variant="primary" onPress={() => router.push('/signin')} />}
          />
        </View>
      ) : (
        <SignedIn user={user} profile={profile} />
      )}
    </View>
  );
}

function AvatarEmpty() {
  const { colors: c } = useTheme();
  return (
    <View style={s.avatarEmpty}>
      <UserRound color={c.muted} size={30} />
    </View>
  );
}

function SignedIn({ user, profile }: { user: User; profile: ProfileRow | null }) {
  const { t } = useT();
  const { colors: c } = useTheme();
  const { refreshProfile, signOut } = useAuth();
  const toast = useToast();
  const cart = useCart();
  const queryClient = useQueryClient();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  const orders = useOrderHistory(user.id);
  const [refreshing, setRefreshing] = useState(false);
  const [reordering, setReordering] = useState<string | null>(null);

  async function onRefresh() {
    setRefreshing(true);
    await Promise.allSettled([orders.refetch(), refreshProfile()]);
    setRefreshing(false);
  }

  async function reorder(summary: OrderSummary) {
    setReordering(summary.id);
    try {
      const [order, menu] = await Promise.all([
        fetchOrder(supabase, summary.id),
        queryClient.fetchQuery({ queryKey: ['menu'], queryFn: () => fetchMenu(supabase), staleTime: 60_000 }),
      ]);
      if (!order) throw new Error('Order not found');
      const items = menu.flatMap((c) => c.items);
      let added = 0;
      for (const line of order.items) {
        const item = line.menu_item_id ? items.find((m) => m.id === line.menu_item_id) : undefined;
        if (!item || !item.is_available) continue;
        const choices = new Map(item.options.flatMap((o) => o.choices.map((c) => [c.id, c] as const)));
        const selected: SelectedOption[] = line.selected_options.flatMap((o) => {
          const choice = choices.get(o.choiceId);
          return choice ? [{ ...o, choiceLabel: choice.label, priceDeltaCents: choice.price_delta_cents }] : [];
        });
        await cart.addItem(item, selected, line.quantity);
        added += 1;
      }
      if (added === 0) {
        toast.show(t('account.reorderError'), 'error');
      } else {
        toast.show(t('account.reordered'), 'success');
        router.navigate('/cart');
      }
    } catch {
      toast.show(t('account.reorderError'), 'error');
    } finally {
      setReordering(null);
    }
  }

  async function doSignOut() {
    await signOut().catch(() => {});
    toast.show(t('acct.signedOut'), 'info');
    router.replace('/');
  }

  function confirmDelete() {
    Alert.alert(t('account.deleteAccount'), t('account.deleteConfirm'), [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteAccount(supabase);
            await signOut().catch(() => {});
            toast.show(t('account.deleted'), 'success');
            router.replace('/');
          } catch {
            toast.show(t('account.deleteError'), 'error');
          }
        },
      },
    ]);
  }

  return (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      automaticallyAdjustKeyboardInsets
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.marigold} colors={[colors.marigold]} />
      }
    >
      <ProfileCard user={user} profile={profile} />

      <SectionTitle kicker={t('nav.preferences')} title={t('account.appearance')} />
      <PrefsSettings />

      <SectionTitle kicker={t('acct.ordersKicker')} title={t('account.history')} />
      {orders.isLoading ? (
        <Loading label={t('acct.loadingOrders')} style={{ paddingVertical: 24 }} />
      ) : orders.isError ? (
        <Banner kind="error">{t('acct.ordersError')}</Banner>
      ) : !orders.data || orders.data.length === 0 ? (
        <EmptyState
          title={t('account.noOrders')}
          message={t('acct.noOrdersBody')}
          action={<Button title={t('acct.browseMenu')} variant="action" onPress={() => router.navigate('/menu')} />}
        />
      ) : (
        orders.data.map((o, i) => (
          <Animated.View key={o.id} entering={FadeInDown.delay(Math.min(i, 5) * 50).duration(350)}>
            <OrderRow order={o} reordering={reordering === o.id} disabled={reordering !== null} onReorder={() => reorder(o)} />
          </Animated.View>
        ))
      )}

      <View style={{ gap: 10, marginTop: 8 }}>
        <Button title={t('account.signOut')} variant="outline" icon={<LogOut color={c.text} size={18} />} onPress={doSignOut} />
        <Button
          title={t('account.deleteAccount')}
          variant="ghost"
          icon={<Trash2 color={colors.achar} size={18} />}
          onPress={confirmDelete}
          style={{ opacity: 0.9 }}
        />
      </View>
    </ScrollView>
  );
}

function ProfileCard({ user, profile }: { user: User; profile: ProfileRow | null }) {
  const { styles, type, colors: c } = useTheme();
  const { t } = useT();
  const { refreshProfile } = useAuth();
  const toast = useToast();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const edited = useRef(false);

  useEffect(() => {
    if (edited.current) return;
    setName(profile?.name ?? '');
    setPhone(profile?.phone ?? '');
  }, [profile?.name, profile?.phone]);

  const changed = name.trim() !== (profile?.name ?? '').trim() || phone.trim() !== (profile?.phone ?? '').trim();
  const initials = (name || user.email || '?')
    .trim()
    .split(/[\s@.]+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  async function save() {
    setError(null);
    const parsed = profileInputSchema.safeParse({ name, phone });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.path[0] === 'phone' ? t('acct.phoneInvalid') : t('acct.nameInvalid'));
      return;
    }
    setSaving(true);
    try {
      await updateProfile(supabase, user.id, parsed.data);
      edited.current = false;
      await refreshProfile();
      toast.show(t('account.saved'), 'success');
    } catch {
      setError(t('account.saveError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.card, { gap: 14, padding: 18 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={s.avatar}>
          <Text style={s.avatarText}>{initials || '?'}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={type.h3} numberOfLines={1}>
            {profile?.name || t('acct.profileFallback')}
          </Text>
          <Text style={type.caption} numberOfLines={1}>
            {user.email}
          </Text>
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={type.label}>{t('account.name')}</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={(v) => {
            edited.current = true;
            setName(v);
          }}
          placeholder={t('acct.namePlaceholder')}
          placeholderTextColor={c.disabled}
          autoComplete="name"
          textContentType="name"
          maxLength={80}
          accessibilityLabel={t('account.name')}
        />
      </View>
      <View style={{ gap: 6 }}>
        <Text style={type.label}>{t('account.phone')}</Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={(v) => {
            edited.current = true;
            setPhone(v);
          }}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          placeholder="021 123 4567"
          placeholderTextColor={c.disabled}
          maxLength={20}
          accessibilityLabel={t('account.phone')}
        />
        <Text style={type.caption}>{t('acct.phoneHint')}</Text>
      </View>
      {error ? (
        <Animated.View entering={FadeIn.duration(200)}>
          <Banner kind="error">{error}</Banner>
        </Animated.View>
      ) : null}
      <Button title={t('acct.saveDetails')} variant="primary" loading={saving} disabled={!changed || saving} onPress={save} />
    </View>
  );
}

function OrderRow({
  order,
  reordering,
  disabled,
  onReorder,
}: {
  order: OrderSummary;
  reordering: boolean;
  disabled: boolean;
  onReorder: () => void;
}) {
  const { styles, type, colors: c } = useTheme();
  const { t } = useT();
  const unpaid = !order.paid_at && order.status !== 'cancelled';
  return (
    <PressableScale
      onPress={() => router.push(`/order/${order.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`Order ${order.number}, ${order.item_count} items, ${formatNZD(order.total_cents)}`}
      style={[styles.card, { padding: 16, gap: 10 }]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.h3, { fontFamily: font.display }]}>{order.number}</Text>
          <Text style={type.caption}>
            {dateFormat.format(new Date(order.created_at))} · {t('account.itemsCount', { n: order.item_count })} ·{' '}
            {formatNZD(order.total_cents)}
          </Text>
        </View>
        <ChevronRight color={c.muted} size={20} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        {unpaid ? (
          <View style={s.unpaid}>
            <Text style={s.unpaidText}>{t('acct.unpaid')}</Text>
          </View>
        ) : (
          <StatusBadge status={order.status} />
        )}
        {!unpaid ? (
          <Button
            title={t('account.reorder')}
            variant="soft"
            size="sm"
            icon={<RotateCcw color={c.text} size={15} />}
            loading={reordering}
            disabled={disabled}
            onPress={onReorder}
          />
        ) : null}
      </View>
    </PressableScale>
  );
}

const s = StyleSheet.create({
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.marigold,
  },
  avatarText: { fontFamily: font.display, fontSize: 20, color: colors.indigo },
  avatarEmpty: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tint.indigoFaint,
  },
  unpaid: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: '#FCEFD6',
  },
  unpaidText: { fontFamily: font.bold, fontSize: 13, color: colors.indigo },
});
