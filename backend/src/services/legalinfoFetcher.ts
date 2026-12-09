import { env } from '../config/env.js';

const ALLOWED_HOSTS = new Set(['legalinfo.mn', 'www.legalinfo.mn']);

export class SourceFetchError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
  }
}

/** Зөвхөн legalinfo.mn-ийн нийтэд нээлттэй хуудсыг, нэг хүсэлтээр, хүлээлгийн хугацаатай татна. */
export async function fetchLegalinfoHtml(url: string, timeoutMs = 45000): Promise<string> {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || !ALLOWED_HOSTS.has(parsed.hostname)) {
    throw new SourceFetchError(`Зөвшөөрөгдөөгүй эх сурвалж: ${parsed.hostname}`);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': env.FETCH_USER_AGENT, Accept: 'text/html', 'Accept-Language': 'mn' },
      signal: controller.signal,
      redirect: 'follow'
    });
    if (!res.ok) throw new SourceFetchError(`Эх сурвалж ${res.status} хариу өглөө`, res.status);
    const html = await res.text();
    if (html.length < 5000 || !html.includes('maincontenter')) {
      throw new SourceFetchError('Эх сурвалжаас хуулийн эх олдсонгүй (хуудасны бүтэц өөрчлөгдсөн байж болзошгүй)');
    }
    return html;
  } catch (err) {
    if (err instanceof SourceFetchError) throw err;
    const msg = (err as Error).name === 'AbortError' ? 'Эх сурвалжид холбогдох хугацаа хэтэрлээ' : `Эх сурвалжид холбогдож чадсангүй: ${(err as Error).message}`;
    throw new SourceFetchError(msg);
  } finally {
    clearTimeout(timer);
  }
}
