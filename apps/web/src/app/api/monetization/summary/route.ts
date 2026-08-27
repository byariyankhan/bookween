import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import {
  getEarningsBalance,
  getEarningsThisMonth,
  getRecentLedger,
  MIN_WITHDRAWAL_USD_CENTS,
  PAYOUT_WINDOW_LABEL,
} from "@/server/earnings";
import { getMonetizationAccess } from "@/server/monetization-access";

// Everything the monetization screens need, for the CALLER'S OWN account
// only — there is deliberately no way to ask for anyone else's balance
// through this or any other endpoint.
//
// One request rather than five: the dashboard needs the balance, the month,
// the ledger and the access state together, and four round trips would show
// the writer their money arriving in pieces.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const access = await getMonetizationAccess(session.user.id);

  // A reader who opens Monetization gets the gate screen, and no numbers —
  // there is nothing to compute and nothing they may see.
  if (!access.isVerifiedPublisher) {
    return NextResponse.json({ access });
  }

  const [balance, month, ledger] = await Promise.all([
    getEarningsBalance(session.user.id),
    getEarningsThisMonth(session.user.id),
    getRecentLedger(session.user.id),
  ]);

  return NextResponse.json({
    access,
    balance,
    month,
    ledger,
    // The withdrawal rules, from the server, so the button's enabled state
    // and the server's own check can never disagree about the minimum.
    minWithdrawalUsdCents: MIN_WITHDRAWAL_USD_CENTS,
    payoutWindowLabel: PAYOUT_WINDOW_LABEL,
  });
}
