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

/**
 * Quick reply button for interactive messages
 */
export interface QuickReplyButton {
  id: string;       // Unique identifier (returned when user clicks)
  title: string;    // Button text (max 20 chars)
}

/**
 * List item for interactive list messages
 */
export interface ListItem {
  id: string;           // Unique identifier
  title: string;        // Item title (max 24 chars)
  description?: string; // Optional description (max 72 chars)
}

/**
 * List section for grouping items
 */
export interface ListSection {
  title: string;    // Section title
  items: ListItem[];
}

/**
 * Interactive message content for WhatsApp
 */
export interface InteractiveContent {
  type: 'button' | 'list';
  header?: string;           // Optional header text
  body: string;              // Main message body
  footer?: string;           // Optional footer text
  buttons?: QuickReplyButton[]; // For button type (max 3)
  buttonText?: string;       // For list type - button to open list
  sections?: ListSection[];  // For list type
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
// Interactive Message Operations (WhatsApp Business)
// ===========================================

/**
 * Send interactive button message
 * Allows up to 3 quick reply buttons
 *
 * Note: Requires WhatsApp Business API (not sandbox)
 */
export async function sendButtonMessage(
  to: string,
  body: string,
  buttons: QuickReplyButton[],
  options?: {
    header?: string;
    footer?: string;
  }
): Promise<MessageResult> {
  if (buttons.length > 3) {
    throw new Error('WhatsApp allows maximum 3 buttons per message');
  }

  const toNumber = formatWhatsAppNumber(to);

  // Build interactive content
  const interactive: Record<string, unknown> = {
    type: 'button',
    body: { text: body },
    action: {
      buttons: buttons.map((btn, idx) => ({
        type: 'reply',
        reply: {
          id: btn.id,
          title: btn.title.substring(0, 20), // Max 20 chars
        },
      })),
    },
  };

  if (options?.header) {
    interactive.header = { type: 'text', text: options.header };
  }

  if (options?.footer) {
    interactive.footer = { text: options.footer };
  }

  const message = await client.messages.create({
    from: fromNumber,
    to: toNumber,
    contentSid: undefined, // Using direct interactive payload
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: extractPhoneNumber(toNumber),
      type: 'interactive',
      interactive,
    }),
  });

  return {
    sid: message.sid,
    status: message.status,
    to: message.to,
    body: body,
  };
}

/**
 * Send interactive list message
 * Allows users to select from a list of options
 *
 * Note: Requires WhatsApp Business API (not sandbox)
 */
export async function sendListMessage(
  to: string,
  body: string,
  buttonText: string,
  sections: ListSection[],
  options?: {
    header?: string;
    footer?: string;
  }
): Promise<MessageResult> {
  const toNumber = formatWhatsAppNumber(to);

  // Build interactive content
  const interactive: Record<string, unknown> = {
    type: 'list',
    body: { text: body },
    action: {
      button: buttonText.substring(0, 20), // Max 20 chars
      sections: sections.map((section) => ({
        title: section.title,
        rows: section.items.map((item) => ({
          id: item.id,
          title: item.title.substring(0, 24), // Max 24 chars
          description: item.description?.substring(0, 72), // Max 72 chars
        })),
      })),
    },
  };

  if (options?.header) {
    interactive.header = { type: 'text', text: options.header };
  }

  if (options?.footer) {
    interactive.footer = { text: options.footer };
  }

  const message = await client.messages.create({
    from: fromNumber,
    to: toNumber,
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: extractPhoneNumber(toNumber),
      type: 'interactive',
      interactive,
    }),
  });

  return {
    sid: message.sid,
    status: message.status,
    to: message.to,
    body: body,
  };
}

/**
 * Helper: Create program selection buttons
 * Useful for asking user to select a matched program
 */
export function createProgramButtons(
  programs: Array<{ id: string; name: string }>
): QuickReplyButton[] {
  return programs.slice(0, 3).map((p) => ({
    id: `program_${p.id}`,
    title: p.name.substring(0, 20),
  }));
}

/**
 * Helper: Create program selection list
 * For more than 3 programs
 */
export function createProgramList(
  programs: Array<{ id: string; name: string; institution: string; description?: string }>
): ListSection[] {
  // Group by institution
  const grouped = programs.reduce(
    (acc, p) => {
      if (!acc[p.institution]) acc[p.institution] = [];
      acc[p.institution].push(p);
      return acc;
    },
    {} as Record<string, typeof programs>
  );

  return Object.entries(grouped).map(([institution, items]) => ({
    title: institution,
    items: items.map((p) => ({
      id: `program_${p.id}`,
      title: p.name.substring(0, 24),
      description: p.description?.substring(0, 72),
    })),
  }));
}

/**
 * Helper: Create yes/no confirmation buttons
 */
export function createConfirmationButtons(
  yesText: string = 'Sí',
  noText: string = 'No'
): QuickReplyButton[] {
  return [
    { id: 'confirm_yes', title: yesText },
    { id: 'confirm_no', title: noText },
  ];
}

/**
 * Helper: Create common action buttons
 */
export function createActionButtons(): QuickReplyButton[] {
  return [
    { id: 'action_more_info', title: 'Más información' },
    { id: 'action_contact', title: 'Contactar' },
    { id: 'action_compare', title: 'Comparar' },
  ];
}

/**
 * Parse interactive message response from webhook
 * Returns the button/list item ID that was selected
 */
export function parseInteractiveResponse(body: Record<string, string>): string | null {
  // Check for button reply
  if (body.ButtonPayload) {
    return body.ButtonPayload;
  }

  // Check for list selection
  if (body.ListId) {
    return body.ListId;
  }

  // Parse from interactive response JSON if present
  try {
    if (body.Interactive) {
      const interactive = JSON.parse(body.Interactive);
      if (interactive.button_reply) {
        return interactive.button_reply.id;
      }
      if (interactive.list_reply) {
        return interactive.list_reply.id;
      }
    }
  } catch {
    // Not an interactive response
  }

  return null;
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
