/**
 * Fix GPT nodes to use direct API key instead of n8n credentials
 */

import * as fs from 'fs';

const workflowPath = 'workflows/whatsapp-conversational.workflow.json';
const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

const OPENAI_API_KEY = 'REDACTED_OPENAI_KEY';

// Find and update GPT node
const gptNode = workflow.nodes.find((n: any) => n.name === 'GPT');
if (gptNode) {
  // Remove credentials
  delete gptNode.credentials;

  // Change authentication to use headers
  gptNode.parameters = {
    method: 'POST',
    url: 'https://api.openai.com/v1/chat/completions',
    authentication: 'genericCredentialType',
    genericAuthType: 'httpHeaderAuth',
    sendBody: true,
    specifyBody: 'json',
    jsonBody: `={
  "model": "ft:gpt-4o-mini-2024-07-18:personal:ana-personality-v2:CzBSZhx7",
  "max_tokens": 400,
  "temperature": 0.7,
  "messages": [
    {"role": "system", "content": {{ JSON.stringify($json.systemPrompt) }}},
    {"role": "user", "content": {{ JSON.stringify($json.userMessage) }}}
  ]
}`,
    options: {
      response: {
        response: {
          fullResponse: false
        }
      }
    },
    sendHeaders: true,
    headerParameters: {
      parameters: [
        {
          name: 'Authorization',
          value: `Bearer ${OPENAI_API_KEY}`
        },
        {
          name: 'Content-Type',
          value: 'application/json'
        }
      ]
    }
  };
  console.log('✅ Updated GPT node to use direct API key');
}

// Find and update GPT with RAG node
const gptRagNode = workflow.nodes.find((n: any) => n.name === 'GPT with RAG');
if (gptRagNode) {
  // Remove credentials
  delete gptRagNode.credentials;

  // Change authentication to use headers
  gptRagNode.parameters = {
    method: 'POST',
    url: 'https://api.openai.com/v1/chat/completions',
    authentication: 'genericCredentialType',
    genericAuthType: 'httpHeaderAuth',
    sendBody: true,
    specifyBody: 'json',
    jsonBody: `={
  "model": "ft:gpt-4o-mini-2024-07-18:personal:ana-personality-v2:CzBSZhx7",
  "max_tokens": 400,
  "temperature": 0.7,
  "messages": [
    {"role": "system", "content": {{ JSON.stringify($json.systemPrompt) }}},
    {"role": "user", "content": {{ JSON.stringify($json.userMessage) }}}
  ]
}`,
    options: {
      response: {
        response: {
          fullResponse: false
        }
      }
    },
    sendHeaders: true,
    headerParameters: {
      parameters: [
        {
          name: 'Authorization',
          value: `Bearer ${OPENAI_API_KEY}`
        },
        {
          name: 'Content-Type',
          value: 'application/json'
        }
      ]
    }
  };
  console.log('✅ Updated GPT with RAG node to use direct API key');
}

// Save workflow
fs.writeFileSync(workflowPath, JSON.stringify(workflow, null, 2));
console.log('');
console.log('✅ Workflow saved with direct API key authentication');
console.log('');
console.log('Now run:');
console.log('1. docker cp workflows/whatsapp-conversational.workflow.json ana-n8n:/data/workflow.json');
console.log('2. docker exec ana-n8n n8n import:workflow --input=/data/workflow.json --separate');
console.log('3. docker restart ana-n8n');
