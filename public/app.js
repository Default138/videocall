const $ = (id) => document.getElementById(id);
const config = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
let ws, pc, stream, tela;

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
  // se a tela estiver sendo compartilhada, ela vai no lugar da câmera
  stream.getTracks().forEach((t) => pc.addTrack(t.kind === 'video' && tela ? tela : t, stream));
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
  pararTela();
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
  prepararBotoes();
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

const enviarVideo = (faixa) => pc?.getSenders().find((s) => s.track?.kind === 'video')?.replaceTrack(faixa);

async function prepararBotoes() {
  const cameras = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
  $('trocar').hidden = cameras.length < 2;
  // o navegador do celular não compartilha a tela
  $('tela').hidden = !navigator.mediaDevices.getDisplayMedia || /Android|iPhone|iPad/i.test(navigator.userAgent);
  espelhar();
}

// só a câmera frontal/webcam aparece espelhada
function espelhar() {
  const lado = stream?.getVideoTracks()[0]?.getSettings().facingMode;
  $('local').style.transform = lado === 'environment' ? 'none' : '';
}

async function proximaCamera() {
  const atual = stream.getVideoTracks()[0];
  const { deviceId, facingMode } = atual.getSettings();
  let escolha;
  if (facingMode) { // celular: alterna frontal e traseira
    escolha = { facingMode: { exact: facingMode === 'user' ? 'environment' : 'user' } };
  } else { // PC: passa para a próxima da lista
    const cameras = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
    const i = cameras.findIndex((c) => c.deviceId === deviceId);
    escolha = { deviceId: { exact: cameras[(i + 1) % cameras.length].deviceId } };
  }
  const abrir = async (video) => (await navigator.mediaDevices.getUserMedia({ video })).getVideoTracks()[0];
  atual.stop(); // muitos celulares não abrem duas câmeras ao mesmo tempo
  let nova;
  try {
    nova = await abrir({ ...escolha, width: { ideal: 1280 }, height: { ideal: 720 } });
  } catch {
    $('status').textContent = 'Não consegui abrir a outra câmera.';
    nova = await abrir({ deviceId });
  }
  if (!stream) return nova.stop(); // saiu da chamada durante a troca
  nova.enabled = atual.enabled;
  stream.removeTrack(atual);
  stream.addTrack(nova);
  $('local').srcObject = stream;
  if (!tela) await enviarVideo(nova);
  espelhar();
}

function pararTela() {
  if (!tela) return;
  tela.stop();
  tela = null;
  $('tela').textContent = 'Compartilhar tela';
  enviarVideo(stream.getVideoTracks()[0]);
}

$('trocar').onclick = async () => {
  $('trocar').disabled = true;
  try { await proximaCamera(); } finally { $('trocar').disabled = false; }
};

$('tela').onclick = async () => {
  if (tela) return pararTela();
  let captura;
  try {
    captura = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { max: 30 } } });
  } catch { return; } // cancelou a escolha
  if (!stream) return captura.getTracks().forEach((t) => t.stop());
  tela = captura.getVideoTracks()[0];
  tela.onended = pararTela; // botão "parar de compartilhar" do navegador
  await enviarVideo(tela);
  $('tela').textContent = 'Parar de compartilhar';
};
