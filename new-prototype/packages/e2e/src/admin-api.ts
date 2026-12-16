import { type APIRequestContext, request } from "@playwright/test";
import { env } from "./env";

type Doc = { id: number } & Record<string, unknown>;

/** The back-office REST API, signed in as a staff account (a Payload JWT in the header). */
export class AdminApi {
  private constructor(readonly http: APIRequestContext) {}

  /**
   * Payload keeps the sessions of an account in one array: two logins of the same account at the
   * same moment can drop each other's session. The global setup therefore signs in once and the
   * workers share that token.
   */
  static async token(email: string, password: string): Promise<string> {
    const anonymous = await request.newContext({ baseURL: env.baseURL });
    try {
      const response = await anonymous.post("/api/users/login", { data: { email, password } });
      if (!response.ok()) {
        throw new Error(`[e2e] back-office login refused for ${email}: ${response.status()}`);
      }
      return ((await response.json()) as { token: string }).token;
    } finally {
      await anonymous.dispose();
    }
  }

  static async withToken(token: string): Promise<AdminApi> {
    return new AdminApi(
      await request.newContext({
        baseURL: env.baseURL,
        extraHTTPHeaders: { Authorization: `JWT ${token}` },
      }),
    );
  }

  async list<T extends Doc>(collection: string, where: Record<string, unknown> = {}): Promise<T[]> {
    const params = new URLSearchParams({ depth: "0", limit: "500", pagination: "false" });
    for (const [field, value] of Object.entries(where)) {
      params.set(`where[${field}][equals]`, String(value));
    }
    const response = await this.http.get(`/api/${collection}?${params}`);
    await this.check(response, `GET ${collection}`);
    return ((await response.json()) as { docs: T[] }).docs;
  }

  async findOne<T extends Doc>(collection: string, where: Record<string, unknown>): Promise<T> {
    const [doc, ...others] = await this.list<T>(collection, where);
    if (!doc || others.length > 0) {
      throw new Error(`[e2e] expected one ${collection} matching ${JSON.stringify(where)}`);
    }
    return doc;
  }

  async create<T extends Doc>(collection: string, data: Record<string, unknown>): Promise<T> {
    const response = await this.http.post(`/api/${collection}?depth=0`, { data });
    await this.check(response, `POST ${collection}`);
    return ((await response.json()) as { doc: T }).doc;
  }

  async update<T extends Doc>(
    collection: string,
    id: number,
    data: Record<string, unknown>,
  ): Promise<T> {
    const response = await this.http.patch(`/api/${collection}/${id}?depth=0`, { data });
    await this.check(response, `PATCH ${collection}/${id}`);
    return ((await response.json()) as { doc: T }).doc;
  }

  async global<T>(slug: string): Promise<T> {
    const response = await this.http.get(`/api/globals/${slug}?depth=0`);
    await this.check(response, `GET globals/${slug}`);
    return (await response.json()) as T;
  }

  async updateGlobal(slug: string, data: Record<string, unknown>): Promise<void> {
    const response = await this.http.post(`/api/globals/${slug}?depth=0`, { data });
    await this.check(response, `POST globals/${slug}`);
  }

  async dispose(): Promise<void> {
    await this.http.dispose();
  }

  private async check(response: Awaited<ReturnType<APIRequestContext["get"]>>, label: string) {
    if (!response.ok()) {
      throw new Error(`[e2e] ${label}: ${response.status()} ${await response.text()}`);
    }
  }
}
