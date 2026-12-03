import type {
  HttpRequest,
  HttpResponse,
  IHttpTransport,
} from '../../application/ports';

/** Layer 4 HTTP transport backed by the runtime Fetch API. */
export class FetchHttpTransport implements IHttpTransport {
  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  async send(request: HttpRequest): Promise<HttpResponse> {
    const response = await this.fetchImpl(request.url, {
      method: request.method,
      headers: request.headers,
      ...(request.body !== undefined ? { body: request.body } : {}),
    });

    const text = await response.text();
    let body: unknown;
    if (text.length > 0) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }

    return { status: response.status, body };
  }
}
