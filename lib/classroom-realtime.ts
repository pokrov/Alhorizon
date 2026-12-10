import "server-only";
import { configured } from "./server";
export async function notifyClassroom(id: string) {
  if (!configured) return;
  try {
    const r = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/realtime/v1/api/broadcast`,
      {
        method: "POST",
        headers: {
          apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          messages: [
            {
              topic: `classroom:${id}`,
              event: "update",
              payload: { revision: Date.now() },
            },
          ],
        }),
        signal: AbortSignal.timeout(1500),
      },
    );
    if (!r.ok) console.error("Classroom broadcast failure", r.status);
  } catch {
    console.error(
      "Classroom broadcast unavailable; snapshot recovery remains active",
    );
  }
}
