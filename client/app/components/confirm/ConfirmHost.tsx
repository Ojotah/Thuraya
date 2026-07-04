"use client";
// Confirmation host (S-22..S-27): reads useWs().pendingConfirm and routes by
// request.tier -> the matching themed dialog. Renders nothing when there is nothing
// pending. Tier 3/4 dialogs handle cost/script sub-panels inline; tier 1/2 are passive
// surfaces that resolve on their own timers.
import { useWs } from "../../../src/lib/ws.tsx";
import { TierNotice } from "./TierNotice.tsx";
import { UndoBanner } from "./UndoBanner.tsx";
import { DestructiveDialog } from "./DestructiveDialog.tsx";
import { CriticalDialog } from "./CriticalDialog.tsx";

export default function ConfirmHost(): React.ReactElement | null {
  const { pendingConfirm, respondConfirm } = useWs();
  if (!pendingConfirm) return null;

  const { requestId, request } = pendingConfirm;
  const respond = (confirmed: boolean, confidence: number, passphrase?: string) =>
    respondConfirm(requestId, confirmed, confidence, passphrase);

  switch (request.tier) {
    case "read":
      return <TierNotice request={pendingConfirm} onDone={() => respond(true, 1)} />;
    case "reversible":
      return <UndoBanner request={request} requestId={requestId} onRespond={respond} />;
    case "destructive":
      return <DestructiveDialog requestId={requestId} request={request} onRespond={respond} />;
    case "system":
      return <CriticalDialog request={request} onRespond={respond} />;
    default:
      return null;
  }
}
