import { getRouteRedirect } from "../routeGuard";

describe("Route Guard Protection Rules", () => {
  it("returns null while auth state is loading", () => {
    const redirect = getRouteRedirect({
      isLoading: true,
      hasSession: false,
      onboardingCompleted: false,
      currentSegment: "(app)",
    });
    expect(redirect).toBeNull();
  });

  describe("Logged-out state (hasSession: false)", () => {
    it("redirects to / (auth)/sign-in when user attempts to access (app)", () => {
      const redirect = getRouteRedirect({
        isLoading: false,
        hasSession: false,
        onboardingCompleted: false,
        currentSegment: "(app)",
      });
      expect(redirect).toBe("/(auth)/sign-in");
    });

    it("redirects to /(auth)/sign-in when user attempts to access (onboarding)", () => {
      const redirect = getRouteRedirect({
        isLoading: false,
        hasSession: false,
        onboardingCompleted: false,
        currentSegment: "(onboarding)",
      });
      expect(redirect).toBe("/(auth)/sign-in");
    });

    it("allows user to stay in (auth) screens without redirect", () => {
      const redirect = getRouteRedirect({
        isLoading: false,
        hasSession: false,
        onboardingCompleted: false,
        currentSegment: "(auth)",
      });
      expect(redirect).toBeNull();
    });
  });

  describe("Logged-in with incomplete onboarding", () => {
    it("redirects to /(onboarding)/welcome when currently in (auth)", () => {
      const redirect = getRouteRedirect({
        isLoading: false,
        hasSession: true,
        onboardingCompleted: false,
        currentSegment: "(auth)",
      });
      expect(redirect).toBe("/(onboarding)/welcome");
    });

    it("redirects to /(onboarding)/welcome when user attempts to jump to (app)", () => {
      const redirect = getRouteRedirect({
        isLoading: false,
        hasSession: true,
        onboardingCompleted: false,
        currentSegment: "(app)",
      });
      expect(redirect).toBe("/(onboarding)/welcome");
    });

    it("allows user to stay in (onboarding) without redirect", () => {
      const redirect = getRouteRedirect({
        isLoading: false,
        hasSession: true,
        onboardingCompleted: false,
        currentSegment: "(onboarding)",
      });
      expect(redirect).toBeNull();
    });
    it("does not redirect when user has session but profile is still loading (isProfileLoaded: false)", () => {
      const redirect = getRouteRedirect({
        isLoading: false,
        hasSession: true,
        isProfileLoaded: false,
        onboardingCompleted: false,
        currentSegment: "(app)",
      });
      expect(redirect).toBeNull();
    });
  });

  describe("Logged-in with completed onboarding", () => {
    it("redirects to /(app)/(tabs) when user is in (auth)", () => {
      const redirect = getRouteRedirect({
        isLoading: false,
        hasSession: true,
        onboardingCompleted: true,
        currentSegment: "(auth)",
      });
      expect(redirect).toBe("/(app)/(tabs)");
    });

    it("redirects to /(app)/(tabs) when user is in (onboarding)", () => {
      const redirect = getRouteRedirect({
        isLoading: false,
        hasSession: true,
        onboardingCompleted: true,
        currentSegment: "(onboarding)",
      });
      expect(redirect).toBe("/(app)/(tabs)");
    });

    it("allows user to stay in (app) without redirect", () => {
      const redirect = getRouteRedirect({
        isLoading: false,
        hasSession: true,
        onboardingCompleted: true,
        currentSegment: "(app)",
      });
      expect(redirect).toBeNull();
    });
  });

  describe("Password recovery state (isPasswordRecovery: true)", () => {
    it("keeps user on reset-password even when session and onboarding are active", () => {
      const redirect = getRouteRedirect({
        isLoading: false,
        hasSession: true,
        isProfileLoaded: true,
        onboardingCompleted: true,
        isPasswordRecovery: true,
        currentSegment: "(auth)",
        currentScreen: "reset-password",
      });
      expect(redirect).toBeNull();
    });

    it("redirects to /(auth)/reset-password when recovery session lands on sign-in or forgot-password", () => {
      expect(
        getRouteRedirect({
          isLoading: false,
          hasSession: true,
          isProfileLoaded: true,
          onboardingCompleted: true,
          isPasswordRecovery: true,
          currentSegment: "(auth)",
          currentScreen: "sign-in",
        })
      ).toBe("/(auth)/reset-password");

      expect(
        getRouteRedirect({
          isLoading: false,
          hasSession: true,
          isProfileLoaded: true,
          onboardingCompleted: true,
          isPasswordRecovery: true,
          currentSegment: "(auth)",
          currentScreen: "forgot-password",
        })
      ).toBe("/(auth)/reset-password");
    });

    it("redirects to /(auth)/reset-password if recovery session exists outside (auth)", () => {
      const redirect = getRouteRedirect({
        isLoading: false,
        hasSession: true,
        isProfileLoaded: true,
        onboardingCompleted: true,
        isPasswordRecovery: true,
        currentSegment: "(app)",
      });
      expect(redirect).toBe("/(auth)/reset-password");
    });
  });
});
