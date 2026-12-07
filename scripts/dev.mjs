import worker from '../dist/server/index.js';
import {createBackend,createHttpServer} from '../backend/server.mjs';
const backend=createBackend({worker});
const server=createHttpServer(backend);
server.listen(4173,'127.0.0.1',()=>console.log('Russo + MongoDB backend: http://localhost:4173'));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{server.close();backend.close().finally(()=>process.exit(0));});
