import { Link } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AuthScreen } from '@/components/auth-screen';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/context/session';
import { errorMessage } from '@/lib/error-message';

export default function SignInScreen() {
  const { signIn } = useSession();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit() {
    if (!identifier.trim() || !password) {
      setError('Enter your email or mobile number and password.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      // On success the root layout's guard swaps this screen for the app.
      await signIn(identifier.trim(), password);
    } catch (e) {
      setError(errorMessage(e));
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen title="Welcome back" subtitle="Sign in with your email or mobile number.">
      <TextField
        label="Email or mobile number"
        value={identifier}
        onChangeText={setIdentifier}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        keyboardType="email-address"
        textContentType="username"
        returnKeyType="next"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={onSubmit}
      />

      <ErrorText>{error}</ErrorText>

      <Button title="Sign in" onPress={onSubmit} loading={submitting} />

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: Spacing.one }}>
        <ThemedText type="small" themeColor="textSecondary">
          New here?
        </ThemedText>
        <Link href="/sign-up">
          <ThemedText type="linkPrimary">Create an account</ThemedText>
        </Link>
      </View>
    </AuthScreen>
  );
}
