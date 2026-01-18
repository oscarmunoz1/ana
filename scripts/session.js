#!/usr/bin/env node
// Session manager for Ana WhatsApp bot
// Usage: node session.js load <phone_id>
// Usage: node session.js save <phone_id> '<session_json>'

const { Client } = require('pg');

const config = {
  host: process.env.DB_POSTGRESDB_HOST || 'postgres',
  port: parseInt(process.env.DB_POSTGRESDB_PORT || '5432'),
  database: process.env.DB_POSTGRESDB_DATABASE || 'n8n_ana',
  user: process.env.DB_POSTGRESDB_USER || 'n8n_user',
  password: process.env.DB_POSTGRESDB_PASSWORD || 'n8n_password',
};

async function main() {
  const action = process.argv[2];
  const phoneId = process.argv[3];
  const sessionData = process.argv[4];

  if (!action || !phoneId) {
    console.log(JSON.stringify({ error: 'Usage: node session.js load|save <phone_id> [session_json]' }));
    process.exit(1);
  }

  const client = new Client(config);

  try {
    await client.connect();

    if (action === 'load') {
      const result = await client.query(
        'SELECT session_data FROM ana_sessions WHERE phone_id = $1 LIMIT 1',
        [phoneId]
      );
      if (result.rows.length > 0) {
        console.log(JSON.stringify(result.rows[0].session_data));
      } else {
        console.log(JSON.stringify({ phase: 'greeting' }));
      }
    } else if (action === 'save') {
      await client.query(
        `INSERT INTO ana_sessions (phone_id, session_data, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (phone_id)
         DO UPDATE SET session_data = $2::jsonb, updated_at = NOW()`,
        [phoneId, sessionData]
      );
      console.log(JSON.stringify({ success: true }));
    } else {
      console.log(JSON.stringify({ error: 'Invalid action. Use load or save' }));
    }
  } catch (err) {
    console.log(JSON.stringify({ error: err.message, phase: 'greeting' }));
  } finally {
    await client.end();
  }
}

main();
