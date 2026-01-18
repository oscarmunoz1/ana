// Minimal Session API with debug logging
const http = require('http');
const { Client } = require('pg');
const url = require('url');

const PORT = process.env.SESSION_API_PORT || 3001;

const dbConfig = {
  host: process.env.DB_POSTGRESDB_HOST || 'localhost',
  port: parseInt(process.env.DB_POSTGRESDB_PORT || '5432'),
  database: process.env.DB_POSTGRESDB_DATABASE || 'n8n_ana',
  user: process.env.DB_POSTGRESDB_USER || 'n8n_user',
  password: process.env.DB_POSTGRESDB_PASSWORD || 'n8n_password',
};

async function getSession(phoneId) {
  const client = new Client(dbConfig);
  try {
    await client.connect();
    const result = await client.query(
      'SELECT session_data FROM ana_sessions WHERE phone_id = $1 LIMIT 1',
      [phoneId]
    );
    if (result.rows.length > 0) {
      return result.rows[0].session_data;
    }
    return { phase: 'greeting' };
  } finally {
    await client.end();
  }
}

async function saveSession(phoneId, sessionData) {
  console.log('[SESSION-API] Saving session for:', phoneId);
  console.log('[SESSION-API] Data:', JSON.stringify(sessionData).substring(0, 500));
  const client = new Client(dbConfig);
  try {
    await client.connect();
    await client.query(
      `INSERT INTO ana_sessions (phone_id, session_data, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (phone_id)
       DO UPDATE SET session_data = $2::jsonb, updated_at = NOW()`,
      [phoneId, JSON.stringify(sessionData)]
    );
    console.log('[SESSION-API] Saved successfully');
    return { success: true };
  } catch (e) {
    console.log('[SESSION-API] Error:', e.message);
    throw e;
  } finally {
    await client.end();
  }
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathParts = parsedUrl.pathname.split('/').filter(Boolean);
  
  console.log('[SESSION-API]', req.method, req.url);

  res.setHeader('Content-Type', 'application/json');

  try {
    if (pathParts[0] === 'session' && pathParts[1]) {
      const phoneId = decodeURIComponent(pathParts[1]);

      if (req.method === 'GET') {
        const session = await getSession(phoneId);
        res.end(JSON.stringify(session));
        return;
      }

      if (req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', async () => {
          try {
            console.log('[SESSION-API] Raw body:', body.substring(0, 500));
            const sessionData = JSON.parse(body);
            const result = await saveSession(phoneId, sessionData);
            res.end(JSON.stringify(result));
          } catch (e) {
            console.log('[SESSION-API] Parse error:', e.message);
            res.statusCode = 400;
            res.end(JSON.stringify({ error: e.message }));
          }
        });
        return;
      }
      
      if (req.method === 'DELETE') {
        const client = new Client(dbConfig);
        try {
          await client.connect();
          await client.query('DELETE FROM ana_sessions WHERE phone_id = $1', [phoneId]);
          res.end(JSON.stringify({ deleted: true }));
        } finally {
          await client.end();
        }
        return;
      }
    }

    if (parsedUrl.pathname === '/health') {
      res.end(JSON.stringify({ status: 'ok' }));
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ error: 'Not found' }));
  } catch (err) {
    console.log('[SESSION-API] Error:', err.message);
    res.statusCode = 500;
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(PORT, () => {
  console.log(`Session API running on port ${PORT}`);
});
