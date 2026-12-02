// Vercel serverless entry: every /api/* request is rewritten here (see vercel.json)
// and handled by the same Express app used in local/PM2 deployments.
import app from '../server.js';

export default app;
