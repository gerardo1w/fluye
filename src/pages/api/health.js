// Ruta ejecutada por Node.js en cada petición; no devuelve datos financieros.
import { one } from '../../server/database.js';
import { checkVaultHealth } from '../../server/vault.js';

export async function GET() {
  const vault = await checkVaultHealth();
  try {
    await one('SELECT 1 AS ready');
  } catch {
    return Response.json({ status: 'unavailable', service: 'fluye', database: 'mysql', vault },
      { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  return Response.json(
    {
      status: 'ok',
      service: 'fluye',
      database: 'mysql',
      vault,
      timestamp: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
