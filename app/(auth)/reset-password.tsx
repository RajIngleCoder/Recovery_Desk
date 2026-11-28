import React, { useState, useEffect } from "react";
import { StyleSheet, View, Text } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen, Card, AppButton, AppTextInput } from "@/components/ui";
import { colors, spacing, typography } from "@/constants";
import { supabase } from "@/lib/supabase";
import { checkPasswordStrength } from "@/lib/validation";
import { Ionicons } from "@expo/vector-icons";

/**
 * Deep-link target for password reset.
 * Supabase sends the user here via recoverydesk://reset-password
 * after they click the email link.  By the time this screen mounts
 * the Supabase client has already exchanged the magic-link token
 * for a session (handled by onAuthStateChange PASSWORD_RECOVERY event),
 * so we simply call updateUser({ password }) to finalise the reset.
 */
export default function ResetPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token_ready?: string }>();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const strength = checkPasswordStrength(password);
  const passwordsMatch = password === confirmPassword;
  const canSubmit =
    strength.isValid && passwordsMatch && confirmPassword.length > 0;

  const handleSubmit = async () => {
    if (!canSubmit) return;

    setLoading(true);
    setErrorMessage(null);

    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        // Supabase returns this when the new password matches the old one
        if (
          error.message
            .toLowerCase()
            .includes("should be different from the old password")
        ) {
          setErrorMessage(
            "Your new password must be different from your current password."
          );
        } else {
          setErrorMessage(error.message);
        }
      } else {
        setSuccess(true);
      }
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // After successful reset, navigate back to sign-in after a short delay
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => {
        router.replace("/(auth)/sign-in" as any);
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [success, router]);

  if (success) {
    return (
      <Screen scroll>
        <Card style={styles.card}>
          <View style={styles.successIcon}>
            <Ionicons
              name="checkmark-circle"
              size={48}
              color={colors.success}
            />
          </View>
          <Text style={styles.successTitle}>Password updated!</Text>
          <Text style={styles.successSubtitle}>
            Your password has been reset successfully. Redirecting you to sign
            in…
          </Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Card style={styles.card}>
        <Text style={styles.title}>Set new password</Text>
        <Text style={styles.subtitle}>
          Create a strong new password for your Recovery Desk account.
        </Text>

        {errorMessage && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        )}

        <AppTextInput
          label="New password"
          placeholder="Enter new password"
          isPassword
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            if (errorMessage) setErrorMessage(null);
          }}
        />

        {password.length > 0 && (
          <View style={styles.criteriaContainer}>
            <Text style={styles.criteriaTitle}>Password requirements:</Text>
            {([
              { met: strength.hasMinLength, text: "At least 8 characters" },
              { met: strength.hasLetter, text: "At least one letter" },
              { met: strength.hasNumber, text: "At least one number" },
              { met: strength.hasSymbol, text: "At least one special symbol" },
            ] as const).map((item, i) => (
              <View key={i} style={styles.criteriaRow}>
                <Ionicons
                  name={item.met ? "checkmark-circle" : "ellipse-outline"}
                  size={16}
                  color={item.met ? colors.push : colors.textMuted}
                />
                <Text
                  style={[
                    styles.criteriaText,
                    item.met && styles.criteriaTextMet,
                  ]}
                >
                  {item.text}
                </Text>
              </View>
            ))}
          </View>
        )}

        <AppTextInput
          label="Confirm new password"
          placeholder="Re-enter your new password"
          isPassword
          value={confirmPassword}
          onChangeText={(text) => {
            setConfirmPassword(text);
            if (errorMessage) setErrorMessage(null);
          }}
        />

        {confirmPassword.length > 0 && (
          <View style={styles.matchRow}>
            <Ionicons
              name={
                passwordsMatch && strength.isValid
                  ? "checkmark-circle"
                  : "close-circle"
              }
              size={16}
              color={
                passwordsMatch && strength.isValid
                  ? colors.push
                  : colors.error
              }
            />
            <Text
              style={[
                styles.matchText,
                passwordsMatch && strength.isValid
                  ? styles.matchTextOk
                  : styles.matchTextBad,
              ]}
            >
              {passwordsMatch && strength.isValid
                ? "Passwords match"
                : !passwordsMatch
                ? "Passwords do not match"
                : "Complete all password requirements above"}
            </Text>
          </View>
        )}

        <AppButton
          title="Reset password"
          onPress={handleSubmit}
          loading={loading}
          disabled={!canSubmit}
          style={styles.button}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.xl,
    marginTop: spacing.xxl,
  },
  title: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: typography.sizes.sm,
    color: colors.textMuted,
    marginBottom: spacing.lg,
    marginTop: spacing.xxs,
    lineHeight: typography.sizes.sm * 1.4,
  },
  errorContainer: {
    backgroundColor: colors.errorBackground,
    borderWidth: 1,
    borderColor: colors.errorBorder,
    borderRadius: spacing.sm,
    padding: spacing.md,
    marginBottom: spacing.base,
  },
  errorText: {
    color: colors.error,
    fontSize: typography.sizes.sm,
  },
  criteriaContainer: {
    marginBottom: spacing.base,
    paddingHorizontal: spacing.xs,
  },
  criteriaTitle: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    marginBottom: spacing.xs,
    fontWeight: typography.weights.medium,
  },
  criteriaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginBottom: 4,
  },
  criteriaText: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
  },
  criteriaTextMet: {
    color: colors.push,
  },
  matchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.xxs,
    marginBottom: spacing.xs,
  },
  matchText: {
    fontSize: typography.sizes.xs,
  },
  matchTextOk: {
    color: colors.push,
  },
  matchTextBad: {
    color: colors.error,
  },
  button: {
    marginTop: spacing.md,
  },
  successIcon: {
    alignItems: "center",
    marginBottom: spacing.md,
  },
  successTitle: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
    textAlign: "center",
  },
  successSubtitle: {
    fontSize: typography.sizes.sm,
    color: colors.textMuted,
    textAlign: "center",
    marginTop: spacing.xs,
    lineHeight: typography.sizes.sm * 1.5,
  },
});
