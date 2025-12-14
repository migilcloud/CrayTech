import { Stack } from 'expo-router';

export default function AccountLayout() {
  return (
    <Stack>
      {/* Account Info */}
      <Stack.Screen
        name="info"
        options={{
          title: 'Account Information',
          headerTintColor: '#696969',
          headerStyle: { backgroundColor: '#fff' },
        }}
      />

      {/* Password & Security */}
      <Stack.Screen
        name="password"
        options={{
          title: 'Password & Security',
          headerTintColor: '#696969',
          headerStyle: { backgroundColor: '#fff' },
        }}
      />

      {/* Email & Phone */}
      <Stack.Screen
        name="email"
        options={{
          title: 'Email & Phone Settings',
          headerTintColor: '#696969',
          headerStyle: { backgroundColor: '#fff' },
        }}
      />

      {/* Notification Logs */}
      <Stack.Screen
        name="notifLogs"
        options={{
          title: 'Notification Logs',
          headerTintColor: '#696969',
          headerStyle: { backgroundColor: '#fff' },
        }}
      />
    </Stack>
  );
}
