import * as Linking from "expo-linking";
import { supabase } from "@/lib/supabase";
import { Session, User } from "@supabase/supabase-js";
import { formatAuthError } from "@/lib/validation";

export function getResetPasswordRedirectUrl(): string {
  try {
    const url = Linking.createURL("reset-password");
    if (url && (url.startsWith("recoverydesk://") || url.startsWith("exp://"))) {
      return url;
    }
  } catch {
    // Fallback to custom app scheme outside Expo runtime
  }
  return "recoverydesk://reset-password";
}

export interface AuthResponse {
  user: User | null;
  session: Session | null;
  error?: string;
}

export const authService = {
  async getSession(): Promise<Session | null> {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        console.warn("[authService] getSession error:", error.message);
        return null;
      }
      return data.session;
    } catch (err) {
      console.warn("[authService] getSession exception:", err);
      return null;
    }
  },

  async signUp(email: string, password: string, displayName?: string): Promise<AuthResponse> {
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            display_name: displayName?.trim() || undefined,
          },
        },
      });

      if (error) {
        return { user: null, session: null, error: formatAuthError(error) };
      }

      return { user: data.user, session: data.session };
    } catch (err) {
      return {
        user: null,
        session: null,
        error: formatAuthError(err),
      };
    }
  },

  async signIn(email: string, password: string): Promise<AuthResponse> {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        return { user: null, session: null, error: formatAuthError(error) };
      }

      return { user: data.user, session: data.session };
    } catch (err) {
      return {
        user: null,
        session: null,
        error: formatAuthError(err),
      };
    }
  },

  async signOut(): Promise<{ error?: string }> {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        return { error: formatAuthError(error) };
      }
      return {};
    } catch (err) {
      return {
        error: formatAuthError(err),
      };
    }
  },

  async resetPassword(email: string): Promise<{ error?: string }> {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        { redirectTo: getResetPasswordRedirectUrl() }
      );
      if (error) {
        return { error: formatAuthError(error) };
      }
      return {};
    } catch (err) {
      return {
        error: formatAuthError(err),
      };
    }
  },

  async updatePassword(newPassword: string): Promise<{ error?: string }> {
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        if (
          error.message
            .toLowerCase()
            .includes("should be different from the old password")
        ) {
          return {
            error: "Your new password must be different from your current password.",
          };
        }
        return { error: formatAuthError(error) };
      }
      return {};
    } catch (err) {
      return { error: formatAuthError(err) };
    }
  },

  async changePassword(
    email: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ error?: string }> {
    if (!email) {
      return { error: "Unable to verify account email." };
    }
    if (currentPassword === newPassword) {
      return { error: "Your new password must be different from your current password." };
    }

    try {
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: currentPassword,
      });

      if (verifyError) {
        const lower = verifyError.message.toLowerCase();
        if (lower.includes("invalid login credentials")) {
          return { error: "Current password is incorrect." };
        }
        return { error: formatAuthError(verifyError) };
      }

      return this.updatePassword(newPassword);
    } catch (err) {
      return { error: formatAuthError(err) };
    }
  },
};
