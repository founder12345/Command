const enc = new TextEncoder();
const bytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const base = (a: Uint8Array) =>
  Array.from(a, (x) => String.fromCharCode(x)).join("");
const decode = (s: string) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
export async function derive(pass: string, salt = btoa(base(bytes(16)))) {
  const material = await crypto.subtle.importKey(
    "raw",
    enc.encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: decode(salt), hash: "SHA-256", iterations: 600000 },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { key, salt };
}
export async function seal(
  data: unknown,
  k: Awaited<ReturnType<typeof derive>>,
) {
  const iv = bytes(12);
  const box = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    k.key,
    enc.encode(JSON.stringify(data)),
  );
  return JSON.stringify({
    salt: k.salt,
    iv: btoa(base(iv)),
    box: btoa(base(new Uint8Array(box))),
  });
}
export async function open(raw: string, password: string) {
  const v = JSON.parse(raw),
    k = await derive(password, v.salt);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decode(v.iv) },
    k.key,
    decode(v.box),
  );
  return { k, data: JSON.parse(new TextDecoder().decode(plain)) };
}
