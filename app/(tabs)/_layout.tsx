// Bottom tab navigator — mirrors BottomNavigationMenu.kt.
// Uses Apple glass (BlurView) background and Ionicons. Labels shown per Figma.
import { Tabs } from 'expo-router';
import { BlurView } from 'expo-blur';
import { Platform, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { light } from '../../src/ui/theme';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

function tabIcon(focused: boolean, name: IoniconsName, focusedName: IoniconsName) {
  return (
    <Ionicons
      name={focused ? focusedName : name}
      size={24}
      color={focused ? light.primary : light.onSurfaceVariant}
    />
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarActiveTintColor: light.primary,
        tabBarInactiveTintColor: light.onSurfaceVariant,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '500', marginBottom: 2 },
        tabBarStyle: styles.tabBar,
        tabBarBackground: () =>
          Platform.OS === 'ios' ? (
            <BlurView tint="systemChromeMaterial" intensity={80} style={StyleSheet.absoluteFill} />
          ) : null,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => tabIcon(focused, 'home-outline', 'home'),
        }}
      />
      <Tabs.Screen
        name="associations"
        options={{
          title: 'Clubs',
          tabBarIcon: ({ focused }) => tabIcon(focused, 'people-outline', 'people'),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: 'Calendar',
          tabBarIcon: ({ focused }) => tabIcon(focused, 'calendar-outline', 'calendar'),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ focused }) => tabIcon(focused, 'settings-outline', 'settings'),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    borderTopWidth: 0,
    backgroundColor: Platform.OS === 'ios' ? 'transparent' : 'rgba(248,249,252,0.97)',
    elevation: 0,
  },
});
