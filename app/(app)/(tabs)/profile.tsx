import React, { useState, useCallback } from "react";
import { StyleSheet, View, Text, Switch, TouchableOpacity, Linking } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import {
  Screen,
  Card,
  AppButton,
  ConfirmModal,
  NotificationPermissionModal,
} from "@/components/ui";
import { MorningReminderTimeModal } from "@/components/profile/MorningReminderTimeModal";
import { colors, radius, spacing, typography } from "@/constants";
import { useAuth } from "@/hooks/useAuth";
import { profileService } from "@/services/profileService";
import {
  notificationService,
  MorningNotificationPreferences,
} from "@/services/notifications";
import { formatReminderTime } from "@/domain/notifications/morningSchedule";
import { useDemoMode } from "@/features/demo/DemoContext";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, signOut } = useAuth();
  const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notifPrefs, setNotifPrefs] = useState<MorningNotificationPreferences>({
    enabled: false,
    hour: 7,
    minute: 30,
    promptDismissed: false,
    autoPaused: false,
    pauseTriggerAt: null,
    skippedDate: null,
    snoozeAt: null,
  });
  const [isUpdatingNotif, setIsUpdatingNotif] = useState<boolean>(false);
  const [showTimeModal, setShowTimeModal] = useState<boolean>(false);
  const [showPrePermModal, setShowPrePermModal] = useState<boolean>(false);
  const [showNotifPermModal, setShowNotifPermModal] = useState<boolean>(false);
  const { isDemoMode, toggleDemoMode, demoProfile, demoScenario, setDemoScenario } = useDemoMode();

  const loadNotificationPrefs = useCallback(async () => {
    const prefs = await notificationService.getPreferences();
    setNotifPrefs(prefs);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadNotificationPrefs();
    }, [loadNotificationPrefs])
  );

  const performEnableReminder = async () => {
    setIsUpdatingNotif(true);
    try {
      const res = await notificationService.enableMorningReminders({
        userId: user?.id,
      });
      setShowPrePermModal(false);
      if (!res.granted) {
        setShowNotifPermModal(true);
        return;
      }
      await loadNotificationPrefs();
    } finally {
      setIsUpdatingNotif(false);
    }
  };

  const handleToggleReminder = async (nextValue: boolean) => {
    if (isUpdatingNotif) return;
    setIsUpdatingNotif(true);
    try {
      if (nextValue) {
        const perm = await notificationService.getPermissionStatus();
        if (perm.granted) {
          await performEnableReminder();
          return;
        }
        if (!perm.canAskAgain) {
          setShowNotifPermModal(true);
          return;
        }
        setShowPrePermModal(true);
        return;
      } else {
        await notificationService.disableMorningReminders();
      }
      await loadNotificationPrefs();
    } finally {
      setIsUpdatingNotif(false);
    }
  };

  const handleSaveReminderTime = async (hour: number, minute: number) => {
    setShowTimeModal(false);
    setIsUpdatingNotif(true);
    try {
      await notificationService.updateReminderTime(hour, minute, {
        userId: user?.id,
      });
      await loadNotificationPrefs();
    } finally {
      setIsUpdatingNotif(false);
    }
  };

  const isDemoActive = Boolean(__DEV__ && isDemoMode);
  const displayEmail = isDemoActive ? demoProfile.email : (user?.email || "Not set");
  const displayName = isDemoActive ? demoProfile.displayName : (profile?.display_name || "Athlete");
  const displayGoal = isDemoActive
    ? demoProfile.goal
    : profile?.goal
    ? profile.goal.charAt(0).toUpperCase() + profile.goal.slice(1)
    : "General";
  const displaySleep = isDemoActive
    ? demoProfile.sleepTarget
    : profile?.sleep_target_hours
    ? `${profile.sleep_target_hours}h`
    : "8.0h";

  const handleDeleteAccount = () => {
    setDeleteError(null);
    setShowDeleteModal(true);
  };

  const handleConfirmDeleteAccount = async () => {
    setIsDeletingAccount(true);
    setDeleteError(null);
    try {
      const res = await profileService.deleteAccount();
      if (res.error) {
        setDeleteError(res.error);
        setIsDeletingAccount(false);
        return;
      }
      setShowDeleteModal(false);
      await signOut();
    } catch (err: any) {
      setDeleteError(err?.message || "Failed to complete account deletion.");
      setIsDeletingAccount(false);
    }
  };

  return (
    <Screen scroll edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Profile & Settings</Text>
        <Text style={styles.subtitle}>Account preferences and wellness guidelines</Text>
      </View>

      <Card style={styles.sectionCard}>
        <View style={styles.accountHeaderRow}>
          <Text style={styles.sectionTitleNoMargin}>Account</Text>
          {!isDemoActive && (
            <TouchableOpacity
              onPress={() => router.push("/(app)/edit-profile")}
              style={styles.editButton}
              accessibilityRole="button"
              accessibilityLabel="Edit profile settings"
            >
              <Ionicons name="create-outline" size={16} color={colors.primary} />
              <Text style={styles.editButtonText}>Edit</Text>
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Email</Text>
          <Text style={styles.value}>{displayEmail}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Name</Text>
          <Text style={styles.value}>{displayName}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Goal</Text>
          <Text style={styles.value}>{displayGoal}</Text>
        </View>
        <View style={[styles.row, isDemoActive && styles.noBorder]}>
          <Text style={styles.label}>Sleep Target</Text>
          <Text style={styles.value}>{displaySleep}</Text>
        </View>
        {!isDemoActive && (
          <TouchableOpacity
            style={[styles.legalRow, styles.noBorder]}
            onPress={() => router.push("/(app)/change-password")}
            accessibilityRole="button"
            accessibilityLabel="Change account password"
          >
            <View style={styles.legalLabelRow}>
              <Ionicons name="lock-closed-outline" size={18} color={colors.textSecondary} />
              <Text style={styles.legalLabel}>Change Password</Text>
            </View>
            <Ionicons name="chevron-forward-outline" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </Card>
      {!isDemoActive && (
        <Card style={styles.sectionCard}>
          <View style={styles.demoModeHeader}>
            <View style={styles.demoModeTitleRow}>
              <Ionicons name="notifications-outline" size={16} color={colors.primary} />
              <Text style={styles.sectionTitleNoMargin}>Morning Reminders</Text>
            </View>
            <Switch
              value={notifPrefs.enabled && !notifPrefs.autoPaused}
              onValueChange={handleToggleReminder}
              disabled={isUpdatingNotif}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.surface}
            />
          </View>

          <Text style={styles.demoModeDescription}>
            {notifPrefs.autoPaused
              ? "Paused automatically after 3 missed mornings to keep your lock screen clear."
              : notifPrefs.enabled
              ? `Daily check-in prompt at ${formatReminderTime(notifPrefs.hour, notifPrefs.minute)}. Skips automatically if you log early.`
              : "Gentle daily reminder so you stay consistent with your morning check-ins."}
          </Text>

          {notifPrefs.autoPaused && (
            <TouchableOpacity
              onPress={() => handleToggleReminder(true)}
              style={styles.resumeBanner}
              accessibilityRole="button"
              accessibilityLabel="Resume morning reminders"
            >
              <Text style={styles.resumeText}>Paused after 3 missed days — Tap to resume</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.legalRow, styles.noBorder, styles.reminderTimeRow]}
            onPress={() => setShowTimeModal(true)}
            accessibilityRole="button"
            accessibilityLabel="Change morning reminder time"
          >
            <View style={styles.legalLabelRow}>
              <Ionicons name="time-outline" size={18} color={colors.textSecondary} />
              <Text style={styles.legalLabel}>Reminder Time</Text>
            </View>
            <View style={styles.timeValueRow}>
              <Text style={styles.timeValueText}>
                {formatReminderTime(notifPrefs.hour, notifPrefs.minute)}
              </Text>
              <Ionicons name="chevron-forward-outline" size={16} color={colors.textMuted} />
            </View>
          </TouchableOpacity>
        </Card>
      )}

      {__DEV__ && (
        <Card style={styles.sectionCard}>
          <View style={styles.demoModeHeader}>
            <View style={styles.demoModeTitleRow}>
              <Ionicons name="camera-outline" size={16} color={colors.primary} />
              <Text style={styles.sectionTitleNoMargin}>Marketing Screenshot Mode</Text>
          </View>
          <Switch
            value={isDemoMode}
            onValueChange={toggleDemoMode}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.surface}
          />
        </View>
        <Text style={styles.demoModeDescription}>
          Masks personal email and name with clean marketing defaults (Alex Morgan • alex@example.com) for App Store and promotional screenshots.
        </Text>
        {isDemoMode && (
          <View style={styles.demoControlsContainer}>
            <View style={styles.demoActiveBadge}>
              <Text style={styles.demoActiveText}>● DEMO PERSONA ACTIVE (ALEX MORGAN)</Text>
            </View>

            <View style={styles.scenarioSelector}>
              <Text style={styles.scenarioLabel}>QUICK-SWITCH SCREENSHOT SCENARIO</Text>
              <View style={styles.scenarioRow}>
                {(["push", "moderate", "recover"] as const).map((sc) => {
                  const isSelected = demoScenario === sc;
                  const label =
                    sc === "push"
                      ? "PUSH (98)"
                      : sc === "moderate"
                      ? "MODERATE (78)"
                      : "RECOVER (42)";
                  const scColor =
                    sc === "push"
                      ? colors.push
                      : sc === "moderate"
                      ? colors.moderate
                      : colors.recover;
                  const scBg =
                    sc === "push"
                      ? colors.pushBackground
                      : sc === "moderate"
                      ? colors.moderateBackground
                      : colors.recoverBackground;

                  return (
                    <TouchableOpacity
                      key={sc}
                      onPress={() => setDemoScenario(sc)}
                      style={[
                        styles.scenarioBtn,
                        isSelected && {
                          borderColor: scColor,
                          backgroundColor: scBg,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Set ${label} scenario`}
                    >
                      <Text
                        style={[
                          styles.scenarioBtnText,
                          isSelected && {
                            color: scColor,
                            fontWeight: typography.weights.bold,
                          },
                        ]}
                      >
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={styles.scenarioHint}>
                Active: {demoScenario.toUpperCase()} — Today tab will display this clean scenario.
              </Text>
            </View>
          </View>
        )}
      </Card>
      )}

      <Card variant="muted" style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Data Connections</Text>
        <Text style={styles.comingSoonText}>
          Direct integrations with Apple Health, Health Connect, WHOOP, and Oura are planned for post-MVP releases.
        </Text>
        <View style={styles.badgeContainer}>
          <Text style={styles.comingSoonBadge}>COMING LATER</Text>
        </View>
      </Card>

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Legal & Support</Text>

        <TouchableOpacity
          style={styles.legalRow}
          onPress={() => Linking.openURL("https://recovery-desk-10d85.web.app/privacy")}
          accessibilityRole="link"
          accessibilityLabel="Open Privacy Policy"
        >
          <View style={styles.legalLabelRow}>
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.textSecondary} />
            <Text style={styles.legalLabel}>Privacy Policy</Text>
          </View>
          <Ionicons name="open-outline" size={16} color={colors.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.legalRow}
          onPress={() => Linking.openURL("https://recovery-desk-10d85.web.app/terms")}
          accessibilityRole="link"
          accessibilityLabel="Open Terms and Conditions"
        >
          <View style={styles.legalLabelRow}>
            <Ionicons name="document-text-outline" size={18} color={colors.textSecondary} />
            <Text style={styles.legalLabel}>Terms & Conditions</Text>
          </View>
          <Ionicons name="open-outline" size={16} color={colors.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.legalRow}
          onPress={() => Linking.openURL("https://recovery-desk-10d85.web.app/support")}
          accessibilityRole="link"
          accessibilityLabel="Open Support Center"
        >
          <View style={styles.legalLabelRow}>
            <Ionicons name="help-circle-outline" size={18} color={colors.textSecondary} />
            <Text style={styles.legalLabel}>Support & Help Center</Text>
          </View>
          <Ionicons name="open-outline" size={16} color={colors.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.legalRow, styles.noBorder]}
          onPress={handleDeleteAccount}
          accessibilityRole="button"
          accessibilityLabel="Delete Account and Data"
        >
          <View style={styles.legalLabelRow}>
            <Ionicons name="trash-outline" size={18} color={colors.error} />
            <Text style={[styles.legalLabel, { color: colors.error }]}>Delete Account & Data</Text>
          </View>
          <Ionicons name="chevron-forward-outline" size={16} color={colors.error} />
        </TouchableOpacity>
      </Card>

      <Card variant="muted" style={styles.sectionCard}>
        <Text style={styles.disclaimerTitle}>Wellness Disclaimer</Text>
        <Text style={styles.disclaimerText}>
          Recovery Desk provides general wellness information based on the data you enter. It is not medical advice and does not diagnose or treat health conditions. If you have health concerns, consult a qualified healthcare professional.
        </Text>
      </Card>

      <View style={styles.versionContainer}>
        <Text style={styles.versionText}>Recovery Desk MVP v1.0.0</Text>
      </View>

      <AppButton
        title="Sign out"
        variant="danger"
        onPress={signOut}
        style={styles.signOutButton}
      />

      <ConfirmModal
        visible={showDeleteModal}
        title="Delete Account & Data"
        message="Are you sure you want to permanently delete your Recovery Desk account and all associated health metrics, baselines, and logs? This action is permanent and cannot be undone."
        confirmText="Delete My Account"
        cancelText="Cancel"
        confirmVariant="danger"
        iconName="trash-outline"
        loading={isDeletingAccount}
        onConfirm={handleConfirmDeleteAccount}
        onCancel={() => setShowDeleteModal(false)}
      />

      <MorningReminderTimeModal
        visible={showTimeModal}
        initialHour={notifPrefs.hour}
        initialMinute={notifPrefs.minute}
        onSave={handleSaveReminderTime}
        onCancel={() => setShowTimeModal(false)}
      />

      <NotificationPermissionModal
        visible={showPrePermModal}
        reminderTimeLabel={formatReminderTime(notifPrefs.hour, notifPrefs.minute)}
        loading={isUpdatingNotif}
        onConfirm={performEnableReminder}
        onCancel={() => setShowPrePermModal(false)}
      />

      <ConfirmModal
        visible={showNotifPermModal}
        title="Notifications Disabled"
        message="Enable notifications for Recovery Desk in your device settings to receive daily morning check-in reminders."
        confirmText="Open Settings"
        cancelText="Cancel"
        iconName="notifications-off-outline"
        onConfirm={() => {
          setShowNotifPermModal(false);
          void Linking.openSettings();
        }}
        onCancel={() => setShowNotifPermModal(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    marginVertical: spacing.lg,
  },
  title: {
    fontSize: typography.sizes.xxl,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: typography.sizes.sm,
    color: colors.textSecondary,
    marginTop: spacing.xxs,
  },
  demoModeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  demoModeTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sectionTitleNoMargin: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
  },
  demoModeDescription: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    lineHeight: 18,
    marginTop: spacing.xxs,
  },
  demoControlsContainer: {
    marginTop: spacing.md,
  },
  scenarioSelector: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  scenarioLabel: {
    fontSize: 10,
    fontWeight: typography.weights.bold,
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: spacing.xs,
  },
  scenarioRow: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  scenarioBtn: {
    flex: 1,
    paddingVertical: spacing.xs,
    paddingHorizontal: 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 36,
  },
  scenarioBtnText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: typography.weights.medium,
  },
  scenarioHint: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: spacing.xs,
    fontStyle: "italic",
  },
  demoActiveBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(43, 138, 62, 0.1)",
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 4,
    marginTop: spacing.sm,
  },
  demoActiveText: {
    fontSize: 10,
    fontWeight: typography.weights.bold,
    color: colors.push,
    letterSpacing: 0.5,
  },
  accountHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  editButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.xs,
    paddingVertical: 4,
  },
  editButtonText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.primary,
  },
  sectionCard: {
    padding: spacing.base,
    marginBottom: spacing.base,
  },
  sectionTitle: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  noBorder: {
    borderBottomWidth: 0,
  },
  label: {
    fontSize: typography.sizes.sm,
    color: colors.textSecondary,
  },
  value: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.textPrimary,
  },
  comingSoonText: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    lineHeight: typography.sizes.xs * typography.lineHeights.relaxed,
    marginBottom: spacing.sm,
  },
  badgeContainer: {
    alignSelf: "flex-start",
  },
  comingSoonBadge: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.textMuted,
    backgroundColor: colors.surfaceElevated,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: spacing.xs,
    overflow: "hidden",
  },
  disclaimerTitle: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.textMuted,
    marginBottom: spacing.xxs,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  disclaimerText: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    lineHeight: typography.sizes.xs * typography.lineHeights.relaxed,
  },
  versionContainer: {
    alignItems: "center",
    marginVertical: spacing.base,
  },
  versionText: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
  },
  legalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  legalLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  legalLabel: {
    fontSize: typography.sizes.sm,
    color: colors.textPrimary,
    fontWeight: typography.weights.medium,
  },
  signOutButton: {
    marginBottom: spacing.xxl,
  },
  reminderTimeRow: {
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  timeValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  timeValueText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.primary,
  },
  resumeBanner: {
    marginTop: spacing.sm,
    backgroundColor: colors.moderateBackground,
    borderWidth: 1,
    borderColor: colors.moderateBorder,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  resumeText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.moderate,
  },
});
