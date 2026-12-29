const $ = (id) => document.getElementById(id);
const config = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
let ws, pc, stream;

const status = (texto) => { $('status').textContent = texto; };
const enviar = (msg) => ws.send(JSON.stringify(msg));

function emChamada(sim) {
  $('inicio').hidden = sim;
  $('chamada').hidden = !sim;
}

// sem letras e números que se confundem (0/O, 1/I)
function gerarCodigo() {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => letras[n % letras.length]).join('');
}

function fecharPar() {
  pc?.close();
  pc = null;
  $('remoto').srcObject = null;
}

function criarPar() {
  fecharPar();
  pc = new RTCPeerConnection(config);
  stream.getTracks().forEach((t) => pc.addTrack(t, stream));
  pc.ontrack = (e) => { $('remoto').srcObject = e.streams[0]; };
  pc.onicecandidate = (e) => e.candidate && enviar({ type: 'ice', candidate: e.candidate });
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'connected') status('');
    if (pc.connectionState === 'failed') status('Não conectou. Saia e entre de novo.');
  };
}

async function tratar(msg) {
  if (msg.type === 'chegou') {
    criarPar();
    await pc.setLocalDescription(await pc.createOffer());
    enviar({ type: 'offer', sdp: pc.localDescription });
  } else if (msg.type === 'offer') {
    criarPar();
    await pc.setRemoteDescription(msg.sdp);
    await pc.setLocalDescription(await pc.createAnswer());
    enviar({ type: 'answer', sdp: pc.localDescription });
  } else if (msg.type === 'answer') {
    await pc.setRemoteDescription(msg.sdp);
  } else if (msg.type === 'ice') {
    await pc?.addIceCandidate(msg.candidate);
  } else if (msg.type === 'saiu') {
    fecharPar();
    status('A outra pessoa saiu. Aguardando...');
  } else if (msg.type === 'cheia') {
    sair('Essa sala já tem duas pessoas.');
  }
}

function sair(texto = 'Você saiu da chamada.') {
  if (ws) { ws.onclose = null; ws.close(); ws = null; }
  fecharPar();
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  $('local').srcObject = null;
  emChamada(false);
  $('erro').textContent = texto;
}

async function entrar(sala) {
  $('erro').textContent = '';
  $('criar').disabled = $('entrar').disabled = true;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { max: 30 } },
      audio: { echoCancellation: true, noiseSuppression: true },
    });
  } catch {
    $('erro').textContent = 'Sem acesso à câmera ou ao microfone. Libere a permissão e tente de novo.';
    return;
  } finally {
    $('criar').disabled = $('entrar').disabled = false;
  }
  $('numero').textContent = sala;
  $('copiar').textContent = 'Copiar código';
  $('mic').classList.remove('desligado');
  $('cam').classList.remove('desligado');
  $('local').srcObject = stream;
  $('mic').textContent = 'Desligar microfone';
  $('cam').textContent = 'Desligar câmera';
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  let fila = Promise.resolve(); // trata as mensagens uma de cada vez, em ordem
  ws.onopen = () => { enviar({ type: 'entrar', sala }); emChamada(true); status('Aguardando a outra pessoa...'); };
  ws.onmessage = (e) => { fila = fila.then(() => tratar(JSON.parse(e.data))).catch(console.error); };
  ws.onclose = () => sair('Conexão com o servidor perdida.');
};

function alternar(botao, faixa, nome) {
  faixa.enabled = !faixa.enabled;
  botao.classList.toggle('desligado', !faixa.enabled);
  botao.textContent = `${faixa.enabled ? 'Desligar' : 'Ligar'} ${nome}`;
}
$('mic').onclick = () => alternar($('mic'), stream.getAudioTracks()[0], 'microfone');
$('cam').onclick = () => alternar($('cam'), stream.getVideoTracks()[0], 'câmera');
$('sair').onclick = () => sair();

$('criar').onclick = () => entrar(gerarCodigo());
$('entrar').onclick = () => {
  const sala = $('codigo').value.trim().toUpperCase();
  if (sala.length !== 6) { $('erro').textContent = 'O código tem 6 caracteres.'; return; }
  entrar(sala);
};
$('codigo').onkeydown = (e) => { if (e.key === 'Enter') $('entrar').click(); };
$('copiar').onclick = async () => {
  await navigator.clipboard.writeText($('numero').textContent);
  $('copiar').textContent = 'Copiado!';
};
