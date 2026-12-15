import pg from "pg";

/** Connection string from the first variable set among `names`. */
export function connectionString(...names: readonly string[]): string {
  for (const name of names) {
    const value = process.env[name];
    if (value) return value;
  }
  throw new Error(`Set ${names.join(" or ")} to a PostgreSQL connection string.`);
}

export async function withClient<T>(
  uri: string,
  run: (client: pg.Client) => Promise<T>,
): Promise<T> {
  const client = new pg.Client({ connectionString: uri });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}
