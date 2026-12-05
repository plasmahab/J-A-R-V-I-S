export interface GoogleContactItem {
  resourceName?: string;
  name?: string;
  email?: string;
  phone?: string;
}

export class ContactsAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'ContactsAuthError';
    this.status = status;
  }
}

const PEOPLE_API_BASE = 'https://people.googleapis.com/v1';

async function handleContactsResponse(res: Response): Promise<Response> {
  if (res.status === 401 || res.status === 403) {
    const body = await res.text().catch(() => '');
    throw new ContactsAuthError(
      body.includes('insufficient') || body.includes('Scope')
        ? 'Google Contacts permissions expired or need re-authorization. Please sign in with Google.'
        : 'Google Contacts session expired. Please sign in with Google again.',
      res.status,
    );
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    let parsedMessage = text;
    try {
      const json = JSON.parse(text) as { error?: { message?: string } };
      if (json?.error?.message) parsedMessage = json.error.message;
    } catch {
      // Keep raw text
    }
    throw new Error(parsedMessage || `Google Contacts request failed (HTTP ${res.status}).`);
  }
  return res;
}

export async function searchGoogleContacts(
  accessToken: string,
  query?: string,
): Promise<GoogleContactItem[]> {
  const params = new URLSearchParams({
    personFields: 'names,emailAddresses,phoneNumbers',
    pageSize: '50',
  });

  const res = await fetch(`${PEOPLE_API_BASE}/people/me/connections?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await handleContactsResponse(res);
  const data = (await res.json()) as {
    connections?: Array<{
      resourceName?: string;
      names?: Array<{ displayName?: string }>;
      emailAddresses?: Array<{ value?: string }>;
      phoneNumbers?: Array<{ value?: string }>;
    }>;
  };

  const connections = Array.isArray(data.connections) ? data.connections : [];
  const contacts: GoogleContactItem[] = connections.map((c) => ({
    resourceName: c.resourceName,
    name: c.names?.[0]?.displayName || 'Unnamed Contact',
    email: c.emailAddresses?.[0]?.value,
    phone: c.phoneNumbers?.[0]?.value,
  }));

  if (!query || !query.trim()) {
    return contacts;
  }

  const q = query.toLowerCase().trim();
  return contacts.filter(
    (item) =>
      (item.name && item.name.toLowerCase().includes(q)) ||
      (item.email && item.email.toLowerCase().includes(q)) ||
      (item.phone && item.phone.toLowerCase().includes(q)),
  );
}
