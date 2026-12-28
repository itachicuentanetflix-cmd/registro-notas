const { neon } = require('@neondatabase/serverless');
const inicial = require('./_inicial.json');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { CLAVE, DATABASE_URL } = process.env;
  if (!CLAVE || !DATABASE_URL) return res.status(500).json({ error: 'Falta CLAVE o DATABASE_URL en Vercel' });
  if (req.headers['x-clave'] !== encodeURIComponent(CLAVE)) {
    await new Promise(r => setTimeout(r, 1500));
    return res.status(401).json({ error: 'Clave incorrecta' });
  }
  try {
    const sql = neon(DATABASE_URL);
    await sql`CREATE TABLE IF NOT EXISTS registro (id int PRIMARY KEY, datos jsonb NOT NULL, version int NOT NULL)`;
    await sql`INSERT INTO registro VALUES (1, ${JSON.stringify(inicial)}::jsonb, 1) ON CONFLICT (id) DO NOTHING`;
    if (req.method === 'GET') {
      const [f] = await sql`SELECT datos, version FROM registro WHERE id = 1`;
      return res.status(200).json(f);
    }
    if (req.method === 'PUT') {
      const { datos, version } = req.body;
      const [f] = await sql`UPDATE registro SET datos = ${JSON.stringify(datos)}::jsonb, version = version + 1 WHERE id = 1 AND version = ${version} RETURNING version`;
      return f ? res.status(200).json(f) : res.status(409).json({ error: 'Hay cambios desde otro equipo' });
    }
    res.status(405).end();
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'No se pudo conectar con la base de datos' });
  }
};
