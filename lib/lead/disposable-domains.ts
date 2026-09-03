/**
 * Known disposable/temp-mail domains — rejected outright before we even send
 * a verification code, since nobody reads mail sent there. Not exhaustive
 * (new ones appear constantly); it's a free first filter, not the whole
 * defense. The verification code is what actually proves an address is
 * real and reachable.
 */
const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamail.info",
  "guerrillamail.biz",
  "guerrillamail.de",
  "sharklasers.com",
  "grr.la",
  "10minutemail.com",
  "10minutemail.net",
  "20minutemail.com",
  "temp-mail.org",
  "tempmail.com",
  "tempmail.net",
  "tempmailo.com",
  "tempmail.dev",
  "throwawaymail.com",
  "yopmail.com",
  "yopmail.net",
  "yopmail.fr",
  "getnada.com",
  "mailnesia.com",
  "mailcatch.com",
  "maildrop.cc",
  "trashmail.com",
  "trashmail.net",
  "fakeinbox.com",
  "dispostable.com",
  "mytemp.email",
  "moakt.com",
  "mohmal.com",
  "emailondeck.com",
  "spamgourmet.com",
  "mintemail.com",
  "mailsac.com",
  "inboxkitten.com",
  "tempinbox.com",
  "burnermail.io",
  "discard.email",
  "discardmail.com",
  "spambog.com",
  "mailpoof.com",
  "1secmail.com",
  "1secmail.net",
  "1secmail.org",
  "crazymailing.com",
  "email-fake.com",
  "harakirimail.com",
  "luxusmail.org",
  "tempr.email",
  "tmail.ws",
  "tmpmail.org",
  "tmpmail.net",
  "tmpbox.net",
]);

export function isDisposableEmail(email: string): boolean {
  const at = email.lastIndexOf("@");
  if (at === -1) return false;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return DISPOSABLE_DOMAINS.has(domain);
}
