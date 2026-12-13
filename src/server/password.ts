import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  );
}
export async function passwordHash(password: string) {
  const salt = randomBytes(24).toString('hex');
  return ['s1', salt, (await derive(password, salt)).toString('hex')].join(':');
}
export async function matches(password: string, hash?: string) {
  const [version, salt, value] = (hash || '').split(':');
  const key = await derive(password, salt || 'no-account');
  const expected = Buffer.from(value || '', 'hex');
  return version === 's1' && key.length === expected.length && timingSafeEqual(key, expected);
}
