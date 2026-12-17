import type { IncomingMessage, ServerResponse } from "node:http";

// Only the serverless handler surface used here. Importing these types does
// not require installing a deployment CLI or its bundled build tools.
export interface VercelRequest extends IncomingMessage {
  body?: Record<string, unknown>;
  query: Record<string, string | string[] | undefined>;
}

export interface VercelResponse extends ServerResponse {
  status(code: number): this;
  json(body: unknown): this;
}
