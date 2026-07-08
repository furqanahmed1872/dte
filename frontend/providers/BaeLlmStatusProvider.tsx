"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { BaeLlmCreditsBanner } from "@/components/bae/bae-llm-credits-banner";
import {
  BAE_LLM_STATUS_REFRESH_EVENT,
  shouldShowLlmCreditsBanner,
} from "@/lib/bae/llm-status";
import { baeSystemService } from "@/lib/bae/services/bae-system.service";
import type { BaeLlmStatus } from "@/lib/bae/types/llm-status.types";

const POLL_INTERVAL_MS = 5 * 60 * 1000;

type BaeLlmStatusContextValue = {
  status: BaeLlmStatus | null;
  refresh: (options?: { force?: boolean }) => Promise<void>;
};

const BaeLlmStatusContext = createContext<BaeLlmStatusContextValue | null>(null);

export function useBaeLlmStatus(): BaeLlmStatusContextValue {
  const value = useContext(BaeLlmStatusContext);
  if (!value) {
    throw new Error("useBaeLlmStatus must be used within BaeLlmStatusProvider");
  }
  return value;
}

export function BaeLlmStatusProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<BaeLlmStatus | null>(null);
  const [dismissedLow, setDismissedLow] = useState(false);

  const refresh = useCallback(async (options?: { force?: boolean }) => {
    try {
      const next = await baeSystemService.getLlmStatus({ refresh: options?.force });
      setStatus(next);
      if (next.status !== "low") {
        setDismissedLow(false);
      }
    } catch {
      // Non-fatal — banner stays hidden on fetch failure
    }
  }, []);

  useEffect(() => {
    void refresh();
    const intervalId = window.setInterval(() => {
      void refresh();
    }, POLL_INTERVAL_MS);

    const onRefresh = () => {
      void refresh({ force: true });
    };
    window.addEventListener(BAE_LLM_STATUS_REFRESH_EVENT, onRefresh);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener(BAE_LLM_STATUS_REFRESH_EVENT, onRefresh);
    };
  }, [refresh]);

  const showBanner =
    status != null &&
    shouldShowLlmCreditsBanner(status.status) &&
    !(status.status === "low" && dismissedLow);

  const contextValue = useMemo(
    () => ({
      status,
      refresh,
    }),
    [status, refresh],
  );

  return (
    <BaeLlmStatusContext.Provider value={contextValue}>
      {showBanner && status ? (
        <BaeLlmCreditsBanner
          status={status}
          onDismiss={status.status === "low" ? () => setDismissedLow(true) : undefined}
        />
      ) : null}
      {children}
    </BaeLlmStatusContext.Provider>
  );
}
