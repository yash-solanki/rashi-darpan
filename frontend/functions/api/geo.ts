interface CfRequest extends Request {
  cf?: {
    country?: string;
  };
}

interface GeoContext {
  request: CfRequest;
}

export async function onRequestGet(context: GeoContext): Promise<Response> {
  const rawCountry = context.request.cf?.country?.toUpperCase() ?? "XX";

  // Handle unknown ("XX") and Tor ("T1") safely by defaulting to Western.
  const isIndia = rawCountry === "IN";
  const defaultSystem = isIndia ? "vedic" : "western";
  const country = rawCountry || "XX";

  return new Response(
    JSON.stringify({
      country,
      defaultSystem,
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    }
  );
}
