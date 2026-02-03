// Session API with improved reliability, TTL cleanup, and greeting reset
const http = require('http');
const { Client } = require('pg');
const url = require('url');

const PORT = process.env.SESSION_API_PORT || 3001;
const MAX_BODY_SIZE = 1024 * 1024; // 1MB limit
const QUERY_TIMEOUT_MS = 10000; // 10 second query timeout
const SESSION_TTL_HOURS = 24; // Delete sessions older than 24 hours
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // Run cleanup every hour

const dbConfig = {
  host: process.env.DB_POSTGRESDB_HOST || 'localhost',
  port: parseInt(process.env.DB_POSTGRESDB_PORT || '5432'),
  database: process.env.DB_POSTGRESDB_DATABASE || 'n8n_ana',
  user: process.env.DB_POSTGRESDB_USER || 'n8n_user',
  password: process.env.DB_POSTGRESDB_PASSWORD || 'n8n_password',
  connectionTimeoutMillis: 5000, // 5 second connection timeout
  query_timeout: QUERY_TIMEOUT_MS,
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
  console.log('[SESSION-API] Save:', phoneId, '| keys:', Object.keys(sessionData).join(','));
  const client = new Client(dbConfig);
  try {
    await client.connect();

    // Session reset: when _resetSession flag is set, REPLACE entire session
    if (sessionData._resetSession) {
      delete sessionData._resetSession; // Don't persist the flag
      console.log('[SESSION-API] Session RESET for', phoneId);
      await client.query(
        `INSERT INTO ana_sessions (phone_id, session_data, updated_at)
         VALUES ($1, '{"phase":"greeting"}'::jsonb, NOW())
         ON CONFLICT (phone_id)
         DO UPDATE SET session_data = '{"phase":"greeting"}'::jsonb, updated_at = NOW()`,
        [phoneId]
      );
      return { success: true, reset: true };
    }

    // MERGE new data with existing data using JSONB || operator
    await client.query(
      `INSERT INTO ana_sessions (phone_id, session_data, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (phone_id)
       DO UPDATE SET session_data = ana_sessions.session_data || $2::jsonb, updated_at = NOW()`,
      [phoneId, JSON.stringify(sessionData)]
    );
    return { success: true };
  } catch (e) {
    console.error('[SESSION-API] DB Error:', e.message);
    throw e;
  } finally {
    await client.end();
  }
}

// TTL cleanup: delete sessions older than SESSION_TTL_HOURS
async function cleanupStaleSessions() {
  const client = new Client(dbConfig);
  try {
    await client.connect();
    const result = await client.query(
      "DELETE FROM ana_sessions WHERE updated_at < NOW() - INTERVAL '1 hour' * $1",
      [SESSION_TTL_HOURS]
    );
    if (result.rowCount > 0) {
      console.log(`[SESSION-API] TTL cleanup: deleted ${result.rowCount} stale session(s)`);
    }
  } catch (e) {
    console.error('[SESSION-API] TTL cleanup error:', e.message);
  } finally {
    await client.end();
  }
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathParts = parsedUrl.pathname.split('/').filter(Boolean);

  console.log('[SESSION-API]', req.method, parsedUrl.pathname);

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
        let bodySize = 0;
        let aborted = false;

        // Handle stream errors
        req.on('error', (err) => {
          console.error('[SESSION-API] Stream error:', err.message);
          aborted = true;
          if (!res.headersSent) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Request stream error' }));
          }
        });

        req.on('data', (chunk) => {
          bodySize += chunk.length;
          // Check size limit
          if (bodySize > MAX_BODY_SIZE) {
            aborted = true;
            req.destroy();
            if (!res.headersSent) {
              res.statusCode = 413;
              res.end(JSON.stringify({ error: 'Request body too large' }));
            }
            return;
          }
          body += chunk;
        });

        req.on('end', async () => {
          if (aborted) return;

          try {
            const sessionData = JSON.parse(body);
            const result = await saveSession(phoneId, sessionData);
            res.end(JSON.stringify(result));
          } catch (e) {
            console.error('[SESSION-API] Parse/Save error:', e.message);
            if (!res.headersSent) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: e.message }));
            }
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
    console.error('[SESSION-API] Error:', err.message);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: err.message }));
    }
  }
});

server.listen(PORT, () => {
  console.log(`Session API running on port ${PORT}`);
  // Run TTL cleanup once at startup, then every hour
  cleanupStaleSessions();
  setInterval(cleanupStaleSessions, CLEANUP_INTERVAL_MS);
});
