import { HealthResponseSchema } from "@axentra/contracts";
import { HomeExperience } from "@/components/home/home-experience";

// Always render per request so the status reflects the API right now
export const dynamic = "force-dynamic";

async function getApiStatus(): Promise<"ok" | "degraded" | "down"> {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!baseUrl) throw new Error("NEXT_PUBLIC_API_BASE_URL is not set (see apps/client/.env.example)");

  try {
    const res = await fetch(`${baseUrl}/health`, { cache: "no-store" });
    const body: unknown = await res.json();
    const parsed = HealthResponseSchema.safeParse((body as { data?: unknown }).data);
    // 503 still carries a body, so a parsed "degraded" is reported as such
    return parsed.success ? parsed.data.status : "down";
  } catch {
    return "down";
  }
}

export default async function Home() {
  const status = await getApiStatus();
  return <HomeExperience apiStatus={status} />;
}
