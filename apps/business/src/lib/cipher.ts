// MeetMyPets field encryption (business-backend.md §8): AES-256-GCM, 12-byte nonce, 16-byte tag, "v1:" prefix.

const PREFIX = "v1:";
const enc = new TextEncoder();

export function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const bin = atob(value);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function importKey(raw: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function seal(key: CryptoKey, plain: Uint8Array<ArrayBuffer>, aad: string): Promise<Uint8Array<ArrayBuffer>> {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, additionalData: enc.encode(aad), tagLength: 128 }, key, plain));
  const out = new Uint8Array(nonce.length + sealed.length);
  out.set(nonce);
  out.set(sealed, nonce.length);
  return out;
}

export async function encryptText(key: CryptoKey, text: string, aad: string): Promise<string> {
  return PREFIX + toBase64(await seal(key, enc.encode(text), aad));
}

export async function decryptText(key: CryptoKey, value: string, aad: string): Promise<string> {
  if (!value.startsWith(PREFIX)) throw new Error("not a v1 value");
  const raw = fromBase64(value.slice(PREFIX.length));
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12), additionalData: enc.encode(aad), tagLength: 128 }, key, raw.slice(12));
  return new TextDecoder().decode(plain);
}

export async function encryptFile(key: CryptoKey, bytes: Uint8Array<ArrayBuffer>, aad: string): Promise<Uint8Array<ArrayBuffer>> {
  const body = await seal(key, bytes, aad);
  const out = new Uint8Array(PREFIX.length + body.length);
  out.set(enc.encode(PREFIX));
  out.set(body, PREFIX.length);
  return out;
}

export const ownerNameAad = (accountId: string, businessId: string) =>
  `account:${accountId.toLowerCase()}:business:${businessId.toLowerCase()}:owner_name`;

export const documentAad = (accountId: string, businessId: string, documentId: string) =>
  `account:${accountId.toLowerCase()}:business:${businessId.toLowerCase()}:document:${documentId.toLowerCase()}`;
