/**
 * Ana Tool Server
 *
 * HTTP server exposing agent tools for n8n AI Agent integration.
 * Run with: npx tsx scripts/servers/tool-server.ts
 */

import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { toolExecutor } from '../agents/tool-executor.js';
import type { ToolName } from '../agents/tools.js';

const PORT = process.env.TOOL_SERVER_PORT || 3001;

// ===========================================
// Route Handlers
// ===========================================

type RouteHandler = (body: Record<string, unknown>) => Promise<unknown>;

const routes: Record<string, RouteHandler> = {
  '/tools/search': async (body) => {
    return toolExecutor.execute('search_programs', body);
  },

  '/tools/details': async (body) => {
    return toolExecutor.execute('get_program_details', body);
  },

  '/tools/eligibility': async (body) => {
    return toolExecutor.execute('check_eligibility', body);
  },

  '/tools/centro-pyme': async (body) => {
    return toolExecutor.execute('find_centro_pyme', body);
  },

  '/tools/compare': async (body) => {
    return toolExecutor.execute('compare_programs', body);
  },

  '/tools/application-steps': async (body) => {
    return toolExecutor.execute('get_application_steps', body);
  },

  '/tools/save-profile': async (body) => {
    return toolExecutor.execute('save_company_profile', body);
  },

  '/health': async () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  },
};

// ===========================================
// Request Handler
// ===========================================

async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = req.url || '/';
  const handler = routes[url];

  if (!handler) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found', availableRoutes: Object.keys(routes) }));
    return;
  }

  try {
    // Parse body for POST requests
    let body: Record<string, unknown> = {};

    if (req.method === 'POST') {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(chunk as Buffer);
      }
      const rawBody = Buffer.concat(chunks).toString();
      if (rawBody) {
        body = JSON.parse(rawBody);
      }
    }

    console.log(`📨 ${req.method} ${url}`, JSON.stringify(body).substring(0, 100));

    // Execute handler
    const result = await handler(body);

    console.log(`✅ Response:`, JSON.stringify(result).substring(0, 100));

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(result));
  } catch (error) {
    console.error(`❌ Error:`, error);

    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      error: error instanceof Error ? error.message : 'Internal server error',
    }));
  }
}

// ===========================================
// Server Start
// ===========================================

const server = createServer(handleRequest);

server.listen(PORT, () => {
  console.log(`
🚀 Ana Tool Server running on http://localhost:${PORT}

Available endpoints:
${Object.keys(routes).map(r => `  POST ${r}`).join('\n')}

For n8n integration, use: http://host.docker.internal:${PORT}
  `);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down...');
  server.close(() => process.exit(0));
});
