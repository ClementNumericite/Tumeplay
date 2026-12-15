import { PILOTAGE_SCHEMA } from "./views";

export const DEFAULT_READONLY_ROLE = "pilotage_lecture";

const IDENTIFIER = /^[a-z_][a-z0-9_]{0,62}$/;

export function assertIdentifier(name: string): string {
  if (!IDENTIFIER.test(name)) throw new RangeError(`Invalid SQL identifier: ${name}`);
  return name;
}

function literal(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

/**
 * Login role that can only read the `pilotage` schema: no access to the Payload tables, read-only
 * transactions, and SELECT granted on the views recreated later by `owner`.
 */
export function readonlyRoleSql(input: {
  role: string;
  password: string;
  database: string;
  owner: string;
}): string {
  const role = assertIdentifier(input.role);
  const owner = assertIdentifier(input.owner);
  const database = assertIdentifier(input.database);
  if (input.password.length < 16)
    throw new RangeError("The read-only password needs 16 characters");
  const password = literal(input.password);
  return `
do $$
begin
  if not exists (select 1 from pg_roles where rolname = ${literal(role)}) then
    execute format('create role %I login password %L', ${literal(role)}, ${password});
  else
    execute format('alter role %I login password %L', ${literal(role)}, ${password});
  end if;
end $$;
alter role ${role} nosuperuser nocreatedb nocreaterole noinherit;
alter role ${role} set default_transaction_read_only = on;
alter role ${role} set search_path = ${PILOTAGE_SCHEMA};
alter role ${role} set statement_timeout = '30s';
grant connect on database ${database} to ${role};
create schema if not exists ${PILOTAGE_SCHEMA};
revoke all on schema public from ${role};
revoke all on all tables in schema public from ${role};
grant usage on schema ${PILOTAGE_SCHEMA} to ${role};
grant select on all tables in schema ${PILOTAGE_SCHEMA} to ${role};
alter default privileges for role ${owner} in schema ${PILOTAGE_SCHEMA} grant select on tables to ${role};`;
}
