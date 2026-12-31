/**
 * Supplemental optional Worker Secret/Var typings kept separate from
 * wrangler-generated worker-configuration.d.ts so `cf-typegen` never erases them.
 */
interface Env {
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}
