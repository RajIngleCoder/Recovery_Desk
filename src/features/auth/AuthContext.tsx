import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  ReactNode,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Linking from "expo-linking";
import { Session, User } from "@supabase/supabase-js";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";
import { ProfileRow } from "@/types/database";
import { profileService } from "@/services/profileService";
import { authService } from "@/services/authService";
import { notificationService } from "@/services/notifications";
import { parseAuthCallbackUrl } from "./authDeepLink";

export interface SignUpResult {
  user: User | null;
  session: Session | null;
  requiresEmailVerification: boolean;
  error?: string;
}

export interface SignInResult {
  user: User | null;
  session: Session | null;
  error?: string;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: ProfileRow | null;
  isLoading: boolean;
  isProfileLoaded: boolean;
  isPasswordRecovery: boolean;
  isVerifyingRecovery: boolean;
  recoveryError: string | null;
  profileError: string | null;
  signIn: (email: string, pass: string) => Promise<SignInResult>;
  signUp: (email: string, pass: string, displayName?: string) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error?: string }>;
  completePasswordRecovery: () => Promise<void>;
  clearRecoveryError: () => void;
  refreshProfile: () => Promise<void>;
}

const PENDING_RECOVERY_KEY = "@recovery_desk:pending_password_recovery";

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const lastHandledUrlRef = useRef<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isProfileLoaded, setIsProfileLoaded] = useState<boolean>(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [isVerifyingRecovery, setIsVerifyingRecovery] = useState<boolean>(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    try {
      const userProfile = await profileService.getProfile(userId);
      setProfile(userProfile);
      setIsProfileLoaded(true);
      setProfileError(null);
    } catch (err: any) {
      console.warn("[AuthProvider] Error fetching profile:", err);
      setProfileError(err?.message || "Failed to load profile");
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user?.id) {
      await loadProfile(user.id);
    }
  }, [user?.id, loadProfile]);

  const handleIncomingUrl = useCallback(
    async (url: string | null) => {
      if (!url || lastHandledUrlRef.current === url) return;
      const parsed = parseAuthCallbackUrl(url);
      if (parsed.kind === "none") return;

      lastHandledUrlRef.current = url;

      if (parsed.kind === "error") {
        setIsPasswordRecovery(false);
        setRecoveryError(parsed.message);
        router.replace("/(auth)/reset-password" as any);
        return;
      }

      if (parsed.isRecovery) {
        setIsPasswordRecovery(true);
        setIsVerifyingRecovery(true);
        await AsyncStorage.setItem(PENDING_RECOVERY_KEY, "1").catch(() => {});
      }
      setRecoveryError(null);

      try {
        if (parsed.kind === "session") {
          const { data, error } = await supabase.auth.setSession({
            access_token: parsed.accessToken,
            refresh_token: parsed.refreshToken,
          });
          if (error) {
            setIsPasswordRecovery(false);
            await AsyncStorage.removeItem(PENDING_RECOVERY_KEY).catch(() => {});
            setRecoveryError(error.message);
          } else if (data?.session) {
            setSession(data.session);
            setUser(data.session.user ?? null);
          }
        } else if (parsed.kind === "code") {
          const { data, error } = await supabase.auth.exchangeCodeForSession(parsed.code);
          if (error) {
            setIsPasswordRecovery(false);
            await AsyncStorage.removeItem(PENDING_RECOVERY_KEY).catch(() => {});
            setRecoveryError(error.message);
          } else if (data?.session) {
            setSession(data.session);
            setUser(data.session.user ?? null);
          }
        } else if (parsed.kind === "token_hash") {
          const { data, error } = await supabase.auth.verifyOtp({
            token_hash: parsed.tokenHash,
            type: parsed.type,
          });
          if (error) {
            setIsPasswordRecovery(false);
            await AsyncStorage.removeItem(PENDING_RECOVERY_KEY).catch(() => {});
            setRecoveryError(error.message);
          } else if (data?.session) {
            setSession(data.session);
            setUser(data.session.user ?? null);
          }
        }
      } catch (err: any) {
        setIsPasswordRecovery(false);
        await AsyncStorage.removeItem(PENDING_RECOVERY_KEY).catch(() => {});
        setRecoveryError(err?.message || "Unable to verify password reset link.");
      } finally {
        setIsVerifyingRecovery(false);
      }

      if (parsed.isRecovery) {
        router.replace("/(auth)/reset-password" as any);
      }
    },
    [router]
  );

  useEffect(() => {
    let isMounted = true;

    // 1. Check for cold-start auth deep link, then load initial session
    const initAuth = async () => {
      try {
        const initialUrl = await Linking.getInitialURL();
        if (isMounted && initialUrl) {
          await handleIncomingUrl(initialUrl);
        }

        const initialSession = await authService.getSession();
        if (!isMounted) return;

        const pendingRecovery = await AsyncStorage.getItem(PENDING_RECOVERY_KEY).catch(() => null);
        if (initialSession && pendingRecovery === "1") {
          setIsPasswordRecovery(true);
        } else if (!initialSession && pendingRecovery === "1") {
          await AsyncStorage.removeItem(PENDING_RECOVERY_KEY).catch(() => {});
        }

        setSession(initialSession);
        setUser(initialSession?.user ?? null);
        if (initialSession?.user) {
          await loadProfile(initialSession.user.id);
        }
      } catch (err) {
        console.warn("[AuthProvider] Initial session fetch failed:", err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void initAuth();

    // 2. Listen for warm-start deep links while app is open/backgrounded
    const urlSubscription = Linking.addEventListener("url", ({ url }) => {
      void handleIncomingUrl(url);
    });

    // 3. Real-time auth subscription
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      if (!isMounted) return;
      setSession(newSession);
      setUser(newSession?.user ?? null);

      if (newSession?.user) {
        await loadProfile(newSession.user.id);
      } else {
        setProfile(null);
        setIsProfileLoaded(false);
      }
      setIsLoading(false);

      if (event === "PASSWORD_RECOVERY") {
        setIsPasswordRecovery(true);
        setRecoveryError(null);
        await AsyncStorage.setItem(PENDING_RECOVERY_KEY, "1").catch(() => {});
        router.replace("/(auth)/reset-password" as any);
      } else if (event === "SIGNED_OUT") {
        setIsPasswordRecovery(false);
        await AsyncStorage.removeItem(PENDING_RECOVERY_KEY).catch(() => {});
      }
    });

    return () => {
      isMounted = false;
      urlSubscription.remove();
      subscription.unsubscribe();
    };
  }, [loadProfile, handleIncomingUrl, router]);

  const signIn = async (email: string, pass: string): Promise<SignInResult> => {
    const result = await authService.signIn(email, pass);
    if (result.session) {
      setSession(result.session);
      setUser(result.user);
      if (result.user) {
        await loadProfile(result.user.id);
      }
    }
    return result;
  };

  const signUp = async (
    email: string,
    pass: string,
    displayName?: string
  ): Promise<SignUpResult> => {
    const result = await authService.signUp(email, pass, displayName);
    const requiresVerification = Boolean(result.user && !result.session);

    if (result.session) {
      setSession(result.session);
      setUser(result.user);
      if (result.user) {
        await loadProfile(result.user.id);
      }
    }

    return {
      user: result.user,
      session: result.session,
      requiresEmailVerification: requiresVerification,
      error: result.error,
    };
  };

  const signOut = useCallback(async () => {
    try {
      await authService.signOut();
    } finally {
      await AsyncStorage.multiRemove([
        "@recovery_desk:demo_mode",
        "@recovery_desk:demo_scenario",
        PENDING_RECOVERY_KEY,
      ]).catch(() => {});
      await notificationService.clearOnSignOut().catch(() => {});
      setIsPasswordRecovery(false);
      setRecoveryError(null);
      setSession(null);
      setUser(null);
      setProfile(null);
      setIsProfileLoaded(false);
      setProfileError(null);
    }
  }, []);

  const resetPassword = async (email: string) => {
    return authService.resetPassword(email);
  };

  const completePasswordRecovery = useCallback(async () => {
    setIsPasswordRecovery(false);
    setRecoveryError(null);
    await signOut();
  }, [signOut]);

  const clearRecoveryError = useCallback(() => {
    setRecoveryError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        isLoading,
        isProfileLoaded,
        isPasswordRecovery,
        isVerifyingRecovery,
        recoveryError,
        profileError,
        signIn,
        signUp,
        signOut,
        resetPassword,
        completePasswordRecovery,
        clearRecoveryError,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
