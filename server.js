// Servidor de sinalização: só apresenta um aparelho ao outro. O vídeo não passa por aqui.
const express = require('express');
const { createServer } = require('http');
const { WebSocketServer } = require('ws');

const app = express();
app.use(express.static('public'));
const server = createServer(app);
const wss = new WebSocketServer({ server });
const salas = new Map(); // código da sala -> Set com até 2 conexões

wss.on('connection', (ws) => {
  let sala = null;
  const outros = () => [...(salas.get(sala) || [])].filter((c) => c !== ws);
  const enviar = (destino, msg) => destino.send(JSON.stringify(msg));

  const sair = () => {
    if (!sala) return;
    outros().forEach((c) => enviar(c, { type: 'saiu' }));
    salas.get(sala).delete(ws);
    if (!salas.get(sala).size) salas.delete(sala);
    sala = null;
  };

  ws.on('message', (dados) => {
    let msg;
    try { msg = JSON.parse(dados); } catch { return; }
    if (!msg) return;

    if (msg.type === 'entrar') {
      sair();
      const membros = salas.get(msg.sala) || new Set();
      if (membros.size >= 2) return enviar(ws, { type: 'cheia' });
      sala = msg.sala;
      salas.set(sala, membros.add(ws));
      // quem já estava na sala inicia a conexão
      outros().forEach((c) => enviar(c, { type: 'chegou' }));
    } else if (msg.type === 'sair') {
      sair();
    } else {
      outros().forEach((c) => enviar(c, msg)); // offer, answer, ice
    }
  });
  ws.on('close', sair);
});

server.listen(process.env.PORT || 3000, () => console.log('Abra http://localhost:3000'));
