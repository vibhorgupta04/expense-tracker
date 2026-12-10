import { Stack } from 'expo-router';

// Deep links to a group still get a back button to the tabs.
export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="group/new" options={{ title: 'New group' }} />
      <Stack.Screen name="group/[id]" options={{ title: 'Group' }} />
    </Stack>
  );
}
