import { SERVER_PORT } from "@ltt/shared";
import { startServer } from "./app.ts";

const port = Number(process.env.PORT) || SERVER_PORT;
await startServer(port);
console.log(`Elaria siap di http://localhost:${port}`);
