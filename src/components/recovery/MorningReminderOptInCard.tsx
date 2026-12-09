import React, { useState } from "react";
import { StyleSheet, View, Text, TouchableOpacity, Linking } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Card, AppButton, ConfirmModal, NotificationPermissionModal } from "@/components/ui";
import { colors, radius, spacing, typography } from "@/constants";
import { notificationService } from "@/services/notifications";
import { RecoveryStatusType } from "@/types/database";

interface MorningReminderOptInCardProps {
  userId?: string | null;
  totalCheckInsCount: number;
  latestStatus?: RecoveryStatusType | null;
  onEnabled: () => void;
  onDismissed: () => void;
}

/**
 * Calm, non-intrusive opt-in card rendered on Today only after a user logs a check-in,
 * asking permission at the right moment instead of on cold app launch.
 */
export function MorningReminderOptInCard({
  userId,
  totalCheckInsCount,
  latestStatus,
  onEnabled,
  onDismissed,
}: MorningReminderOptInCardProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [showPrePermModal, setShowPrePermModal] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);

  const performEnableReminders = async () => {
    setIsLoading(true);
    try {
      const result = await notificationService.enableMorningReminders({
        userId,
        hasLoggedToday: true,
        totalCheckInsCount,
        latestStatus,
      });

      setShowPrePermModal(false);
      if (result.granted) {
        onEnabled();
      } else {
        setShowPermissionModal(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleTurnOn = async () => {
    setIsLoading(true);
    try {
      const perm = await notificationService.getPermissionStatus();
      if (perm.granted) {
        await performEnableReminders();
      } else if (!perm.canAskAgain) {
        setShowPermissionModal(true);
      } else {
        setShowPrePermModal(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDismiss = async () => {
    await notificationService.dismissOptInPrompt();
    onDismissed();
  };

  return (
    <>
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.iconCircle}>
            <Ionicons name="notifications-outline" size={16} color={colors.primary} />
          </View>
          <View style={styles.textBlock}>
            <Text style={styles.title}>Morning check-in reminder</Text>
            <Text style={styles.body}>
              Want a gentle 7:30 AM reminder so you don't miss tomorrow's baseline?
            </Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <AppButton
            title="Turn on 7:30 AM reminder"
            onPress={handleTurnOn}
            loading={isLoading}
            disabled={isLoading}
            style={styles.enableButton}
          />
          <TouchableOpacity
            onPress={handleDismiss}
            disabled={isLoading}
            style={styles.dismissButton}
            accessibilityRole="button"
            accessibilityLabel="Dismiss reminder prompt"
          >
            <Text style={styles.dismissText}>Not now</Text>
          </TouchableOpacity>
        </View>
      </Card>

      <NotificationPermissionModal
        visible={showPrePermModal}
        reminderTimeLabel="7:30 AM"
        loading={isLoading}
        onConfirm={performEnableReminders}
        onCancel={() => setShowPrePermModal(false)}
      />

      <ConfirmModal
        visible={showPermissionModal}
        title="Notifications Disabled"
        message="Notification permissions are turned off for Recovery Desk. Enable notifications in your device settings to receive morning reminders."
        confirmText="Open Settings"
        cancelText="Not Now"
        iconName="notifications-off-outline"
        onConfirm={() => {
          setShowPermissionModal(false);
          void Linking.openSettings();
        }}
        onCancel={() => setShowPermissionModal(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.base,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  iconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  textBlock: {
    flex: 1,
  },
  title: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  body: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  actionsRow: {
    gap: spacing.xs,
  },
  enableButton: {
    width: "100%",
  },
  dismissButton: {
    alignItems: "center",
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  dismissText: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    fontWeight: typography.weights.medium,
  },
});
