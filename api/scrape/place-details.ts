import { handlePlaceDetails } from '../_lib/scrapeCore.js';

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json().catch(() => ({}));
    const result = await handlePlaceDetails(body?.placeId);
    return Response.json(result.body, {
      status: result.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return Response.json({ success: false, details: {} }, { status: 200 });
  }
}
