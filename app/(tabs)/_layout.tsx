import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, Text, Image, StyleSheet } from 'react-native';


function LogoWithTitle({ title }: { title: string }) {
  return (
    <View style={styles.headerContainer}>
      <Image source={require('@/assets/images/CrayTech.png')} style={styles.logo} resizeMode="contain" />
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#FF6347',
        tabBarInactiveTintColor: '#999',
        tabBarShowLabel: true,
        tabBarIconStyle: {
          justifyContent: 'center',
          alignItems: 'center',
        },
        tabBarStyle: {
          backgroundColor: '#fff',
          height: 70 + insets.bottom,
          paddingBottom: insets.bottom || 10,
          paddingTop: 5,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          elevation: 8,
        },
        headerStyle: {
          backgroundColor: '#fff', // White header background
        },
        headerTitleStyle: {
          color: '#000', // Dark title text
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          tabBarLabel: 'Dashboard',
          headerTitle: () => <LogoWithTitle title="Dashboard" />,
          tabBarIcon: ({ color }) => <Ionicons name="home" color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="guide"
        options={{
          tabBarLabel: 'Guide',
          headerTitle: () => <LogoWithTitle title="Guide" />,
          tabBarIcon: ({ color }) => <Ionicons name="book" color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="about"
        options={{
          tabBarLabel: 'About',
          headerTitle: () => <LogoWithTitle title="About" />,
          tabBarIcon: ({ color }) => <Ionicons name="information-circle" color={color} size={24} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarLabel: 'Settings',
          headerTitle: () => <LogoWithTitle title="Settings" />,
          tabBarIcon: ({ color }) => <Ionicons name="settings" color={color} size={24} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 50,
    height: 50,
    marginRight: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#696969',
  },
});
