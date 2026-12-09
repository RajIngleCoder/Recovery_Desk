import React from "react";
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableWithoutFeedback,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "@/constants";
import { AppButton } from "./AppButton";

export interface NotificationPermissionModalProps {
  visible: boolean;
  reminderTimeLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const PROMISE_ROWS: Array<{
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  title: string;
  description: string;
}> = [
  {
    icon: "sunny-outline",
    color: colors.primary,
    title: "Context-aware morning check-in",
    description: "Tailored to your baseline progress and yesterday's recovery status.",
  },
  {
    icon: "checkmark-done-outline",
    color: colors.push,
    title: "Skips automatically if you log early",
    description: "Checked in before your reminder? Today's alert cancels itself.",
  },
  {
    icon: "pause-circle-outline",
    color: colors.textSecondary,
    title: "Auto-pauses after 3 quiet days",
    description: "Never nags or clutters your lock screen if you take a break.",
  },
];

/**
 * Editorial First-Light Dawn pre-permission primer shown before triggering
 * the native OS notification permission prompt.
 */
export function NotificationPermissionModal({
  visible,
  reminderTimeLabel = "7:30 AM",
  loading = false,
  onConfirm,
  onCancel,
}: NotificationPermissionModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <TouchableWithoutFeedback onPress={onCancel}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={styles.dialogCard}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>GENTLE MORNING BRIEF</Text>
              </View>

              <View style={styles.iconCircle}>
                <Ionicons
                  name="notifications-outline"
                  size={28}
                  color={colors.primary}
                />
              </View>

              <Text style={styles.title}>Stay consistent in 30 seconds</Text>
              <Text style={styles.subtitle}>
                Get one calm nudge at {reminderTimeLabel} so you never lose track of
                your personal 14-day baseline.
              </Text>

              <View style={styles.promisesCard}>
                {PROMISE_ROWS.map((row, idx) => (
                  <View
                    key={row.title}
                    style={[
                      styles.promiseRow,
                      idx === PROMISE_ROWS.length - 1 && styles.promiseRowLast,
                    ]}
                  >
                    <View style={styles.promiseIconBox}>
                      <Ionicons name={row.icon} size={17} color={row.color} />
                    </View>
                    <View style={styles.promiseTextBlock}>
                      <Text style={styles.promiseTitle}>{row.title}</Text>
                      <Text style={styles.promiseDesc}>{row.description}</Text>
                    </View>
                  </View>
                ))}
              </View>

              <View style={styles.buttonStack}>
                <AppButton
                  title="Allow Morning Reminders"
                  variant="primary"
                  onPress={onConfirm}
                  loading={loading}
                  disabled={loading}
                  style={styles.actionButton}
                />
                <AppButton
                  title="Not Now"
                  variant="outline"
                  onPress={onCancel}
                  disabled={loading}
                  style={styles.actionButton}
                />
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(31, 41, 51, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
  },
  dialogCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 8,
  },
  badge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    marginBottom: spacing.md,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: typography.weights.bold,
    color: colors.primary,
    letterSpacing: 0.9,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  title: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
    textAlign: "center",
    marginBottom: spacing.xs,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: typography.sizes.sm,
    color: colors.textSecondary,
    textAlign: "center",
    lineHeight: typography.sizes.sm * 1.45,
    marginBottom: spacing.lg,
  },
  promisesCard: {
    width: "100%",
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  promiseRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  promiseRowLast: {
    marginBottom: 0,
  },
  promiseIconBox: {
    width: 24,
    alignItems: "center",
    paddingTop: 2,
  },
  promiseTextBlock: {
    flex: 1,
  },
  promiseTitle: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
    marginBottom: 1,
  },
  promiseDesc: {
    fontSize: 11,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  buttonStack: {
    width: "100%",
    gap: spacing.sm,
  },
  actionButton: {
    width: "100%",
  },
});
