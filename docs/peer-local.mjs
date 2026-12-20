import { PeerServer } from 'peer';
PeerServer({ port: 9000, path: '/', host: '127.0.0.1' }, s => console.log('peer up', s.address()));
