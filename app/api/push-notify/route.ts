import { NextRequest, NextResponse } from "next/server";
import webpush from "web-push";


export async function POST(req: NextRequest) {
  // Sin claves (por ejemplo, en local) no se manda nada.
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return NextResponse.json({ skipped: true });
  webpush.setVapidDetails(
    "mailto:noreply@nuestrosplanes.app",
    publicKey,
    privateKey
  );

  try {
    const { subscription, title, body, url } = await req.json();

    if (!subscription) {
      return NextResponse.json({ error: "Missing subscription" }, { status: 400 });
    }

    await webpush.sendNotification(
      subscription as Parameters<typeof webpush.sendNotification>[0],
      JSON.stringify({ title, body, url: url ?? "/" })
    );

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    if (
      err &&
      typeof err === "object" &&
      "statusCode" in err &&
      (err as { statusCode: number }).statusCode === 410
    ) {
      return NextResponse.json({ ok: true, skipped: "expired" });
    }
    console.error("[push-notify]", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
