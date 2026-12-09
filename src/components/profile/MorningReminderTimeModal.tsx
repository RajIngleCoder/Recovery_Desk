import React, { useState, useEffect } from "react";
import {
  Modal,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Pressable,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, typography } from "@/constants";
import { AppButton } from "@/components/ui";
import { formatReminderTime } from "@/domain/notifications/morningSchedule";

interface MorningReminderTimeModalProps {
  visible: boolean;
  initialHour: number;
  initialMinute: number;
  onSave: (hour: number, minute: number) => void;
  onCancel: () => void;
}

const PRESET_TIMES = [
  { label: "6:00 AM", hour: 6, minute: 0 },
  { label: "6:30 AM", hour: 6, minute: 30 },
  { label: "7:00 AM", hour: 7, minute: 0 },
  { label: "7:30 AM", hour: 7, minute: 30 },
  { label: "8:00 AM", hour: 8, minute: 0 },
  { label: "8:30 AM", hour: 8, minute: 30 },
  { label: "9:00 AM", hour: 9, minute: 0 },
];

export function MorningReminderTimeModal({
  visible,
  initialHour,
  initialMinute,
  onSave,
  onCancel,
}: MorningReminderTimeModalProps) {
  const [hour, setHour] = useState(initialHour);
  const [minute, setMinute] = useState(initialMinute);

  useEffect(() => {
    if (visible) {
      setHour(initialHour);
      setMinute(initialMinute);
    }
  }, [visible, initialHour, initialMinute]);

  const adjustHour = (delta: number) => {
    setHour((prev) => (prev + delta + 24) % 24);
  };

  const adjustMinute = (delta: number) => {
    setMinute((prev) => (prev + delta + 60) % 60);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable style={styles.overlay} onPress={onCancel}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>Morning Reminder Time</Text>
          <Text style={styles.subtitle}>
            Choose when you normally check your recovery numbers
          </Text>

          {/* Current Selected Time + Steppers */}
          <View style={styles.stepperBox}>
            <View style={styles.stepperCol}>
              <Text style={styles.stepperLabel}>HOUR</Text>
              <View style={styles.stepperControls}>
                <TouchableOpacity
                  onPress={() => adjustHour(-1)}
                  style={styles.stepBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease hour"
                >
                  <Ionicons name="remove" size={18} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.stepValue}>
                  {String(hour % 12 === 0 ? 12 : hour % 12)}
                </Text>
                <TouchableOpacity
                  onPress={() => adjustHour(1)}
                  style={styles.stepBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Increase hour"
                >
                  <Ionicons name="add" size={18} color={colors.textPrimary} />
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.colon}>:</Text>

            <View style={styles.stepperCol}>
              <Text style={styles.stepperLabel}>MIN</Text>
              <View style={styles.stepperControls}>
                <TouchableOpacity
                  onPress={() => adjustMinute(-5)}
                  style={styles.stepBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease minutes"
                >
                  <Ionicons name="remove" size={18} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.stepValue}>
                  {String(minute).padStart(2, "0")}
                </Text>
                <TouchableOpacity
                  onPress={() => adjustMinute(5)}
                  style={styles.stepBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Increase minutes"
                >
                  <Ionicons name="add" size={18} color={colors.textPrimary} />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => adjustHour(12)}
              style={styles.ampmBadge}
              accessibilityRole="button"
              accessibilityLabel="Toggle AM or PM"
            >
              <Text style={styles.ampmText}>{hour >= 12 ? "PM" : "AM"}</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.previewText}>
            Selected: {formatReminderTime(hour, minute)} daily
          </Text>

          {/* Quick Morning Presets */}
          <Text style={styles.presetsHeading}>QUICK MORNING PRESETS</Text>
          <View style={styles.presetsGrid}>
            {PRESET_TIMES.map((preset) => {
              const active = preset.hour === hour && preset.minute === minute;
              return (
                <TouchableOpacity
                  key={preset.label}
                  onPress={() => {
                    setHour(preset.hour);
                    setMinute(preset.minute);
                  }}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.presetText,
                      active && styles.presetTextActive,
                    ]}
                  >
                    {preset.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.buttonsRow}>
            <AppButton
              title="Cancel"
              variant="secondary"
              onPress={onCancel}
              style={styles.halfBtn}
            />
            <AppButton
              title="Save Time"
              onPress={() => onSave(hour, minute)}
              style={styles.halfBtn}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "center",
    padding: spacing.lg,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
    textAlign: "center",
  },
  subtitle: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: spacing.xxs,
    marginBottom: spacing.lg,
  },
  stepperBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepperCol: {
    alignItems: "center",
  },
  stepperLabel: {
    fontSize: 10,
    fontWeight: typography.weights.bold,
    color: colors.textMuted,
    marginBottom: spacing.xxs,
    letterSpacing: 0.6,
  },
  stepperControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepValue: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
    minWidth: 32,
    textAlign: "center",
  },
  colon: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.textPrimary,
    marginTop: spacing.md,
  },
  ampmBadge: {
    marginTop: spacing.md,
    marginLeft: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  ampmText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.primary,
  },
  previewText: {
    fontSize: typography.sizes.xs,
    color: colors.primary,
    fontWeight: typography.weights.semibold,
    textAlign: "center",
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  presetsHeading: {
    fontSize: 10,
    fontWeight: typography.weights.bold,
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: spacing.xs,
  },
  presetsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
    marginBottom: spacing.lg,
  },
  presetChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  presetChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  presetText: {
    fontSize: typography.sizes.xs,
    color: colors.textSecondary,
    fontWeight: typography.weights.medium,
  },
  presetTextActive: {
    color: colors.primary,
    fontWeight: typography.weights.bold,
  },
  buttonsRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  halfBtn: {
    flex: 1,
  },
});
