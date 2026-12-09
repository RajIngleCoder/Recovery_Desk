import React, { useState } from "react";
import { StyleSheet, View, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Card, AppButton } from "@/components/ui";
import { colors, radius, spacing, typography } from "@/constants";
import {
  computeSnoozeTriggerDate,
  formatReminderTime,
} from "@/domain/notifications/morningSchedule";
import { notificationService } from "@/services/notifications";

interface CheckInSnoozeCardProps {
  userId?: string | null;
  todayDate: string;
  skippedDate: string | null;
  snoozeAt: number | null;
  onUpdated: () => void;
}

/**
 * Calm, user-initiated follow-up reminder card shown on the Today tab only when:
 * - Today's check-in has not been logged yet
 * - The user arrived from a morning notification tap and backed out without saving
 * - A 2-hour follow-up still fits comfortably before 9:00 PM
 */
export function CheckInSnoozeCard({
  userId,
  todayDate,
  skippedDate,
  snoozeAt,
  onUpdated,
}: CheckInSnoozeCardProps) {
  const [isBusy, setIsBusy] = useState(false);

  const hasActiveSnooze = Boolean(snoozeAt && snoozeAt > Date.now());
  const snoozePreview = computeSnoozeTriggerDate(new Date(), 2);
  const canOfferSnooze = skippedDate === todayDate && snoozePreview !== null;

  if (!hasActiveSnooze && !canOfferSnooze) {
    return null;
  }

  if (hasActiveSnooze && snoozeAt) {
    const targetDate = new Date(snoozeAt);
    const label = formatReminderTime(targetDate.getHours(), targetDate.getMinutes());

    return (
      <Card variant="muted" style={styles.activeCard}>
        <View style={styles.activeRow}>
          <View style={styles.activeLeft}>
            <Ionicons name="time-outline" size={16} color={colors.primary} />
            <Text style={styles.activeText}>
              Follow-up reminder set for {label} today
            </Text>
          </View>
          <TouchableOpacity
            onPress={async () => {
              setIsBusy(true);
              try {
                await notificationService.cancelSameDaySnooze(userId);
                onUpdated();
              } finally {
                setIsBusy(false);
              }
            }}
            disabled={isBusy}
            accessibilityRole="button"
          >
            <Text style={styles.cancelLink}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </Card>
    );
  }

  const previewLabel = snoozePreview
    ? formatReminderTime(snoozePreview.getHours(), snoozePreview.getMinutes())
    : "";

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconCircle}>
          <Ionicons name="time-outline" size={16} color={colors.primary} />
        </View>
        <View style={styles.textBlock}>
          <Text style={styles.title}>Need a bit more time?</Text>
          <Text style={styles.body}>
            Want a one-time follow-up reminder at {previewLabel} today once your sleep
            and HRV numbers are ready?
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        <AppButton
          title="Remind me in 2 hours"
          onPress={async () => {
            setIsBusy(true);
            try {
              await notificationService.scheduleSameDaySnooze(userId);
              onUpdated();
            } finally {
              setIsBusy(false);
            }
          }}
          loading={isBusy}
          disabled={isBusy}
          style={styles.primaryBtn}
        />
        <TouchableOpacity
          onPress={async () => {
            setIsBusy(true);
            try {
              await notificationService.clearSkippedAndSnooze();
              onUpdated();
            } finally {
              setIsBusy(false);
            }
          }}
          disabled={isBusy}
          style={styles.dismissBtn}
          accessibilityRole="button"
        >
          <Text style={styles.dismissText}>Tomorrow morning is fine</Text>
        </TouchableOpacity>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.base,
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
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
  actions: {
    gap: spacing.xs,
  },
  primaryBtn: {
    width: "100%",
  },
  dismissBtn: {
    alignItems: "center",
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  dismissText: {
    fontSize: typography.sizes.xs,
    color: colors.textMuted,
    fontWeight: typography.weights.medium,
  },
  activeCard: {
    padding: spacing.md,
    marginBottom: spacing.xl,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  activeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  activeLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    flex: 1,
  },
  activeText: {
    fontSize: typography.sizes.xs,
    color: colors.textPrimary,
    fontWeight: typography.weights.medium,
    flexShrink: 1,
  },
  cancelLink: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
});
