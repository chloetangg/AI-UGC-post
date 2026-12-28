"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { FlowGuard } from "@/components/flow/FlowGuard";
import { GeneratingState } from "@/components/generation/GeneratingState";
import { useCampaignFlow } from "@/components/providers/campaign-flow-provider";
import { campaignPath } from "@/lib/flow";

export default function GeneratingPage() {
  const router = useRouter();
  const { campaignId } = useParams<{ campaignId: string }>();
  const { hydrated, canAccess, generatePost, startGenerateAction } = useCampaignFlow();
  const [error, setError] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  /** One Retry per failure, even when the button is tapped twice before it hides. */
  const retryArmed = useRef(false);

  // A plain yes/no: canAccess itself changes whenever answers or results are saved, and depending on it
  // started a second generation right after the first one finished.
  const allowed = hydrated && canAccess("generating");

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    void (async () => {
      try {
        await generatePost();
        if (!cancelled) {
          router.replace(campaignPath(campaignId, "result"));
        }
      } catch (caught) {
        if (!cancelled) {
          retryArmed.current = true;
          setError(true);
          setErrorMessage(caught instanceof Error ? caught.message : "");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [allowed, attempt, campaignId, generatePost, router]);

  return (
    <>
      <FlowGuard step="generating" />
      <GeneratingState
        key={attempt}
        error={error}
        errorMessage={errorMessage}
        onRetry={() => {
          if (!retryArmed.current) return;
          retryArmed.current = false;
          startGenerateAction("retry");
          setError(false);
          setErrorMessage("");
          setAttempt((current) => current + 1);
        }}
      />
    </>
  );
}
