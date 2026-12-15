
import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/Dashboard";
import Auth from "@/pages/Auth";
import { Route, Switch, Router as WouterRouter } from "wouter";

const queryClient = new QueryClient();

type AuthState = "checking" | "authenticated" | "unauthenticated";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AuthGate() {
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [logoutNotice, setLogoutNotice] = useState("");

  const apiBaseUrl = (
    import.meta.env.VITE_API_BASE_URL || ""
  ).replace(/\/+$/, "");

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const response = await fetch(`${apiBaseUrl}/api/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (active) {
          setAuthState(
            response.ok ? "authenticated" : "unauthenticated"
          );
        }
      } catch {
        if (active) {
          setAuthState("unauthenticated");
        }
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, [apiBaseUrl]);

  async function handleLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    setLogoutError("");

    try {
      const response = await fetch(`${apiBaseUrl}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Logout failed. Please try again."
        );
      }

      queryClient.clear();

      setLogoutNotice(
        result.message || "You have logged out successfully."
      );

      setAuthState("unauthenticated");
    } catch (err) {
      setLogoutError(
        err instanceof Error
          ? err.message
          : "Unable to log out. Please try again."
      );
    } finally {
      setIsLoggingOut(false);
    }
  }

  if (authState === "checking") {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">
            Checking your secure session...
          </p>
        </div>
      </main>
    );
  }

  if (authState === "unauthenticated") {
    return (
      <>
        {logoutNotice && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] w-[calc(100%-2rem)] max-w-md rounded-md border border-green-500/30 bg-green-500/10 p-3 text-center text-sm font-medium text-green-700 dark:text-green-400 shadow-lg"
          >
            ✓ {logoutNotice}
          </div>
        )}

        <Auth
          onAuthenticated={() => {
            queryClient.clear();
            setLogoutNotice("");
            setAuthState("authenticated");
          }}
        />
      </>
    );
  }

  return (
    <>
      <div className="flex justify-end items-center gap-3 px-4 py-3 border-b bg-background">
        {logoutError && (
          <p role="alert" className="text-sm text-destructive">
            {logoutError}
          </p>
        )}

        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="rounded-md border border-input bg-background px-4 py-2 text-sm font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoggingOut ? "Logging out..." : "Log out"}
        </button>
      </div>

      <Router />
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthGate />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
