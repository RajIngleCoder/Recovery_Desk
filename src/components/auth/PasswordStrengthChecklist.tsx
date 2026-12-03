import React from "react";
import { StyleSheet, View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, typography } from "@/constants";
import { PasswordStrengthResult } from "@/lib/validation";

interface PasswordStrengthChecklistProps {
  password: string;
  confirmPassword: string;
  strength: PasswordStrengthResult;
}

/**
 * Shared checklist showing real-time password strength requirements
 * and confirmation-match status across password reset and update screens.
 */
export function PasswordStrengthChecklist({
  password,
  confirmPassword,
  strength,
}: PasswordStrengthChecklistProps) {
  const passwordsMatch = password === confirmPassword;

  return (
    <>
      {password.length > 0 && (
        <View style={styles.criteriaContainer}>
          <Text style={styles.criteriaTitle}>Password requirements:</Text>
          {([
            { met: strength.hasMinLength, text: "At least 8 characters" },
            { met: strength.hasLetter, text: "At least one letter" },
            { met: strength.hasNumber, text: "At least one number" },
            { met: strength.hasSymbol, text: "At least one special symbol" },
          ] as const).map((item) => (
            <View key={item.text} style={styles.criteriaRow}>
              <Ionicons
                name={item.met ? "checkmark-circle" : "ellipse-outline"}
                size={16}
                color={item.met ? colors.push : colors.textMuted}
              />
              <Text style={[styles.criteriaText, item.met && styles.criteriaTextMet]}>
                {item.text}
              </Text>
            </View>
          ))}
        </View>
      )}

      {confirmPassword.length > 0 && (
        <View style={styles.matchRow}>
          <Ionicons
            name={passwordsMatch && strength.isValid ? "checkmark-circle" : "close-circle"}
            size={16}
            color={passwordsMatch && strength.isValid ? colors.push : colors.error}
          />
          <Text
            style={[
              styles.matchText,
              passwordsMatch && strength.isValid ? styles.matchTextOk : styles.matchTextBad,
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
    </>
  );
}

const styles = StyleSheet.create({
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
});
