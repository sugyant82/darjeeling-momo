import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import * as AppleAuthentication from 'expo-apple-authentication';
import { Mail } from 'lucide-react-native';
import { devMagicLink, devSignIn, signInWithGoogle } from '@darjeeling/shared';
import { supabase } from '@/lib/supabase';
import { devPassword, integrations, MOBILE_DEV_USERS } from '@/lib/env';
import { colors, font, radii, useTheme } from '@/lib/theme';
import { useT } from '@/lib/i18n';
import { useToast } from '@/state/toast';
import { BrandLockup } from '@/components/brand';
import { Button } from '@/components/Button';
import { GoogleButton } from '@/components/GoogleButton';
import { KoruBackground } from '@/components/KoruBackground';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Banner } from '@/components/ui';

type Notice = { kind: 'error' | 'success' | 'info'; text: string };

/** Only in-app paths are accepted as a destination after signing in. */
function safeNext(next: string | undefined): string | undefined {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : undefined;
}

export default function SignInScreen() {
  const { styles, type, colors: c, mode } = useTheme();
  const { t } = useT();
  const toast = useToast();
  const params = useLocalSearchParams<{ next?: string }>();
  const next = safeNext(params.next);
  const googleReal = integrations.googleAuth.connected;
  // Sign in with Apple is iOS-only (native sheet). Hidden until Apple keys are set + flag on.
  const appleOnIos = integrations.appleAuth.available && Platform.OS === 'ios';
  const [showDev, setShowDev] = useState(!googleReal);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  // Shown inline: toasts sit behind this modal on iOS.
  const [notice, setNotice] = useState<Notice | null>(null);

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  function done() {
    toast.show(`${t('greet.kiaora')}!`, 'success');
    // Back to wherever sign-in was opened from (e.g. checkout); a fresh destination only for deep links.
    if (router.canGoBack()) router.back();
    else router.replace((next ?? '/') as never);
  }

  async function oauth(provider: 'google') {
    setBusy(provider);
    setNotice(null);
    try {
      const redirectTo = Linking.createURL('/auth/callback');
      const { url } = await signInWithGoogle(supabase, redirectTo);
      if (!url) throw new Error('No sign-in URL');
      const result = await WebBrowser.openAuthSessionAsync(url, redirectTo);
      if (result.type !== 'success') return;
      const code = new URL(result.url).searchParams.get('code');
      if (!code) throw new Error('No code');
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) throw error;
      done();
    } catch {
      setNotice({ kind: 'error', text: t('signin.oauthFailed', { provider: 'Google' }) });
    } finally {
      setBusy(null);
    }
  }

  /**
   * Native "Sign in with Apple" (iOS): the system sheet returns an identity token
   * we hand straight to Supabase — no browser round-trip. Apple only sends the
   * user's name on the FIRST sign-in, so we capture it then for their profile.
   */
  async function appleNative() {
    if (busy) return;
    setBusy('apple');
    setNotice(null);
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) throw new Error('No identity token');
      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
      });
      if (error) throw error;
      const fullName = [credential.fullName?.givenName, credential.fullName?.familyName]
        .filter(Boolean)
        .join(' ')
        .trim();
      if (fullName) await supabase.auth.updateUser({ data: { full_name: fullName } }).catch(() => {});
      done();
    } catch (e) {
      // The user tapping Cancel on the Apple sheet is not an error.
      if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return;
      setNotice({ kind: 'error', text: t('signin.oauthFailed', { provider: 'Apple' }) });
    } finally {
      setBusy(null);
    }
  }

  async function handleDevUser(userEmail: string) {
    setBusy(userEmail);
    setNotice(null);
    try {
      await devSignIn(supabase, userEmail, devPassword);
      done();
    } catch {
      setNotice({
        kind: 'error',
        text: 'Test sign-in failed. Check that EXPO_PUBLIC_DEV_PASSWORD matches the seeded accounts.',
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleMagic() {
    const address = email.trim();
    if (!address || busy) return;
    setBusy('magic');
    setNotice(null);
    try {
      const redirectTo = Linking.createURL('/auth/callback', next ? { queryParams: { next } } : undefined);
      await devMagicLink(supabase, address, redirectTo);
      setNotice({ kind: 'success', text: `Check ${address} for your sign-in link.` });
    } catch {
      setNotice({ kind: 'error', text: "Couldn't send the link. Check the address and try again." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader kicker={t('greet.kiaora')} title={t('signin.title')} modal onClose={close} />
      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
      >
        <Animated.View entering={FadeInDown.duration(400)} style={s.brand}>
          <KoruBackground tone="cream" opacity={0.06} />
          <BrandLockup variant="navy" size={46} />
          <Text style={s.brandText}>{t('signin.subtitle')}</Text>
        </Animated.View>

        {notice ? (
          <Animated.View entering={FadeIn.duration(200)}>
            <Banner kind={notice.kind}>{notice.text}</Banner>
          </Animated.View>
        ) : null}

        <GoogleButton
          title={t('signin.google')}
          loading={busy === 'google'}
          disabled={busy !== null}
          onPress={() => (googleReal ? oauth('google') : setShowDev(true))}
        />
        {appleOnIos ? (
          busy === 'apple' ? (
            // Official Apple button has no loading state; show our spinner while the token is exchanged.
            <Button title={t('signin.apple')} variant="outline" size="lg" loading disabled onPress={() => {}} />
          ) : (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={
                mode === 'dark'
                  ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                  : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
              }
              cornerRadius={28}
              style={{ height: 56, width: '100%' }}
              onPress={appleNative}
            />
          )
        ) : null}

        {showDev && !googleReal ? (
          <Animated.View entering={FadeInDown.delay(100).duration(350)} style={[styles.card, { gap: 12, padding: 18 }]}>
            <Text style={type.kicker}>Testing</Text>
            <Text style={[type.h3, { marginTop: -6 }]}>Test sign-in</Text>
            <Text style={type.caption}>
              Google sign-in isn&apos;t set up yet. Use the test customer account, or get a sign-in link by email.
            </Text>
            {MOBILE_DEV_USERS.map((u) => (
              <Button
                key={u.role}
                title={t('signin.signInAs', { label: u.label })}
                variant="outline"
                loading={busy === u.email}
                disabled={busy !== null}
                onPress={() => handleDevUser(u.email)}
              />
            ))}
            <Text style={[type.label, { marginTop: 4 }]}>{t('signin.orMagic')}</Text>
            <TextInput
              style={styles.input}
              placeholder="you@example.com"
              placeholderTextColor={c.disabled}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              returnKeyType="send"
              value={email}
              onChangeText={setEmail}
              onSubmitEditing={handleMagic}
              accessibilityLabel="Email address"
            />
            <Button
              title={t('signin.sendMagic')}
              variant="action"
              icon={<Mail color={colors.indigo} size={18} />}
              loading={busy === 'magic'}
              disabled={!email.trim() || busy !== null}
              onPress={handleMagic}
            />
          </Animated.View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  brand: {
    backgroundColor: colors.indigo,
    borderRadius: radii.xl,
    padding: 22,
    gap: 16,
    overflow: 'hidden',
    alignItems: 'center',
  },
  brandText: {
    fontFamily: font.regular,
    fontSize: 16,
    lineHeight: 22,
    color: 'rgba(251,246,236,0.85)',
    textAlign: 'center' as const,
  },
});
