export const DEFAULT_TEST_DATABASE_URI =
  "postgresql://tumeplay:tumeplay@127.0.0.1:5432/tumeplay_test";

/** The database integration tests may drop: TEST_DATABASE_URI, refused unless its name ends with "_test". */
export function testDatabaseUri(): string {
  const uri = process.env.TEST_DATABASE_URI || DEFAULT_TEST_DATABASE_URI;
  const name = decodeURIComponent(new URL(uri).pathname.slice(1));
  if (!name.endsWith("_test")) {
    throw new Error(
      `Refusing to run integration tests against database "${name}": its name must end with "_test".`,
    );
  }
  return uri;
}
