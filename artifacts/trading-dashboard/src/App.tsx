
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

  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL.replace(/\/+$/, "");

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
      <Auth
        onAuthenticated={() => {
          queryClient.clear();
          setAuthState("authenticated");
        }}
      />
    );
  }

  return <Router />;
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
