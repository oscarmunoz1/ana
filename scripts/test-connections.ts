#!/usr/bin/env npx tsx
/**
 * Test all external API connections
 */

import 'dotenv/config';
import OpenAI from 'openai';
import Airtable from 'airtable';
import { Pinecone } from '@pinecone-database/pinecone';
import twilio from 'twilio';

async function testOpenAI(): Promise<boolean> {
  console.log('\n🔵 Testing OpenAI...');
  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: 'Say "OK" if you can hear me' }],
      max_tokens: 10,
    });
    console.log('   Response:', response.choices[0]?.message?.content);
    console.log('   ✅ OpenAI connection successful!');
    return true;
  } catch (error: any) {
    console.log('   ❌ OpenAI error:', error.message);
    return false;
  }
}

async function testAirtable(): Promise<boolean> {
  console.log('\n🟢 Testing Airtable...');
  try {
    const base = new Airtable({ apiKey: process.env.AIRTABLE_API_KEY }).base(
      process.env.AIRTABLE_BASE_ID!
    );

    // Try to list tables by fetching from Programs (may not exist yet)
    const records = await base('Programs').select({ maxRecords: 1 }).firstPage();
    console.log('   Programs table records:', records.length);
    console.log('   ✅ Airtable connection successful!');
    return true;
  } catch (error: any) {
    if (error.message?.includes('Could not find table')) {
      console.log('   ⚠️  Airtable connected but "Programs" table not found');
      console.log('   → Create the Programs table in Airtable to continue');
      return true; // Connection works, just missing table
    }
    console.log('   ❌ Airtable error:', error.message);
    return false;
  }
}

async function testPinecone(): Promise<boolean> {
  console.log('\n🟣 Testing Pinecone...');
  try {
    const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });
    const indexes = await pinecone.listIndexes();
    console.log('   Available indexes:', indexes.indexes?.map(i => i.name).join(', ') || 'none');

    // Check if our index exists
    const targetIndex = process.env.PINECONE_INDEX_NAME || 'ana-programs';
    const indexExists = indexes.indexes?.some(i => i.name === targetIndex);

    if (indexExists) {
      const index = pinecone.index(targetIndex);
      const stats = await index.describeIndexStats();
      console.log('   Index vectors:', stats.totalRecordCount);
      console.log('   ✅ Pinecone connection successful!');
    } else {
      console.log(`   ⚠️  Index "${targetIndex}" not found`);
      console.log('   → Create the index in Pinecone console');
    }
    return true;
  } catch (error: any) {
    console.log('   ❌ Pinecone error:', error.message);
    return false;
  }
}

async function testTwilio(): Promise<boolean> {
  console.log('\n🔴 Testing Twilio...');
  try {
    const client = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
    const account = await client.api.accounts(process.env.TWILIO_ACCOUNT_SID!).fetch();
    console.log('   Account status:', account.status);
    console.log('   Account name:', account.friendlyName);
    console.log('   ✅ Twilio connection successful!');
    return true;
  } catch (error: any) {
    console.log('   ❌ Twilio error:', error.message);
    return false;
  }
}

async function main() {
  console.log('╔════════════════════════════════════════╗');
  console.log('║   Ana Project - Connection Test        ║');
  console.log('╚════════════════════════════════════════╝');

  const results = {
    openai: await testOpenAI(),
    airtable: await testAirtable(),
    pinecone: await testPinecone(),
    twilio: await testTwilio(),
  };

  console.log('\n════════════════════════════════════════');
  console.log('Summary:');
  console.log('  OpenAI:   ', results.openai ? '✅ OK' : '❌ FAILED');
  console.log('  Airtable: ', results.airtable ? '✅ OK' : '❌ FAILED');
  console.log('  Pinecone: ', results.pinecone ? '✅ OK' : '❌ FAILED');
  console.log('  Twilio:   ', results.twilio ? '✅ OK' : '❌ FAILED');
  console.log('════════════════════════════════════════\n');

  const allPassed = Object.values(results).every(r => r);
  process.exit(allPassed ? 0 : 1);
}

main();
