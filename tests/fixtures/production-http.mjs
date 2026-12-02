import http from "node:http";
import next from "next";

const app = next({ dev: false, hostname: "localhost", port: 3000 });
await app.prepare();
const server = http.createServer(app.getRequestHandler());
server.listen(process.argv[2], () => process.send("ready"));
