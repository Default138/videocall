<div align="center">
  <img src="./icon.png" alt="Ícone VideoCall" width="120" />
  <h1>VideoCall</h1>
  <p>App simples de videochamada para duas pessoas via WebRTC, disponível na Web, Windows (.exe) e Android (.apk).</p>

  <p>
    <a href="https://videocall-c4ok.onrender.com/"><strong>Acessar Versão Web</strong></a> •
    <a href="https://github.com/Default138/videocall/releases/latest/download/VideoCall-Setup.exe"><strong>Baixar para Windows (.exe)</strong></a> •
    <a href="https://github.com/Default138/videocall/releases/latest/download/VideoCall.apk"><strong>Baixar para Android (.apk)</strong></a>
  </p>
</div>

---

## Funcionalidades

- Videochamada em tempo real para duas pessoas (WebRTC)
- Conexão entre PC e celular em redes diferentes (com suporte a servidor TURN)
- Troca de câmera e compartilhamento de tela
- Instaladores prontos para **Windows** (Electron) e **Android** (Capacitor)

## Downloads

Você também pode conferir todas as versões na aba [Releases](https://github.com/Default138/videocall/releases/latest):

| Plataforma | Acesso / Download | Observações |
| :--- | :--- | :--- |
| **Web (Navegador)** | [videocall-c4ok.onrender.com](https://videocall-c4ok.onrender.com/) | Funciona direto no navegador, sem instalação. |
| **Windows (PC)** | [VideoCall-Setup.exe](https://github.com/Default138/videocall/releases/latest/download/VideoCall-Setup.exe) | Se o Windows SmartScreen exibir um alerta, clique em **Mais informações > Executar mesmo assim**. |
| **Android (Celular)** | [VideoCall.apk](https://github.com/Default138/videocall/releases/latest/download/VideoCall.apk) | Permita a instalação de fontes desconhecidas e aceite o acesso à **Câmera** e ao **Microfone** na primeira abertura. |

> **Aviso sobre a primeira conexão:** Como o servidor roda no plano gratuito do Render, ele entra em repouso após períodos sem uso. A primeira abertura pode levar cerca de 50 segundos enquanto o servidor acorda.

## Como usar

1. Abra o aplicativo no Windows, no Android ou no navegador.
2. Digite um código de sala e compartilhe o mesmo código com a outra pessoa.
3. Aceite as permissões de câmera e microfone para entrar na chamada.

## Rodar localmente

```bash
npm install
npm start
```

Abra `http://localhost:3000` em duas abas e entre com o mesmo código. Use fones ou mute uma aba para evitar microfonia.

## Gerar novas versões (.exe e .apk)

Os instaladores são compilados e publicados automaticamente pelo **GitHub Actions**:

1. Abra a aba **Actions** do repositório.
2. Selecione **Gerar Instaladores (.exe e .apk)**.
3. Clique em **Run workflow**, informe a nova tag de versão (ex.: `v1.0.1`) e confirme.

## Etapas do projeto

- [x] Chamada entre duas abas
- [x] Troca de câmera e compartilhamento de tela
- [x] Servidor online (PC e celular em redes diferentes, com TURN)
- [x] Empacotar `.exe` (Electron) e `.apk` (Capacitor) com publicação em Releases
