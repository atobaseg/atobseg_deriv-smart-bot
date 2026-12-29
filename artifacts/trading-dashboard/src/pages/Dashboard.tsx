
import {
  useGetEngineStatus,
  getGetEngineStatusQueryKey,
  useStopEngine,
} from "@workspace/api-client-react";

import { StatusHeader } from "@/components/StatusHeader";
import { LiveSignal } from "@/components/LiveSignal";
import { ConfigForm } from "@/components/ConfigForm";
import { TradeHistory } from "@/components/TradeHistory";
import { BottomBar } from "@/components/BottomBar";

import {
  Loader2,
  Square,
  Link2,
} from "lucide-react";

import { useState, useMemo } from "react";

export default function Dashboard() {
  const [isResetting, setIsResetting] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);

  const {
    data: rawStatus,
    isLoading,
    error,
  } = useGetEngineStatus({
    query: {
      queryKey: getGetEngineStatusQueryKey(),
      retry: false,
      refetchInterval: false,
      refetchOnWindowFocus: false,
    },
  });

  const { mutateAsync: stopEngine } = useStopEngine();

  const safeStatus = useMemo(() => {
    if (!rawStatus) return null;

    return {
      ...rawStatus,
      recentTrades: Array.isArray(rawStatus.recentTrades)
        ? rawStatus.recentTrades
        : [],
      config: rawStatus.config,
      state: rawStatus.state,
    };
  }, [rawStatus]);

  const handleConnectDeriv = () => {
    const apiBaseUrl = (
      import.meta.env.VITE_API_BASE_URL ||
      "https://atobseg-deriv-smart-bot.onrender.com"
    ).replace(/\/+$/, "");

    setIsConnecting(true);

    window.location.assign(`${apiBaseUrl}/api/auth/deriv`);
  };

  const handleResetSession = async () => {
    if (!window.confirm("Are you sure you want to stop the engine?")) {
      return;
    }

    try {
      setIsResetting(true);
      await stopEngine();
    } catch (err) {
      console.error("Failed to stop engine:", err);
    } finally {
      setIsResetting(false);
    }
  };

  if (isLoading && !rawStatus) {
    return (
      <div className="min-h-screen flex items-center justify-center flex-col gap-4 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="font-mono text-sm tracking-widest uppercase">
          Checking Deriv Connection...
        </p>
      </div>
    );
  }

  if (error || !safeStatus) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div className="bg-background p-6 rounded-xl max-w-sm w-full border border-border shadow-lg">
          <h2 className="font-bold text-lg mb-2">
            Deriv Connection Required
          </h2>

          <p className="text-sm text-muted-foreground mb-6">
            Connect your Deriv account securely to access the trading engine.
            Your access token will be stored securely on the server.
          </p>

          <button
            onClick={handleConnectDeriv}
            disabled={isConnecting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-primary text-primary-foreground font-semibold disabled:opacity-60"
          >
            {isConnecting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Link2 className="h-4 w-4" />
            )}

            {isConnecting ? "Connecting..." : "Connect Deriv"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-[88px] bg-muted/30">
      <div className="max-w-3xl mx-auto">
        <div className="p-4 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex-1">
              <StatusHeader status={safeStatus} />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                onClick={handleConnectDeriv}
                disabled={isConnecting}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono tracking-wider uppercase bg-primary text-primary-foreground rounded-lg disabled:opacity-60"
              >
                <Link2 className="h-3 w-3" />
                {isConnecting ? "Connecting..." : "Reconnect Deriv"}
              </button>

              <button
                onClick={handleResetSession}
                disabled={
                  isResetting ||
                  safeStatus.state === "idle"
                }
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono tracking-wider uppercase bg-background border border-input rounded-lg"
              >
                <Square className="h-3 w-3" />
                {isResetting ? "Stopping..." : "Reset to Idle"}
              </button>
            </div>
          </div>

          <LiveSignal status={safeStatus} />

          <ConfigForm
            config={safeStatus.config}
            state={safeStatus.state}
          />

          <TradeHistory trades={safeStatus.recentTrades} />
        </div>
      </div>

      <BottomBar state={safeStatus.state} />
    </div>
  );
}
