/**
 * Fix GPT nodes to use Code nodes with this.helpers.httpRequest()
 * This matches how Parse & Extract node works and bypasses credential issues
 */

import * as fs from 'fs';

const workflowPath = 'workflows/whatsapp-conversational.workflow.json';
const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

const OPENAI_API_KEY = 'REDACTED_OPENAI_KEY';

// Find and replace GPT node
const gptNodeIdx = workflow.nodes.findIndex((n: any) => n.name === 'GPT');
if (gptNodeIdx !== -1) {
  const oldNode = workflow.nodes[gptNodeIdx];

  // Replace with Code node
  workflow.nodes[gptNodeIdx] = {
    parameters: {
      jsCode: `// GPT Response - Fixed to use direct API call
const inputData = $input.first().json;
const systemPrompt = inputData.systemPrompt || '';
const userMessage = inputData.userMessage || inputData.body || '';

console.log('[GPT] Calling OpenAI with systemPrompt length:', systemPrompt.length, 'userMessage:', userMessage);

try {
  const response = await this.helpers.httpRequest({
    method: 'POST',
    url: 'https://api.openai.com/v1/chat/completions',
    headers: {
      'Authorization': 'Bearer ${OPENAI_API_KEY}',
      'Content-Type': 'application/json'
    },
    body: {
      model: 'ft:gpt-4o-mini-2024-07-18:personal:ana-personality-v2:CzBSZhx7',
      max_tokens: 400,
      temperature: 0.7,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage }
      ]
    }
  });

  console.log('[GPT] Success:', response.choices?.[0]?.message?.content?.substring(0, 100) + '...');

  return {
    ...inputData,
    choices: response.choices,
    usage: response.usage
  };
} catch (error) {
  console.error('[GPT] Error:', error.message);
  return {
    ...inputData,
    choices: [{ message: { content: '' } }],
    error: error.message
  };
}`
    },
    id: oldNode.id,
    name: 'GPT',
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: oldNode.position
  };

  console.log('✅ Converted GPT node to Code node');
}

// Find and replace GPT with RAG node
const gptRagNodeIdx = workflow.nodes.findIndex((n: any) => n.name === 'GPT with RAG');
if (gptRagNodeIdx !== -1) {
  const oldNode = workflow.nodes[gptRagNodeIdx];

  // Replace with Code node
  workflow.nodes[gptRagNodeIdx] = {
    parameters: {
      jsCode: `// GPT with RAG Response - Fixed to use direct API call
const inputData = $input.first().json;
const systemPrompt = inputData.systemPrompt || '';
const userMessage = inputData.userMessage || inputData.body || '';

console.log('[GPT+RAG] Calling OpenAI with systemPrompt length:', systemPrompt.length, 'userMessage:', userMessage);

try {
  const response = await this.helpers.httpRequest({
    method: 'POST',
    url: 'https://api.openai.com/v1/chat/completions',
    headers: {
      'Authorization': 'Bearer ${OPENAI_API_KEY}',
      'Content-Type': 'application/json'
    },
    body: {
      model: 'ft:gpt-4o-mini-2024-07-18:personal:ana-personality-v2:CzBSZhx7',
      max_tokens: 400,
      temperature: 0.7,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage }
      ]
    }
  });

  console.log('[GPT+RAG] Success:', response.choices?.[0]?.message?.content?.substring(0, 100) + '...');

  return {
    ...inputData,
    choices: response.choices,
    usage: response.usage
  };
} catch (error) {
  console.error('[GPT+RAG] Error:', error.message);
  return {
    ...inputData,
    choices: [{ message: { content: '' } }],
    error: error.message
  };
}`
    },
    id: oldNode.id,
    name: 'GPT with RAG',
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: oldNode.position
  };

  console.log('✅ Converted GPT with RAG node to Code node');
}

// Save workflow
fs.writeFileSync(workflowPath, JSON.stringify(workflow, null, 2));
console.log('');
console.log('✅ Workflow saved with fixed GPT nodes');
console.log('');
console.log('Deploying to n8n...');
