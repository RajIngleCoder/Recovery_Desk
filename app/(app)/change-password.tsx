import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen, Card, AppButton, AppTextInput } from "@/components/ui";
import { PasswordStrengthChecklist } from "@/components/auth/PasswordStrengthChecklist";
import { colors, radius, spacing, typography } from "@/constants";
import { useAuth } from "@/hooks/useAuth";
import { checkPasswordStrength } from "@/lib/validation";
import { authService } from "@/services/authService";

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  const strength = checkPasswordStrength(newPassword);
  const passwordsMatch = newPassword === confirmPassword;
  const canSubmit =
    !isSaving &&
    currentPassword.length > 0 &&
    strength.isValid &&
    passwordsMatch &&
    confirmPassword.length > 0;

  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => {
      router.back();
    }, 1600);
    return () => clearTimeout(timer);
  }, [success, router]);

  const handleSave = async () => {
    if (!canSubmit || !user?.email) return;

    setIsSaving(true);
    setErrorMessage(null);

    const res = await authService.changePassword(
      user.email,
      currentPassword,
      newPassword
    );

    if (res.error) {
      setErrorMessage(res.error);
      setIsSaving(false);
      return;
    }

    setIsSaving(false);
    setSuccess(true);
  };

  const handleForgotInstead = async () => {
    await signOut();
    router.replace("/(auth)/forgot-password" as any);
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.navBar}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.closeButton}
            accessibilityRole="button"
            accessibilityLabel="Cancel changing password"
          >
            <Text style={styles.closeText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.navTitle}>Change Password</Text>
          <View style={styles.navPlaceholder} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {success ? (
            <Card style={styles.formCard}>
              <View style={styles.successIcon}>
                <Ionicons name="checkmark-circle" size={48} color={colors.success} />
              </View>
              <Text style={styles.successTitle}>Password changed</Text>
              <Text style={styles.successSubtitle}>
                Your account password has been updated.
              </Text>
            </Card>
          ) : (
            <>
              {errorMessage && (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              )}

              <Card style={styles.formCard}>
                <AppTextInput
                  label="Current Password"
                  placeholder="Enter your current password"
                  isPassword
                  value={currentPassword}
                  onChangeText={(text) => {
                    setCurrentPassword(text);
                    if (errorMessage) setErrorMessage(null);
                  }}
                />

                <AppTextInput
                  label="New Password"
                  placeholder="Enter a strong new password"
                  isPassword
                  value={newPassword}
                  onChangeText={(text) => {
                    setNewPassword(text);
                    if (errorMessage) setErrorMessage(null);
                  }}
                />

                <PasswordStrengthChecklist
                  password={newPassword}
                  confirmPassword={confirmPassword}
                  strength={strength}
                />

                <AppTextInput
                  label="Confirm New Password"
                  placeholder="Re-enter your new password"
                  isPassword
                  value={confirmPassword}
                  onChangeText={(text) => {
                    setConfirmPassword(text);
                    if (errorMessage) setErrorMessage(null);
                  }}
                />

                <AppButton
                  title="Update Password"
                  onPress={handleSave}
                  loading={isSaving}
                  disabled={!canSubmit}
                  style={styles.saveButton}
                />

                <TouchableOpacity
                  onPress={handleForgotInstead}
                  disabled={isSaving}
                  style={styles.forgotLink}
                  accessibilityRole="button"
                >
                  <Text style={styles.forgotLinkText}>
                    Forgot current password? Reset via email
                  </Text>
                </TouchableOpacity>
              </Card>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
  },
  navBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.sm,
    marginBottom: spacing.xs,
  },
  closeButton: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xxs,
    minHeight: 44,
    justifyContent: "center",
  },
  closeText: {
    color: colors.primary,
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.medium,
  },
  navTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
  },
  navPlaceholder: {
    width: 48,
  },
  scrollContent: {
    paddingBottom: spacing.xxxl,
  },
  errorBanner: {
    backgroundColor: colors.errorBackground,
    borderWidth: 1,
    borderColor: colors.errorBorder,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: {
    color: colors.error,
    fontSize: typography.sizes.sm,
  },
  formCard: {
    padding: spacing.xl,
  },
  saveButton: {
    marginTop: spacing.md,
  },
  forgotLink: {
    alignItems: "center",
    marginTop: spacing.base,
    paddingVertical: spacing.xs,
  },
  forgotLinkText: {
    color: colors.primary,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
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
  },
});
