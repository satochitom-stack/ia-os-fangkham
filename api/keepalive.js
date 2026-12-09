import { createClient } from '@supabase/supabase-js';

/**
 * Vercel Serverless Keep-Alive Endpoint
 * Executes real DB read + write operations against Supabase so the Free Tier project stays active.
 */
export default async function handler(req, res) {
  const url = process.env.VITE_SUPABASE_URL || 'https://kdpxnmtblaminyffdwfe.supabase.co';
  const key = process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_nsrWU0VBRgI5tlHYYvzy8g_658gwW70';

  const client = createClient(url, key, {
    auth: { persistSession: false }
  });

  const nowIso = new Date().toISOString();
  const source = req.query?.source || 'vercel-cron';

  try {
    // 1. Real DB READ
    const { data: readData, error: readError } = await client
      .from('risk_management_data')
      .select('fiscal_year, department')
      .limit(1);

    if (readError) {
      throw readError;
    }

    // 2. Real DB WRITE (heartbeat row)
    const { error: writeError } = await client
      .from('risk_management_data')
      .upsert(
        {
          fiscal_year: 'global',
          department: 'keepalive_heartbeat',
          data: {
            ping: 'ok',
            source: String(source),
            timestamp: nowIso
          },
          updated_at: nowIso
        },
        { onConflict: 'fiscal_year,department' }
      );

    if (writeError) {
      throw writeError;
    }

    return res.status(200).json({
      ok: true,
      readCount: readData?.length ?? 0,
      heartbeatAt: nowIso
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Keep-alive DB operation failed'
    });
  }
}
