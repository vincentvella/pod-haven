import { clerkEmail, deleteClerkUser, syncObject, syncRequest } from "tidesync/cloudflare";
import { definition } from "../sync/definition";
import migrations from "../sync/migrations.gen";

export class Account extends syncObject(definition, migrations) {}

type Env = {
  ACCOUNTS: DurableObjectNamespace<Account>;
  ISSUER: string;
  /** Worker secrets. */
  CLERK_SECRET_KEY: string;
  LOGIN_SECRET: string;
  /** Only for local runs with a stand-in for Clerk. */
  CLERK_API?: string;
};

export default {
  fetch: (req, env) =>
    syncRequest(req, {
      issuer: env.ISSUER,
      accounts: env.ACCOUNTS,
      loginSecret: env.LOGIN_SECRET,
      deleteUser: (user) => deleteClerkUser(user, env.CLERK_SECRET_KEY, env.CLERK_API),
      emailOf: (user) => clerkEmail(user, env.CLERK_SECRET_KEY, env.CLERK_API),
    }),
} satisfies ExportedHandler<Env>;
