export async function GET(): Promise<Response> {
  return Response.json(
    { ok: true, timestamp: Date.now() },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
