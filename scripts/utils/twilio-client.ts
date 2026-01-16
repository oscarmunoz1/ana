/**
 * Twilio WhatsApp Client
 * Handles sending and receiving WhatsApp messages
 */

import twilio from 'twilio';

// Environment validation
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_WHATSAPP_NUMBER = process.env.TWILIO_WHATSAPP_NUMBER;

if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_WHATSAPP_NUMBER) {
  throw new Error('TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_WHATSAPP_NUMBER are required');
}

// Initialize Twilio client
const client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);

// WhatsApp number format
const fromNumber = `whatsapp:${TWILIO_WHATSAPP_NUMBER}`;

// ===========================================
// Type Definitions
// ===========================================

export interface IncomingMessage {
  messageSid: string;
  from: string; // WhatsApp number (e.g., "whatsapp:+59899123456")
  body: string;
  numMedia: number;
  mediaUrls: string[];
  mediaContentTypes: string[];
  profileName?: string;
}

export interface OutgoingMessage {
  to: string;
  body: string;
  mediaUrl?: string;
}

export interface MessageResult {
  sid: string;
  status: string;
  to: string;
  body: string;
}

// ===========================================
// Helper Functions
// ===========================================

/**
 * Format phone number for WhatsApp
 * Ensures the number has the whatsapp: prefix
 */
export function formatWhatsAppNumber(phoneNumber: string): string {
  // Remove any existing prefix
  const cleaned = phoneNumber.replace(/^whatsapp:/, '');

  // Ensure it starts with +
  const withPlus = cleaned.startsWith('+') ? cleaned : `+${cleaned}`;

  return `whatsapp:${withPlus}`;
}

/**
 * Extract raw phone number from WhatsApp format
 */
export function extractPhoneNumber(whatsappNumber: string): string {
  return whatsappNumber.replace(/^whatsapp:/, '');
}

/**
 * Parse incoming webhook data from Twilio
 */
export function parseIncomingWebhook(body: Record<string, string>): IncomingMessage {
  const numMedia = parseInt(body.NumMedia ?? '0', 10);
  const mediaUrls: string[] = [];
  const mediaContentTypes: string[] = [];

  for (let i = 0; i < numMedia; i++) {
    if (body[`MediaUrl${i}`]) {
      mediaUrls.push(body[`MediaUrl${i}`]);
    }
    if (body[`MediaContentType${i}`]) {
      mediaContentTypes.push(body[`MediaContentType${i}`]);
    }
  }

  return {
    messageSid: body.MessageSid ?? '',
    from: body.From ?? '',
    body: body.Body ?? '',
    numMedia,
    mediaUrls,
    mediaContentTypes,
    profileName: body.ProfileName,
  };
}

/**
 * Check if message contains audio (voice message)
 */
export function isVoiceMessage(message: IncomingMessage): boolean {
  return message.mediaContentTypes.some(
    (type) => type.startsWith('audio/') || type === 'audio/ogg; codecs=opus'
  );
}

/**
 * Check if message contains image
 */
export function isImageMessage(message: IncomingMessage): boolean {
  return message.mediaContentTypes.some((type) => type.startsWith('image/'));
}

/**
 * Check if message contains PDF
 */
export function isPdfMessage(message: IncomingMessage): boolean {
  return message.mediaContentTypes.some((type) => type === 'application/pdf');
}

// ===========================================
// Messaging Operations
// ===========================================

/**
 * Send a text message via WhatsApp
 */
export async function sendMessage(
  to: string,
  body: string
): Promise<MessageResult> {
  const toNumber = formatWhatsAppNumber(to);

  const message = await client.messages.create({
    from: fromNumber,
    to: toNumber,
    body,
  });

  return {
    sid: message.sid,
    status: message.status,
    to: message.to,
    body: message.body ?? '',
  };
}

/**
 * Send a message with media (image, PDF, etc.)
 */
export async function sendMediaMessage(
  to: string,
  body: string,
  mediaUrl: string
): Promise<MessageResult> {
  const toNumber = formatWhatsAppNumber(to);

  const message = await client.messages.create({
    from: fromNumber,
    to: toNumber,
    body,
    mediaUrl: [mediaUrl],
  });

  return {
    sid: message.sid,
    status: message.status,
    to: message.to,
    body: message.body ?? '',
  };
}

/**
 * Send a template message (for messages outside 24h window)
 * Note: Requires pre-approved template in Twilio
 */
export async function sendTemplateMessage(
  to: string,
  contentSid: string,
  contentVariables: Record<string, string>
): Promise<MessageResult> {
  const toNumber = formatWhatsAppNumber(to);

  const message = await client.messages.create({
    from: fromNumber,
    to: toNumber,
    contentSid,
    contentVariables: JSON.stringify(contentVariables),
  });

  return {
    sid: message.sid,
    status: message.status,
    to: message.to,
    body: message.body ?? '',
  };
}

/**
 * Download media from Twilio (for voice messages, images, etc.)
 */
export async function downloadMedia(mediaUrl: string): Promise<Buffer> {
  // Twilio media URLs require authentication
  const response = await fetch(mediaUrl, {
    headers: {
      Authorization: `Basic ${Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64')}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to download media: ${response.statusText}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Get message status
 */
export async function getMessageStatus(messageSid: string): Promise<string> {
  const message = await client.messages(messageSid).fetch();
  return message.status;
}

// ===========================================
// Webhook Response Helpers (for n8n)
// ===========================================

/**
 * Generate TwiML response for webhook
 * Used when responding directly to incoming webhook
 */
export function generateTwimlResponse(message?: string): string {
  if (!message) {
    return '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>${escapeXml(message)}</Message>
</Response>`;
}

/**
 * Escape XML special characters
 */
function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export { client };
