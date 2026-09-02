/**
 * Runs once when the server process starts — the standard Next.js hook for
 * exactly this kind of process-wide setup.
 *
 * Why this exists: `next start` is one long-lived Node process serving every
 * visitor, unlike serverless where a crash only kills one invocation. An
 * uncaught exception or unhandled rejection ANYWHERE — a background
 * fire-and-forget call, a stray bug in a rarely-hit code path, a library
 * throwing something unexpected — otherwise takes the whole site down for
 * every current visitor, not just whoever triggered it. Railway restarts a
 * crashed process (railway.toml, ON_FAILURE), but that's brief downtime per
 * crash and only 3 retries before it gives up entirely.
 *
 * Node's own guidance is that an uncaught exception can leave the process in
 * an undefined state and the "correct" response is to crash and restart
 * fresh. That's the right call for a lot of services. It's the wrong
 * trade-off here: this app is a stateless request handler with no
 * long-lived in-memory state that a bug could meaningfully corrupt (the
 * in-memory audit/lead stores are themselves only a local-dev fallback —
 * production runs on Supabase), so logging and continuing to serve
 * everyone else is far better for uptime than crash-looping on a bug that
 * only one visitor's request happened to trigger.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  process.on("uncaughtException", (err) => {
    console.error("[fatal] uncaughtException (process kept alive):", err);
  });

  process.on("unhandledRejection", (reason) => {
    console.error("[fatal] unhandledRejection (process kept alive):", reason);
  });
}
