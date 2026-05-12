import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';

export async function connectIMAP() {
  const client = new ImapFlow({
    host: process.env.IMAP_HOST || 'imap.hostinger.com',
    port: parseInt(process.env.IMAP_PORT || '993'),
    secure: process.env.IMAP_SECURE === 'true',
    auth: {
      user: process.env.JAIRO_IMAP_USER || '',
      pass: process.env.JAIRO_IMAP_PASSWORD || ''
    },
    logger: false
  });

  await client.connect();
  return client;
}

export async function fetchEmails(client: ImapFlow, days = 30) {
  const lock = await client.getMailboxLock('INBOX');
  const emails = [];

  try {
    const sinceDate = new Date();
    sinceDate.setDate(sinceDate.getDate() - days);

    const searchCriteria = {
      since: sinceDate
    };

    for await (const msg of client.fetch(searchCriteria, {
      envelope: true,
      source: true,
      uid: true,
      flags: true,
      internalDate: true
    })) {
      const parsed = await simpleParser(msg.source);
      emails.push({
        uid: msg.uid,
        envelope: msg.envelope,
        parsed,
        internalDate: msg.internalDate,
        flags: [...msg.flags]
      });
    }
  } finally {
    lock.release();
  }

  return emails;
}
