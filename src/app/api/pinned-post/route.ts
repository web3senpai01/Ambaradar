import { htmlToPlainText, parsePinnedPostUrl } from "@/lib/pinnedPost";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get("url") ?? "";
  const postUrl = parsePinnedPostUrl(url);
  if (!postUrl) {
    return Response.json({ error: "Use an x.com or twitter.com post link." }, { status: 400 });
  }

  const endpoint = new URL("https://publish.twitter.com/oembed");
  endpoint.searchParams.set("url", postUrl);
  endpoint.searchParams.set("omit_script", "true");

  try {
    const response = await fetch(endpoint, {
      headers: { Accept: "application/json" },
      redirect: "follow",
      cache: "no-store",
    });
    if (!response.ok) {
      return Response.json({ error: "Could not read that post." }, { status: 502 });
    }
    const payload = (await response.json()) as { html?: string };
    const text = htmlToPlainText(payload.html ?? "");
    if (!text) {
      return Response.json({ error: "That post had no readable text." }, { status: 502 });
    }
    return Response.json({ text });
  } catch {
    return Response.json({ error: "Could not read that post." }, { status: 502 });
  }
}
