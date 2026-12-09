import { DemoProvider } from "@/features/demo/DemoContext";
import React, { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as Notifications from "expo-notifications";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { AuthProvider, useAuth } from "@/features/auth/AuthContext";
import { LoadingState } from "@/components/ui/LoadingState";
import { colors } from "@/constants";
import {
  configureNotificationHandler,
  notificationService,
} from "@/services/notifications";

import { getRouteRedirect } from "@/features/auth/routeGuard";

// Keep the native branded splash screen visible until auth & initial route are resolved
SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotificationHandler();

function RouteGuard({ children }: { children: React.ReactNode }) {
  const { session, user, profile, isLoading, isProfileLoaded, isPasswordRecovery } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [pendingNotifRoute, setPendingNotifRoute] = useState<string | null>(null);
  const lastHandledNotifIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isLoading]);

  useEffect(() => {
    const currentSegment = segments[0] || "";
    const currentScreen = (segments[1] as string | undefined) || "";
    const redirectTarget = getRouteRedirect({
      isLoading,
      hasSession: Boolean(session),
      isProfileLoaded: !session || isProfileLoaded,
      onboardingCompleted: Boolean(profile?.onboarding_completed),
      isPasswordRecovery,
      currentSegment,
      currentScreen,
    });

    if (redirectTarget) {
      router.replace(redirectTarget as any);
    }
  }, [session, profile, isLoading, isProfileLoaded, isPasswordRecovery, segments, router]);

  // Capture cold-start and warm-start notification taps
  useEffect(() => {
    let isMounted = true;

    const processResponse = async (
      response: Notifications.NotificationResponse | null | undefined
    ) => {
      if (!response) return;
      const notifId = response.notification.request.identifier;
      if (lastHandledNotifIdRef.current === notifId) return;
      lastHandledNotifIdRef.current = notifId;

      const target = await notificationService.handleNotificationTap(
        response,
        user?.id
      );
      if (isMounted && target) {
        setPendingNotifRoute(target);
      }
    };

    if (typeof Notifications?.getLastNotificationResponseAsync === "function") {
      Notifications.getLastNotificationResponseAsync()
        .then(processResponse)
        .catch(() => {});
    }

    const sub =
      typeof Notifications?.addNotificationResponseReceivedListener === "function"
        ? Notifications.addNotificationResponseReceivedListener((response) => {
            void processResponse(response);
          })
        : null;

    return () => {
      isMounted = false;
      sub?.remove();
    };
  }, [user?.id]);

  // Execute pending notification deep link once user is safely inside (app)
  useEffect(() => {
    if (
      !pendingNotifRoute ||
      isLoading ||
      !session ||
      !isProfileLoaded ||
      !profile?.onboarding_completed ||
      isPasswordRecovery
    ) {
      return;
    }

    const currentSegment = segments[0] || "";
    const currentScreen = (segments[1] as string | undefined) || "";
    if (currentSegment !== "(app)") {
      return;
    }

    setPendingNotifRoute(null);
    if (pendingNotifRoute === "/(app)/check-in") {
      if (currentScreen === "check-in") {
        return;
      }
      router.push({
        pathname: "/(app)/check-in",
        params: { fromNotification: "1" },
      } as any);
      return;
    }
    router.push(pendingNotifRoute as any);
  }, [
    pendingNotifRoute,
    isLoading,
    session,
    isProfileLoaded,
    profile?.onboarding_completed,
    isPasswordRecovery,
    segments,
    router,
  ]);

  // Keep 4-day rolling queue fresh whenever active user returns to foreground
  useEffect(() => {
    if (!user?.id || !profile?.onboarding_completed || isPasswordRecovery) {
      return;
    }

    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void notificationService
          .syncMorningNotificationSchedule({
            userId: user.id,
            resetPauseClock: false,
          })
          .catch(() => {});
      }
    });

    return () => sub.remove();
  }, [user?.id, profile?.onboarding_completed, isPasswordRecovery]);

  if (isLoading) {
    return (
      <LoadingState
        message="Loading Recovery Desk..."
        style={{ backgroundColor: colors.background }}
      />
    );
  }

  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <DemoProvider>
          <StatusBar style="dark" />
          <RouteGuard>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
                animation: "fade",
              }}
            >
              <Stack.Screen name="(auth)" options={{ headerShown: false }} />
              <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
              <Stack.Screen name="(app)" options={{ headerShown: false }} />
            </Stack>
          </RouteGuard>
        </DemoProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
