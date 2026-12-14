import { handleScrapeMaps } from '../../server/scrapeCore';

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json().catch(() => ({}));
    const result = await handleScrapeMaps(body || {});
    return Response.json(result.body, {
      status: result.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    return Response.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to scrape Google Maps',
        leads: [],
      },
      { status: 500 }
    );
  }
}
