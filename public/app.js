const $ = (id) => document.getElementById(id);
const config = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
const modoAndroid = /Android/i.test(navigator.userAgent);
let ws, pc, stream, tela;

document.body.classList.toggle('android-app', modoAndroid);

const setStatus = (texto) => { $('status').textContent = texto; };
const enviar = (msg) => {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
};

function emChamada(sim) {
  $('inicio').hidden = sim;
  $('chamada').hidden = !sim;
}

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
  stream.getTracks().forEach((t) => pc.addTrack(t.kind === 'video' && tela ? tela : t, stream));
  pc.ontrack = (e) => { $('remoto').srcObject = e.streams[0]; };
  pc.onicecandidate = (e) => e.candidate && enviar({ type: 'ice', candidate: e.candidate });
  pc.onconnectionstatechange = () => {
    if (pc?.connectionState === 'connected') setStatus('');
    if (pc?.connectionState === 'failed') setStatus('Não conectou. Saia e entre de novo.');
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
    setStatus('A outra pessoa saiu. Aguardando...');
  } else if (msg.type === 'cheia') {
    sair('Essa sala já tem duas pessoas.');
  }
}

function sair(texto = 'Você saiu da chamada.') {
  if (ws) {
    ws.onclose = null;
    ws.close();
    ws = null;
  }
  fecharPar();
  pararTela();
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  $('local').srcObject = null;
  fecharMenus();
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
  $('local').srcObject = stream;
  atualizarBotao($('mic'), stream.getAudioTracks()[0]?.enabled, 'microfone');
  atualizarBotao($('cam'), stream.getVideoTracks()[0]?.enabled, 'câmera');
  await prepararBotoes();

  ws = new WebSocket((location.protocol === 'https:' ? 'wss' : 'ws') + '://' + location.host);
  let fila = Promise.resolve();
  ws.onopen = () => {
    enviar({ type: 'entrar', sala });
    emChamada(true);
    setStatus('Aguardando a outra pessoa...');
  };
  ws.onmessage = (e) => {
    fila = fila.then(() => tratar(JSON.parse(e.data))).catch((erro) => {
      console.error(erro);
      setStatus('Ocorreu um erro na conexão da chamada.');
    });
  };
  ws.onclose = () => sair('Conexão com o servidor perdida.');
}

function atualizarBotao(botao, ligado, nome) {
  if (!botao || ligado === undefined) return;
  botao.classList.toggle('desligado', !ligado);
  botao.textContent = (ligado ? 'Desligar ' : 'Ligar ') + nome;
}

function alternar(botao, faixa, nome) {
  if (!faixa) return;
  faixa.enabled = !faixa.enabled;
  atualizarBotao(botao, faixa.enabled, nome);
}

$('mic').onclick = () => alternar($('mic'), stream?.getAudioTracks()[0], 'microfone');
$('cam').onclick = () => alternar($('cam'), stream?.getVideoTracks()[0], 'câmera');
$('sair').onclick = () => sair();

$('criar').onclick = () => entrar(gerarCodigo());
$('entrar').onclick = () => {
  const sala = $('codigo').value.trim().toUpperCase();
  if (sala.length !== 6) {
    $('erro').textContent = 'O código tem 6 caracteres.';
    return;
  }
  entrar(sala);
};
$('codigo').onkeydown = (e) => { if (e.key === 'Enter') $('entrar').click(); };
$('copiar').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('numero').textContent);
    $('copiar').textContent = 'Copiado!';
  } catch {
    setStatus('Não foi possível copiar o código.');
  }
};

function fecharMenus() {
  for (const [botaoId, painelId] of [['mic-menu-toggle', 'mic-menu'], ['cam-menu-toggle', 'cam-menu']]) {
    const botao = $(botaoId);
    const painel = $(painelId);
    if (!botao || !painel) continue;
    painel.hidden = true;
    botao.setAttribute('aria-expanded', 'false');
  }
}

function configurarMenu(botaoId, painelId) {
  const botao = $(botaoId);
  const painel = $(painelId);
  botao.onclick = (evento) => {
    evento.stopPropagation();
    const abrir = painel.hidden;
    fecharMenus();
    painel.hidden = !abrir;
    botao.setAttribute('aria-expanded', String(abrir));
  };
}

configurarMenu('mic-menu-toggle', 'mic-menu');
configurarMenu('cam-menu-toggle', 'cam-menu');
document.addEventListener('click', (evento) => {
  if (!evento.target.closest('.device-control')) fecharMenus();
});

function preencherDispositivos(select, dispositivos, prefixo, selecionado) {
  const valorAnterior = select.value || selecionado;
  select.replaceChildren();
  dispositivos.forEach((dispositivo, indice) => {
    const opcao = document.createElement('option');
    opcao.value = dispositivo.deviceId;
    opcao.textContent = dispositivo.label || (prefixo + ' ' + (indice + 1));
    select.appendChild(opcao);
  });
  if (valorAnterior && dispositivos.some((d) => d.deviceId === valorAnterior)) {
    select.value = valorAnterior;
  } else if (selecionado && dispositivos.some((d) => d.deviceId === selecionado)) {
    select.value = selecionado;
  }
}

async function atualizarDispositivos() {
  if (!navigator.mediaDevices?.enumerateDevices) return;
  try {
    const dispositivos = await navigator.mediaDevices.enumerateDevices();
    const microfones = dispositivos.filter((d) => d.kind === 'audioinput');
    const cameras = dispositivos.filter((d) => d.kind === 'videoinput');
    const microfoneAtual = stream?.getAudioTracks()[0]?.getSettings().deviceId;
    const cameraAtual = stream?.getVideoTracks()[0]?.getSettings().deviceId;

    preencherDispositivos($('mic-select'), microfones, 'Microfone', microfoneAtual);
    preencherDispositivos($('cam-select'), cameras, 'Câmera', cameraAtual);

    $('mic-menu-toggle').hidden = modoAndroid || microfones.length < 2;
    $('cam-menu-toggle').hidden = modoAndroid || cameras.length < 2;
    $('trocar').hidden = !modoAndroid || cameras.length < 2;
    if (modoAndroid) fecharMenus();
  } catch (erro) {
    console.warn('Não foi possível listar os dispositivos de mídia:', erro);
  }
}

let observandoDispositivos = false;

async function prepararBotoes() {
  $('tela').hidden = !navigator.mediaDevices.getDisplayMedia || modoAndroid;
  await atualizarDispositivos();
  if (!observandoDispositivos && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', atualizarDispositivos);
    observandoDispositivos = true;
  }
  espelhar();
}

function espelhar() {
  const lado = stream?.getVideoTracks()[0]?.getSettings().facingMode;
  $('local').style.transform = lado === 'environment' ? 'none' : '';
}

async function abrirCamera(video) {
  const captura = await navigator.mediaDevices.getUserMedia({ video, audio: false });
  const faixa = captura.getVideoTracks()[0];
  if (!faixa) throw new Error('A câmera não retornou uma faixa de vídeo.');
  return faixa;
}

async function substituirCamera(nova) {
  const antiga = stream?.getVideoTracks()[0];
  if (!stream || !nova) {
    nova?.stop();
    return;
  }

  nova.enabled = antiga ? antiga.enabled : true;
  try {
    // Durante o compartilhamento, a faixa enviada continua sendo a tela.
    // A câmera local é atualizada para voltar a ela quando o compartilhamento terminar.
    if (!tela) {
      const emissor = pc?.getSenders().find((s) => s.track?.kind === 'video');
      if (emissor) await emissor.replaceTrack(nova);
    }
  } catch (erro) {
    nova.stop();
    throw erro;
  }

  if (antiga) {
    stream.removeTrack(antiga);
    antiga.stop();
  }
  stream.addTrack(nova);
  $('local').srcObject = stream;
  atualizarBotao($('cam'), nova.enabled, 'câmera');
  espelhar();
}

async function trocarCameraPorDispositivo(deviceId) {
  const atual = stream?.getVideoTracks()[0];
  if (!deviceId || !atual || deviceId === atual.getSettings().deviceId) return;
  const nova = await abrirCamera({
    deviceId: { exact: deviceId },
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { max: 30 }
  });
  await substituirCamera(nova);
  await atualizarDispositivos();
  setStatus('');
}

async function trocarMicrofonePorDispositivo(deviceId) {
  const atual = stream?.getAudioTracks()[0];
  if (!deviceId || !atual || deviceId === atual.getSettings().deviceId) return;

  const captura = await navigator.mediaDevices.getUserMedia({
    audio: {
      deviceId: { exact: deviceId },
      echoCancellation: true,
      noiseSuppression: true
    },
    video: false
  });
  const nova = captura.getAudioTracks()[0];
  if (!nova) throw new Error('O dispositivo não retornou áudio.');
  nova.enabled = atual.enabled;

  try {
    const emissor = pc?.getSenders().find((s) => s.track === atual);
    if (emissor) await emissor.replaceTrack(nova);
  } catch (erro) {
    nova.stop();
    throw erro;
  }

  stream.removeTrack(atual);
  stream.addTrack(nova);
  atual.stop();
  atualizarBotao($('mic'), nova.enabled, 'microfone');
  await atualizarDispositivos();
  setStatus('');
}

$('cam-select').onchange = async () => {
  const deviceId = $('cam-select').value;
  fecharMenus();
  try {
    await trocarCameraPorDispositivo(deviceId);
  } catch (erro) {
    console.error(erro);
    setStatus('Não consegui abrir essa câmera. A câmera atual foi mantida.');
    await atualizarDispositivos();
  }
};

$('mic-select').onchange = async () => {
  const deviceId = $('mic-select').value;
  fecharMenus();
  try {
    await trocarMicrofonePorDispositivo(deviceId);
  } catch (erro) {
    console.error(erro);
    setStatus('Não consegui abrir esse microfone. O microfone atual foi mantido.');
    await atualizarDispositivos();
  }
};

async function proximaCamera() {
  const atual = stream?.getVideoTracks()[0];
  if (!atual) return;

  const configuracaoAtual = atual.getSettings();
  const idAtual = configuracaoAtual.deviceId;
  const ladoAtual = configuracaoAtual.facingMode;
  const proximoLado = ladoAtual === 'environment' ? 'user' : 'environment';
  const ligada = atual.enabled;
  const abrir = () => abrirCamera({
    facingMode: { exact: proximoLado },
    width: { ideal: 1280 },
    height: { ideal: 720 }
  });

  let nova;
  try {
    // Primeiro tenta abrir a outra câmera sem interromper a atual.
    nova = await abrir();
  } catch {
    // Alguns aparelhos Android não permitem duas câmeras abertas ao mesmo tempo.
    atual.stop();
    try {
      nova = await abrir();
    } catch {
      // Se a troca falhar, tenta restaurar a câmera anterior.
      try {
        const restaurada = await abrirCamera(idAtual ? { deviceId: { exact: idAtual } } : {
          facingMode: { ideal: ladoAtual || 'user' }
        });
        restaurada.enabled = ligada;
        await substituirCamera(restaurada);
      } catch {
        setStatus('Não consegui trocar a câmera nem reabrir a câmera anterior. Verifique a permissão da câmera.');
      }
      return;
    }
  }

  nova.enabled = ligada;
  await substituirCamera(nova);
  await atualizarDispositivos();
  setStatus('');
}

$('trocar').onclick = async () => {
  $('trocar').disabled = true;
  try {
    await proximaCamera();
  } finally {
    $('trocar').disabled = false;
  }
};

async function enviarVideo(faixa) {
  const emissor = pc?.getSenders().find((s) => s.track?.kind === 'video');
  if (emissor) await emissor.replaceTrack(faixa || null);
}

async function pararTela() {
  if (!tela) return;
  const compartilhada = tela;
  tela = null;
  compartilhada.onended = null;
  compartilhada.stop();
  $('tela').textContent = 'Compartilhar tela';
  const camera = stream?.getVideoTracks()[0];
  if (camera) {
    try {
      await enviarVideo(camera);
    } catch (erro) {
      console.warn('Não foi possível voltar para a câmera:', erro);
    }
  }
}

$('tela').onclick = async () => {
  if (tela) return pararTela();
  let captura;
  try {
    captura = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { max: 30 } } });
  } catch {
    return;
  }
  if (!stream) return captura.getTracks().forEach((t) => t.stop());
  const novaTela = captura.getVideoTracks()[0];
  try {
    await enviarVideo(novaTela);
    tela = novaTela;
    tela.onended = pararTela;
    $('tela').textContent = 'Parar de compartilhar';
  } catch (erro) {
    captura.getTracks().forEach((t) => t.stop());
    setStatus('Não foi possível iniciar o compartilhamento de tela.');
  }
};
