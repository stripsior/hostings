import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { pool } from "./pg";

const adminDiscordIds = (process.env.ADMIN_DISCORD_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);

export const auth = betterAuth({
  database: pool,
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  socialProviders: {
    discord: {
      clientId: process.env.DISCORD_CLIENT_ID as string,
      clientSecret: process.env.DISCORD_CLIENT_SECRET as string,
    },
  },
  plugins: [admin()],
  databaseHooks: {
    account: {
      create: {
        // ponytail: env-var allowlist bootstraps the first admin(s) on their first Discord
        // sign-in — no manual DB edit needed. Promote further admins via the admin panel.
        after: async (account) => {
          if (account.providerId === "discord" && adminDiscordIds.includes(account.accountId)) {
            await pool.query(`UPDATE "user" SET role = 'admin' WHERE id = $1`, [account.userId]);
          }
        },
      },
    },
  },
});
