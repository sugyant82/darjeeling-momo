import { Tabs } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { useT } from '@/lib/i18n';
import { TabBar } from '@/components/TabBar';

/** Each tab screen renders its own branded header (they differ: hero, kickers, greetings). */
export default function TabsLayout() {
  const { colors: c } = useTheme();
  const { t } = useT();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'shift',
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('nav.home') }} />
      <Tabs.Screen name="menu" options={{ title: t('nav.menu') }} />
      <Tabs.Screen name="cart" options={{ title: t('footer.cart') }} />
      <Tabs.Screen name="account" options={{ title: t('footer.account') }} />
    </Tabs>
  );
}
