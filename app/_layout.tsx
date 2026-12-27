import React, { useEffect } from "react";
import "../src/i18n";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PostHogProvider } from "posthog-react-native";
import { Colors } from "../src/constants/theme";
import { AuthProvider, useAuth } from "../src/context/AuthContext";
import { AppProvider, useApp } from "../src/context/AppContext";
import { ErrorBoundary } from "../src/components/ui/ErrorBoundary";
import { posthogClient, analytics } from "../src/services";

function RootNavigation() {
  const { session, isLoading: isAuthLoading } = useAuth();
  const { isOnboardingCompleted, isLoading: isAppLoading } = useApp();
  const segments = useSegments();
  const router = useRouter();

  // Suivi automatique de la navigation et des écrans visités
  useEffect(() => {
    const currentPath = (segments as string[]).join("/") || "home";
    analytics.trackScreen(currentPath);
  }, [segments]);

  // Identification automatique de l'utilisateur connecté dans PostHog
  useEffect(() => {
    if (session?.user?.id) {
      analytics.identifyUser(session.user.id, {
        email: session.user.email,
        name:
          session.user.user_metadata?.full_name ||
          session.user.user_metadata?.name,
      });
    }
  }, [session]);

  useEffect(() => {
    // Ne pas rediriger tant que la session Supabase ou les données initiales chargent
    if (isAuthLoading || isAppLoading) return;

    const currentPath = (segments as string[]).join("/");
    const inOnboarding =
      currentPath === "onboarding" ||
      (segments as string[]).includes("onboarding");
    const inAuth =
      currentPath.startsWith("auth") || (segments as string[]).includes("auth");

    const isAuthenticated = !!session?.user;

    // Onboarding = porte d'entrée pour les utilisateurs NON connectés, et
    // parcours unique pour les connectés qui ne l'ont pas terminé.
    // Si on est déjà connecté ET onboarding terminé, on ne reste PAS sur
    // l'écran d'onboarding : retour dans l'app.
    if (inOnboarding) {
      if (isAuthenticated && isOnboardingCompleted) {
        router.replace("/(tabs)" as any);
      }
      return;
    }

    // Callback auth (OAuth) : laisser le flux se terminer tout seul.
    if (inAuth) {
      return;
    }

    // Hors onboarding : pas connecté ou onboarding non terminé -> onboarding
    if (!isAuthenticated || !isOnboardingCompleted) {
      router.replace("/onboarding" as any);
      return;
    }
  }, [
    session,
    isOnboardingCompleted,
    isAuthLoading,
    isAppLoading,
    segments,
    router,
  ]);

  // Écran d'attente lors du chargement de la session pour éviter tout clignotement
  if (isAuthLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.background },
        }}
      >
        <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="roadmap" options={{ headerShown: false }} />
        <Stack.Screen
          name="chat"
          options={{
            headerShown: false,
            presentation: "modal",
            animation: "slide_from_bottom",
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    // RILES-041 : frontière posée au sommet de l'arbre — un plantage n'importe
    // où (providers compris) affiche l'état d'erreur récupérable au lieu de
    // laisser un écran blanc.
    <ErrorBoundary>
      <PostHogProvider client={posthogClient}>
        <SafeAreaProvider style={{ backgroundColor: Colors.background }}>
          <AuthProvider>
            <AppProvider>
              <RootNavigation />
            </AppProvider>
          </AuthProvider>
        </SafeAreaProvider>
      </PostHogProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
});
