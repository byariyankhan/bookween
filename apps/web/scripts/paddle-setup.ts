// One-time Paddle wiring, run from a machine that can reach Paddle's API
// (the VPS, or the founder's laptop — NOT CI):
//
//   PADDLE_ENV=sandbox PADDLE_API_KEY=pdl_sdbx_... \
//     pnpm --filter web exec tsx scripts/paddle-setup.ts https://bookween.com/api/webhooks/paddle
//
// It registers that URL as a webhook destination subscribed to exactly the
// events src/server/payments/membership-webhook.ts handles, and prints the
// endpoint's secret — which then goes into the server env as
// PADDLE_WEBHOOK_SECRET. Run twice, it finds the existing destination
// instead of creating a duplicate.

const EVENTS = [
  "subscription.activated",
  "subscription.updated",
  "subscription.canceled",
  "transaction.completed",
  // Refunds and chargebacks arrive as adjustments; the webhook claws the
  // writer's share back out of the ledger (membership-webhook.ts).
  "adjustment.created",
  "adjustment.updated",
];

const HOSTS = {
  sandbox: "https://sandbox-api.paddle.com",
  production: "https://api.paddle.com",
} as const;

async function main() {
  const environment = process.env.PADDLE_ENV;
  const apiKey = process.env.PADDLE_API_KEY;
  const destinationUrl = process.argv[2];

  if ((environment !== "sandbox" && environment !== "production") || !apiKey) {
    console.error("Set PADDLE_ENV (sandbox|production) and PADDLE_API_KEY.");
    process.exit(1);
  }
  if (!destinationUrl?.startsWith("https://")) {
    console.error("Pass the webhook URL, e.g. https://bookween.com/api/webhooks/paddle");
    process.exit(1);
  }

  const host = HOSTS[environment];
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };

  const listResponse = await fetch(`${host}/notification-settings`, { headers });
  if (!listResponse.ok) {
    console.error(`Listing notification settings failed (${listResponse.status}):`);
    console.error(await listResponse.text());
    process.exit(1);
  }
  const list = (await listResponse.json()) as {
    data: Array<{
      id: string;
      destination: string;
      endpoint_secret_key: string;
      subscribed_events: Array<{ name: string }>;
    }>;
  };

  const existing = list.data.find((setting) => setting.destination === destinationUrl);
  if (existing) {
    console.log(`Destination already registered (${existing.id}).`);
    console.log(`Subscribed: ${existing.subscribed_events.map((event) => event.name).join(", ")}`);
    console.log(`\nPADDLE_WEBHOOK_SECRET=${existing.endpoint_secret_key}`);
    return;
  }

  const createResponse = await fetch(`${host}/notification-settings`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      description: "Bookween membership webhooks",
      destination: destinationUrl,
      type: "url",
      subscribed_events: EVENTS,
    }),
  });
  if (!createResponse.ok) {
    console.error(`Creating the notification setting failed (${createResponse.status}):`);
    console.error(await createResponse.text());
    process.exit(1);
  }
  const created = (await createResponse.json()) as {
    data: { id: string; endpoint_secret_key: string };
  };

  console.log(`Created notification setting ${created.data.id} for ${destinationUrl}`);
  console.log(`Events: ${EVENTS.join(", ")}`);
  console.log(`\nPADDLE_WEBHOOK_SECRET=${created.data.endpoint_secret_key}`);
}

main();
