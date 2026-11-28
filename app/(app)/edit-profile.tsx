import React, { useState } from "react";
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
import { Screen, Card, AppButton, AppTextInput } from "@/components/ui";
import { colors, radius, spacing, typography } from "@/constants";
import { useAuth } from "@/hooks/useAuth";
import { profileService } from "@/services/profileService";
import { ProfileRow } from "@/types/database";

const GOAL_OPTIONS: Array<{
  value: NonNullable<ProfileRow["goal"]>;
  label: string;
  description: string;
}> = [
  {
    value: "general",
    label: "General Wellness",
    description: "Balance daily energy, stress, and consistent sleep",
  },
  {
    value: "training",
    label: "Training & Performance",
    description: "Optimize readiness for structured workouts and recovery",
  },
  {
    value: "fitness",
    label: "Active Fitness",
    description: "Build sustainable movement and recovery habits",
  },
];

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, profile, refreshProfile } = useAuth();

  const [displayName, setDisplayName] = useState<string>(
    profile?.display_name || ""
  );
  const [goal, setGoal] = useState<NonNullable<ProfileRow["goal"]>>(
    profile?.goal || "general"
  );
  const [sleepTarget, setSleepTarget] = useState<string>(
    profile?.sleep_target_hours ? String(profile.sleep_target_hours) : "8.0"
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const handleSave = async () => {
    if (!user?.id) return;

    const trimmedName = displayName.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setErrorMessage("Please enter a display name (at least 2 characters).");
      return;
    }

    const parsedSleep = parseFloat(sleepTarget.replace(",", "."));
    if (Number.isNaN(parsedSleep) || parsedSleep < 4.0 || parsedSleep > 16.0) {
      setErrorMessage("Sleep target must be between 4.0 and 16.0 hours.");
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const result = await profileService.upsertProfile({
        id: user.id,
        display_name: trimmedName,
        goal,
        sleep_target_hours: Math.round(parsedSleep * 10) / 10,
        onboarding_completed: true,
        updated_at: new Date().toISOString(),
      });

      if (result.error) {
        setErrorMessage(result.error);
        setIsSaving(false);
        return;
      }

      await refreshProfile();
      router.back();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to update profile."
      );
      setIsSaving(false);
    }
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
            accessibilityLabel="Cancel editing profile"
          >
            <Text style={styles.closeText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.navTitle}>Edit Profile</Text>
          <View style={styles.navPlaceholder} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {errorMessage && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          )}

          <Card style={styles.formCard}>
            <AppTextInput
              label="Display Name"
              placeholder="Your name"
              value={displayName}
              onChangeText={(text) => {
                setDisplayName(text);
                if (errorMessage) setErrorMessage(null);
              }}
              maxLength={60}
              autoCapitalize="words"
            />

            <View style={styles.sectionBlock}>
              <Text style={styles.fieldLabel}>Primary Recovery Goal</Text>
              <View style={styles.goalsList}>
                {GOAL_OPTIONS.map((option) => {
                  const selected = goal === option.value;
                  return (
                    <TouchableOpacity
                      key={option.value}
                      onPress={() => setGoal(option.value)}
                      style={[
                        styles.goalCard,
                        selected && styles.goalCardSelected,
                      ]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                    >
                      <Text
                        style={[
                          styles.goalLabel,
                          selected && styles.goalLabelSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                      <Text style={styles.goalDescription}>
                        {option.description}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <AppTextInput
              label="Daily Sleep Target (hours)"
              placeholder="8.0"
              keyboardType="decimal-pad"
              value={sleepTarget}
              onChangeText={(text) => {
                setSleepTarget(text);
                if (errorMessage) setErrorMessage(null);
              }}
            />
            <Text style={styles.helperText}>Recommended range: 4.0 to 16.0 hours</Text>

            <AppButton
              title="Save Changes"
              onPress={handleSave}
              loading={isSaving}
              disabled={isSaving}
              style={styles.saveButton}
            />
          </Card>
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
  sectionBlock: {
    marginBottom: spacing.base,
  },
  fieldLabel: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  goalsList: {
    gap: spacing.xs,
  },
  goalCard: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  goalCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  goalLabel: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  goalLabelSelected: {
    color: colors.primary,
  },
  goalDescription: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  helperText: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    marginTop: -spacing.xs,
    marginBottom: spacing.md,
  },
  saveButton: {
    marginTop: spacing.md,
  },
});
