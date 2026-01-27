/**
 * Check Fine-Tuning Job Status
 * Usage: OPENAI_API_KEY=... npx tsx scripts/check-finetune-status.ts [job-id]
 */

import OpenAI from 'openai';

const JOB_ID = process.argv[2] || 'ftjob-NeVPLQHWY9iL1qQaQxGANYIs';

async function checkStatus() {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  console.log('📊 Checking Fine-Tuning Job Status...\n');

  const job = await openai.fineTuning.jobs.retrieve(JOB_ID);

  const statusEmoji: Record<string, string> = {
    validating_files: '🔍',
    queued: '⏳',
    running: '🏃',
    succeeded: '✅',
    failed: '❌',
    cancelled: '🚫',
  };

  console.log(`${statusEmoji[job.status] || '❓'} Status: ${job.status.toUpperCase()}`);
  console.log(`   Job ID: ${job.id}`);
  console.log(`   Base Model: ${job.model}`);
  console.log(`   Created: ${new Date(job.created_at * 1000).toLocaleString()}`);

  if (job.estimated_finish) {
    console.log(`   Est. Finish: ${new Date(job.estimated_finish * 1000).toLocaleString()}`);
  }

  if (job.fine_tuned_model) {
    console.log('\n🎉 TRAINING COMPLETE!');
    console.log(`   Fine-tuned Model: ${job.fine_tuned_model}`);
    console.log('\n📝 To use this model, update your .env:');
    console.log(`   OPENAI_MODEL=${job.fine_tuned_model}`);
  }

  if (job.trained_tokens) {
    console.log(`\n📈 Training Stats:`);
    console.log(`   Trained Tokens: ${job.trained_tokens.toLocaleString()}`);
  }

  if (job.error && Object.keys(job.error).length > 0) {
    console.log('\n❌ Error:', JSON.stringify(job.error, null, 2));
  }

  // List recent events
  const events = await openai.fineTuning.jobs.listEvents(JOB_ID, { limit: 5 });
  if (events.data.length > 0) {
    console.log('\n📜 Recent Events:');
    events.data.reverse().forEach((event) => {
      const time = new Date(event.created_at * 1000).toLocaleTimeString();
      console.log(`   [${time}] ${event.message}`);
    });
  }

  return job;
}

checkStatus().catch((err) => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
