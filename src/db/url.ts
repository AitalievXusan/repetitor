/** Neon выдаёт sslmode=require. Просим pg проверять сертификат полностью и явно, как он делает сейчас. */
export const strictSsl = (url: string) => url.replace(/sslmode=(require|prefer|verify-ca)\b/, 'sslmode=verify-full');
