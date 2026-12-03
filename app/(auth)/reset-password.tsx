import React, { useState, useEffect } from "react";
import { StyleSheet, View, Text, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen, Card, AppButton, AppTextInput, LoadingState } from "@/components/ui";
import { PasswordStrengthChecklist } from "@/components/auth/PasswordStrengthChecklist";
import { colors, spacing, typography } from "@/constants";
import { checkPasswordStrength } from "@/lib/validation";
import { authService } from "@/services/authService";
import { useAuth } from "@/features/auth/AuthContext";

/**
 * Deep-link target for password reset.
 * Supabase redirects here via recoverydesk://reset-password after
 * verifying the email link. AuthProvider locks routing here until the
 * user sets a new password or explicitly cancels and signs out.
 */
export default function ResetPasswordScreen() {
  const router = useRouter();
  const {
    session,
    isVerifyingRecovery,
    recoveryError,
    clearRecoveryError,
    completePasswordRecovery,
    signOut,
  } = useAuth();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const strength = checkPasswordStrength(password);
  const passwordsMatch = password === confirmPassword;
  const canSubmit =
    Boolean(session) && strength.isValid && passwordsMatch && confirmPassword.length > 0;

  const handleSubmit = async () => {
    if (!canSubmit) return;

    setLoading(true);
    setErrorMessage(null);

    const res = await authService.updatePassword(password);
    if (res.error) {
      setErrorMessage(res.error);
    } else {
      setSuccess(true);
    }
    setLoading(false);
  };

  const handleCancelReset = async () => {
    clearRecoveryError();
    await signOut();
    router.replace("/(auth)/sign-in" as any);
  };

  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(async () => {
      await completePasswordRecovery();
      router.replace("/(auth)/sign-in" as any);
    }, 2200);
    return () => clearTimeout(timer);
  }, [success, completePasswordRecovery, router]);

  if (isVerifyingRecovery) {
    return (
      <LoadingState
        message="Verifying reset link..."
        style={{ backgroundColor: colors.background }}
      />
    );
  }

  if (!success && (recoveryError || !session)) {
    return (
      <Screen scroll>
        <Card style={styles.card}>
          <Text style={styles.title}>Reset link unavailable</Text>
          <Text style={styles.subtitle}>
            {recoveryError ||
              "This password reset link is missing, invalid, or has expired. Please request a new reset email."}
          </Text>
          <AppButton
            title="Request new reset link"
            onPress={() => {
              clearRecoveryError();
              router.replace("/(auth)/forgot-password" as any);
            }}
            style={styles.button}
          />
          <TouchableOpacity
            onPress={handleCancelReset}
            style={styles.backLink}
            accessibilityRole="button"
          >
            <Text style={styles.backLinkText}>Back to sign in</Text>
          </TouchableOpacity>
        </Card>
      </Screen>
    );
  }

  if (success) {
    return (
      <Screen scroll>
        <Card style={styles.card}>
          <View style={styles.successIcon}>
            <Ionicons name="checkmark-circle" size={48} color={colors.success} />
          </View>
          <Text style={styles.successTitle}>Password updated!</Text>
          <Text style={styles.successSubtitle}>
            Your password has been reset successfully. Redirecting you to sign in…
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

        <PasswordStrengthChecklist
          password={password}
          confirmPassword={confirmPassword}
          strength={strength}
        />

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

        <AppButton
          title="Reset password"
          onPress={handleSubmit}
          loading={loading}
          disabled={!canSubmit}
          style={styles.button}
        />

        <TouchableOpacity
          onPress={handleCancelReset}
          disabled={loading}
          style={styles.backLink}
          accessibilityRole="button"
        >
          <Text style={styles.backLinkText}>Cancel & Return to Sign In</Text>
        </TouchableOpacity>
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
  backLink: {
    alignItems: "center",
    marginTop: spacing.base,
    paddingVertical: spacing.xs,
  },
  backLinkText: {
    color: colors.primary,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
  },
});
