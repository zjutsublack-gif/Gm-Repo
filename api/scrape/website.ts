import { handleScrapeWebsite } from '../../server/scrapeCore';

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json().catch(() => ({}));
    const result = await handleScrapeWebsite(body?.url);
    return Response.json(result.body, {
      status: result.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    return Response.json(
      { success: false, error: err instanceof Error ? err.message : 'Website scrape failed' },
      { status: 500 }
    );
  }
}
