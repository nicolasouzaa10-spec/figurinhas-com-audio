const $ = (id) => document.getElementById(id);

let modoConta = "login";
let usuarioAtual = null;

// EDITOR
let tokenVideo = null;
let posicaoVideo = { x: 50, y: 50 };
let modoMover = false;
let arrastando = false;
let ponteiroId = null;
let inicioArrasto = null;
let zoomPercent = 0;
let analisandoFoco = false;

// TRECHO DO VÍDEO
let duracaoOriginal = 0;
let inicioTrecho = 0;
let duracaoTrecho = 1;
let somPreviaAtivado = true;

window.obterSomPreviaAtivado = () => somPreviaAtivado;

// NOTIFICAÇÕES
let notificacoesCarregadas = [];
let fotoBase64Temp = null;

// ---------- LINK DOS TERMOS DE USO ----------

function adicionarLinkTermosUso() {
  if ($("linkTermosUso")) return;

  const estilo = document.createElement("style");
  estilo.id = "estiloLinkTermosUso";
  estilo.textContent = `
#rodapeTermosUso {
  width: 100%;
  padding: 24px 12px;
  margin-top: 30px;
  text-align: center;
  border-top: 1px solid rgba(255,255,255,.10);
}

#linkTermosUso {
  display: inline-block;
  color: #25d366;
  font-size: 14px;
  text-decoration: none;
  cursor: pointer;
}

#linkTermosUso:hover {
  text-decoration: underline;
}
`;

  document.head.appendChild(estilo);

  const rodape = document.createElement("footer");
  rodape.id = "rodapeTermosUso";

  const link = document.createElement("a");
  link.id = "linkTermosUso";
  link.href = "/termos-de-uso";
  link.textContent = "Termos de uso";

  rodape.appendChild(link);
  document.body.appendChild(rodape);
}

// ---------- PERFIL PÚBLICO E DADOS DA CONTA ----------

function formatarNomeUsuario(username) {
  const nome = String(username || "")
    .replace(/^@/, "")
    .trim();

  if (!nome) return "@usuario";

  return "@" + nome.charAt(0).toUpperCase() + nome.slice(1);
}

function formatarDataConta(data) {
  if (!data) return "Data indisponível";

  const dataConta = new Date(data);

  if (Number.isNaN(dataConta.getTime())) {
    return "Data indisponível";
  }

  return dataConta.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });
}

function adicionarEstiloPerfilPublico() {
  if ($("estiloPerfilPublico")) return;

  const estilo = document.createElement("style");
  estilo.id = "estiloPerfilPublico";

  estilo.textContent = `
.resumo-perfil {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 16px 0 24px;
}

.resumo-perfil-item {
  padding: 16px 12px;
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 12px;
  background: rgba(255,255,255,.04);
  text-align: center;
  min-width: 0;
}

.resumo-perfil-valor {
  display: block;
  font-size: 22px;
  font-weight: 700;
  margin-bottom: 5px;
  overflow-wrap: anywhere;
}

.resumo-perfil-label {
  display: block;
  font-size: 13px;
  color: #aeb7c4;
}

#areaPerfilPublico {
  width: 100%;
  margin: 20px 0;
}

#areaPerfilPublico .perfil-publico-topo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

#areaPerfilPublico .perfil-publico-voltar {
  padding: 10px 16px;
  border: 0;
  border-radius: 9px;
  cursor: pointer;
}

#areaPerfilPublico .perfil-publico-lista {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 16px;
}

#areaPerfilPublico .perfil-publico-vazio {
  color: #aeb7c4;
  text-align: center;
  padding: 20px 0;
}

@media (max-width: 480px) {
  .resumo-perfil {
    gap: 8px;
  }

  .resumo-perfil-item {
    padding: 13px 8px;
  }

  .resumo-perfil-valor {
    font-size: 19px;
  }

  #areaPerfilPublico .perfil-publico-lista {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
}
`;

  document.head.appendChild(estilo);
}

function criarResumoPerfil(perfil, quantidade) {
  const resumo = document.createElement("div");
  resumo.className = "resumo-perfil";

  const itemFigurinhas = document.createElement("div");
  itemFigurinhas.className = "resumo-perfil-item";

  const valorFigurinhas = document.createElement("strong");
  valorFigurinhas.className = "resumo-perfil-valor";
  valorFigurinhas.textContent = String(quantidade);

  const labelFigurinhas = document.createElement("span");
  labelFigurinhas.className = "resumo-perfil-label";
  labelFigurinhas.textContent = "Figurinhas aprovadas";

  itemFigurinhas.append(valorFigurinhas, labelFigurinhas);

  const itemData = document.createElement("div");
  itemData.className = "resumo-perfil-item";

  const valorData = document.createElement("strong");
  valorData.className = "resumo-perfil-valor";
  valorData.textContent = formatarDataConta(perfil.created_at);

  const labelData = document.createElement("span");
  labelData.className = "resumo-perfil-label";
  labelData.textContent = "Conta criada em";

  itemData.append(valorData, labelData);

  resumo.append(itemFigurinhas, itemData);

  return resumo;
}

function criarResumoPerfilPublico(perfil) {
  const resumo = document.createElement("div");
  resumo.className = "resumo-perfil";

  const itemData = document.createElement("div");
  itemData.className = "resumo-perfil-item";

  const valorData = document.createElement("strong");
  valorData.className = "resumo-perfil-valor";
  valorData.textContent = formatarDataConta(perfil.created_at);

  const labelData = document.createElement("span");
  labelData.className = "resumo-perfil-label";
  labelData.textContent = "Conta criada em";

  itemData.append(valorData, labelData);
  resumo.appendChild(itemData);

  return resumo;
}

function criarAreaPerfilPublico() {
  if ($("areaPerfilPublico")) {
    return $("areaPerfilPublico");
  }

  const area = document.createElement("section");
  area.id = "areaPerfilPublico";
  area.hidden = true;

  const principal = $("figurinhas") || document.querySelector("main");

  if (principal) {
    principal.prepend(area);
  } else {
    document.body.prepend(area);
  }

  return area;
}

async function abrirPerfilPublico(username) {
  const area = criarAreaPerfilPublico();

  if (!area) return;

  fecharPainel("areaConta");
  fecharPainel("perfil");
  fecharPainel("criar");
  fecharPainel("moderacao");
  fecharPainel("editarPerfil");

  area.hidden = false;
  area.replaceChildren();

  const topo = document.createElement("div");
  topo.className = "perfil-publico-topo";

  const titulo = document.createElement("h2");
  titulo.textContent = formatarNomeUsuario(username);

  const voltar = document.createElement("button");
  voltar.type = "button";
  voltar.className = "perfil-publico-voltar";
  voltar.textContent = "Voltar";

  voltar.addEventListener("click", () => {
    area.hidden = true;
    area.replaceChildren();

    const url = new URL(window.location.href);
    url.searchParams.delete("perfil");

    window.history.pushState({}, "", url);

    carregarFigurinhas();

    if (usuarioAtual?.tipo === "usuario") {
      abrirPainel("perfil");
    }
  });

  topo.append(titulo, voltar);
  area.appendChild(topo);

  const carregando = criarTexto("Carregando perfil...");
  area.appendChild(carregando);

  try {
    const nomeBusca = String(username || "")
      .replace(/^@/, "")
      .trim();

    const resposta = await api(
      `/api/perfil/${encodeURIComponent(nomeBusca)}`
    );

    const perfil = resposta.perfil;

    if (!perfil) {
      throw new Error("Perfil não encontrado.");
    }

    titulo.textContent = formatarNomeUsuario(perfil.username);

    carregando.remove();

    area.appendChild(criarResumoPerfilPublico(perfil));

    const tituloPrivacidade = document.createElement("h3");
    tituloPrivacidade.textContent = "Privacidade";

    area.appendChild(tituloPrivacidade);

    area.appendChild(
      criarTexto(
        "As figurinhas deste perfil são privadas e não ficam visíveis publicamente.",
        "perfil-publico-vazio"
      )
    );

    const url = new URL(window.location.href);
    url.searchParams.set("perfil", nomeBusca);

    window.history.pushState({}, "", url);

    area.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

  } catch (error) {
    console.error("Erro ao abrir perfil público:", error);

    carregando.textContent =
      error.message || "Não foi possível carregar este perfil.";
  }
}

async function carregarResumoMeuPerfil() {
  if (!usuarioAtual || usuarioAtual.tipo !== "usuario") {
    return;
  }

  const nomePerfil = $("nomePerfil");

  if (!nomePerfil) return;

  const resumoExistente = $("resumoMeuPerfil");

  if (resumoExistente) {
    resumoExistente.remove();
  }

  try {
    const username = String(usuarioAtual.username || "")
      .replace(/^@/, "")
      .trim();

    const [respostaPerfil, respostaFigurinhas] = await Promise.all([
      api(`/api/perfil/${encodeURIComponent(username)}`),
      api("/api/minhas-figurinhas")
    ]);

    if (!respostaPerfil.perfil) return;

    const figurinhas = Array.isArray(respostaFigurinhas)
      ? respostaFigurinhas
      : respostaFigurinhas.figurinhas || [];

    const aprovadas = figurinhas.filter(
      figurinha => figurinha.status === "approved"
    );

    const resumo = criarResumoPerfil(
      respostaPerfil.perfil,
      aprovadas.length
    );

    resumo.id = "resumoMeuPerfil";

    nomePerfil.insertAdjacentElement("afterend", resumo);

  } catch (error) {
    console.error("Erro ao carregar resumo do perfil:", error);
  }
}

// ---------- ESTILO DO BOTÃO DE SOM E DURAÇÃO ----------

function adicionarEstiloBotaoSom() {
  if ($("estiloBotaoSom")) return;

  const estilo = document.createElement("style");
  estilo.id = "estiloBotaoSom";

  estilo.textContent = `
.figurinha-midia {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  border-radius: 14px;
  background: #080b12;
}

.figurinha-midia video {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  background: #080b12;
}

.botao-som-figurinha {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 5;
  width: 66px;
  height: 66px;
  padding: 0;
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 50%;
  background: rgba(0,0,0,.72);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
  transition: transform .18s ease, background .18s ease;
}

.botao-som-figurinha:active {
  transform: scale(.91);
}

.botao-som-figurinha svg {
  width: 65%;
  height: 65%;
  display: block;
}

.botao-som-figurinha.tocando {
  background: rgba(0,0,0,.88);
  box-shadow: 0 0 15px rgba(80,228,220,.25);
}

.duracao-figurinha {
  display: block;
  width: 100%;
  margin-top: 8px;
  margin-bottom: 4px;
  text-align: right;
  color: #aeb7c4;
  font-size: 17px;
  font-weight: 400;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
}

.figurinha-midia video::-webkit-media-controls {
  display: none !important;
}

@media (max-width: 480px) {
  .botao-som-figurinha {
    width: 60px;
    height: 60px;
    right: 10px;
    bottom: 10px;
  }

  .duracao-figurinha {
    font-size: 16px;
  }
}
`;

  document.head.appendChild(estilo);
}

// ---------- FORMATAÇÃO DA DURAÇÃO ----------

function formatarDuracaoVideo(segundos) {
  if (!Number.isFinite(segundos) || segundos < 0) {
    return "";
  }

  return `${segundos.toFixed(1).replace(".", ",")} s`;
}

function formatarTempoTrecho(segundos) {
  const valor = Math.max(0, Number(segundos) || 0);
  const minutos = Math.floor(valor / 60);
  const restante = valor - minutos * 60;

  return `${minutos}:${restante.toFixed(2).padStart(5, "0")}`;
}

function criarIndicadorDuracao(video) {
  const indicador = document.createElement("span");
  indicador.className = "duracao-figurinha";
  indicador.textContent = "Carregando...";
  indicador.setAttribute("aria-label", "Duração do vídeo");

  function atualizarDuracao() {
    if (Number.isFinite(video.duration) && video.duration > 0) {
      indicador.textContent = formatarDuracaoVideo(video.duration);
    } else {
      indicador.textContent = "";
    }
  }

  video.addEventListener("loadedmetadata", atualizarDuracao);
  video.addEventListener("durationchange", atualizarDuracao);

  if (video.readyState >= 1) {
    atualizarDuracao();
  }

  return indicador;
}

// ---------- CONTROLES DO TRECHO ----------

function obterDuracaoMaximaTrecho() {
  if (!duracaoOriginal || duracaoOriginal <= 0) {
    return 1;
  }

  return Math.max(1, Math.min(25, duracaoOriginal));
}

function atualizarControlesTrecho() {
  const inicio = $("inicioTrecho");
  const duracao = $("duracaoTrecho");
  const textoInicio = $("textoInicioTrecho");
  const textoDuracao = $("textoDuracaoTrecho");

  const maximo = obterDuracaoMaximaTrecho();

  if (inicio) {
    inicio.min = "0";
    inicio.max = String(Math.max(0, duracaoOriginal - 1));
    inicio.step = "0.1";
    inicio.value = String(inicioTrecho);
  }

  if (duracao) {
    duracao.min = "1";
    duracao.max = String(maximo);
    duracao.step = "0.1";
    duracao.value = String(duracaoTrecho);
    duracao.disabled = !duracaoOriginal || duracaoOriginal < 1;
  }

  if (textoInicio) {
    textoInicio.textContent =
      `Início de ${formatarTempoTrecho(inicioTrecho)} de ${formatarDuracaoVideo(duracaoOriginal)}`;
  }

  if (textoDuracao) {
    textoDuracao.textContent =
      `Duração de ${formatarDuracaoVideo(duracaoTrecho)} (máximo: ${formatarDuracaoVideo(maximo)})`;
  }
}

function alterarInicioTrecho(valor) {
  const novoInicio = Number(valor);
  if (!Number.isFinite(novoInicio)) return;

  const limite = Math.max(0, duracaoOriginal - 1);

  inicioTrecho = Math.max(0, Math.min(limite, novoInicio));

  atualizarControlesTrecho();

  const video = $("videoPrevia");
  if (video && Number.isFinite(video.duration)) {
    video.pause();
    video.currentTime = inicioTrecho;
    atualizarBotaoReproducaoPrevia();
  }
}

function alterarDuracaoTrecho(valor) {
  const novaDuracao = Number(valor);
  const maximo = obterDuracaoMaximaTrecho();

  if (!Number.isFinite(novaDuracao) || !duracaoOriginal) return;

  duracaoTrecho = Math.max(1, Math.min(maximo, novaDuracao));

  if (inicioTrecho + duracaoTrecho > duracaoOriginal) {
    inicioTrecho = Math.max(0, duracaoOriginal - duracaoTrecho);
  }

  atualizarControlesTrecho();

  const video = $("videoPrevia");

  if (video && !video.paused) {
    video.pause();
    atualizarBotaoReproducaoPrevia();
  }
}

function atualizarBotaoReproducaoPrevia() {
  const video = $("videoPrevia");
  const botao = $("btnPausarPrevia");

  if (!video || !botao) return;

  botao.textContent = video.paused ? "Tocar" : "Pausar";
}

function atualizarBotaoSomPrevia() {
  const botao = $("btnSomPrevia");
  const video = $("videoPrevia");

  if (botao) {
    botao.textContent = somPreviaAtivado
      ? "Tirar som"
      : "Ouvir Som";
  }

  if (video) {
    video.muted = !somPreviaAtivado;
    video.volume = 1;
  }
}

function alternarSomPrevia() {
  somPreviaAtivado = !somPreviaAtivado;
  atualizarBotaoSomPrevia();
}

async function alternarReproducaoPrevia() {
  const video = $("videoPrevia");

  if (!video || !tokenVideo) return;

  if (video.paused) {
    const limite = inicioTrecho + duracaoTrecho;

    if (
      video.currentTime < inicioTrecho ||
      video.currentTime >= limite - 0.05
    ) {
      video.currentTime = inicioTrecho;
    }

    video.muted = !somPreviaAtivado;
    video.volume = 1;

    try {
      await video.play();
    } catch (error) {
      mensagem(
        "mensagemEditor",
        "Não foi possível reproduzir a prévia.",
        true
      );
    }

  } else {
    video.pause();
  }

  atualizarBotaoReproducaoPrevia();
}

function configurarTrechoVideo() {
  const video = $("videoPrevia");

  if (!video) return;

  video.addEventListener("loadedmetadata", () => {
    if (
      Number.isFinite(video.duration) &&
      video.duration > 0
    ) {
      duracaoOriginal = video.duration;

      inicioTrecho = 0;
      duracaoTrecho = Math.min(25, duracaoOriginal);

      if (duracaoTrecho < 1) {
        duracaoTrecho = duracaoOriginal;
      }

      video.currentTime = 0;
      video.muted = !somPreviaAtivado;
      video.volume = 1;

      atualizarControlesTrecho();
      atualizarBotaoReproducaoPrevia();
      atualizarBotaoSomPrevia();
    }
  });

  video.addEventListener("timeupdate", () => {
    if (!tokenVideo || video.paused) return;

    const limite = inicioTrecho + duracaoTrecho;

    if (video.currentTime >= limite) {
      video.pause();
      video.currentTime = inicioTrecho;
      atualizarBotaoReproducaoPrevia();
    }
  });

  video.addEventListener("play", atualizarBotaoReproducaoPrevia);
  video.addEventListener("pause", atualizarBotaoReproducaoPrevia);
}

// ---------- API ----------

async function api(url, options = {}) {
  const config = {
    ...options,
    headers: { ...(options.headers || {}) }
  };

  if (
    config.body &&
    typeof config.body !== "string" &&
    !(config.body instanceof FormData)
  ) {
    config.headers["Content-Type"] = "application/json";
    config.body = JSON.stringify(config.body);
  }

  const response = await fetch(url, config);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.erro || data.error || "Ocorreu um erro.");
  }

  return data;
}

function mensagem(id, texto, erro = false) {
  const elemento = $(id);
  if (!elemento) return;

  elemento.textContent = texto;
  elemento.style.color = erro ? "#ff6b6b" : "#65d69a";
}

// ---------- VISIBILIDADE DO BOTÃO MODERADOR ----------

function atualizarBotaoModerador() {
  const botao = $("btnModerador");
  if (!botao) return;

  const autorizado = usuarioAtual?.tipo === "moderador";

  botao.style.setProperty(
    "display",
    autorizado ? "inline-block" : "none",
    "important"
  );
}

// ---------- VISIBILIDADE DOS BOTÕES DE CONTA ----------

function atualizarBotoesConta() {
  const btnEntrar = $("btnEntrar");
  const linkPerfil = $("linkPerfil");
  const areaNotificacoes = $("areaNotificacoes");

  const logado = Boolean(usuarioAtual);

  if (btnEntrar) {
    btnEntrar.style.setProperty(
      "display",
      logado ? "none" : "inline-block",
      "important"
    );
  }

  if (linkPerfil) {
    const mostrarPerfil = logado && usuarioAtual.tipo === "usuario";
    linkPerfil.hidden = !mostrarPerfil;
  }

  if (areaNotificacoes) {
    const mostrarNotificacoes = logado && usuarioAtual.tipo === "usuario";
    areaNotificacoes.hidden = !mostrarNotificacoes;
  }
}

// ---------- PAINÉIS ----------

function abrirPainel(id) {
  const elemento = $(id);

  if (!elemento) {
    console.error(`Painel não encontrado: ${id}`);
    return;
  }

  elemento.hidden = false;

  if (elemento.classList.contains("painel")) {
    elemento.style.setProperty("display", "flex", "important");
    elemento.style.visibility = "visible";
    elemento.style.opacity = "1";
  }

  elemento.setAttribute("aria-hidden", "false");
}

function fecharPainel(id) {
  const elemento = $(id);
  if (!elemento) return;

  elemento.hidden = true;
  elemento.removeAttribute("aria-hidden");

  if (elemento.classList.contains("painel")) {
    elemento.style.removeProperty("display");
    elemento.style.removeProperty("visibility");
    elemento.style.removeProperty("opacity");
  }
}

// ---------- CONTA ----------

function atualizarConta() {
  const titulo = $("tituloConta");
  const botao = $("enviarConta");
  const trocar = $("trocarConta");

  if (titulo) {
    titulo.textContent =
      modoConta === "login" ? "Entrar" : "Criar conta";
  }

  if (botao) {
    botao.textContent =
      modoConta === "login" ? "Entrar" : "Criar conta";
  }

  if (trocar) {
    trocar.replaceChildren(
      document.createTextNode(
        modoConta === "login" ? "Não tem conta? " : "Já tem conta? "
      )
    );

    const alternar = document.createElement("button");
    alternar.type = "button";
    alternar.textContent =
      modoConta === "login" ? "Criar conta" : "Entrar";

    alternar.addEventListener("click", () => {
      modoConta = modoConta === "login" ? "cadastro" : "login";
      mensagem("mensagemConta", "");
      atualizarConta();
    });

    trocar.appendChild(alternar);
  }
}

// ---------- MOSTRAR E OCULTAR SENHA DA CONTA ----------

function criarBotaoMostrarSenhaConta() {
  const senha = $("password");

  if (!senha || $("mostrarSenhaConta")) return;

  const botao = document.createElement("button");

  botao.id = "mostrarSenhaConta";
  botao.type = "button";
  botao.textContent = "Mostrar senha";
  botao.setAttribute("aria-pressed", "false");

  botao.style.display = "block";
  botao.style.marginTop = "8px";
  botao.style.cursor = "pointer";

  botao.addEventListener("click", () => {
    const mostrar = senha.type === "password";

    senha.type = mostrar ? "text" : "password";

    botao.textContent = mostrar
      ? "Parar de mostrar senha"
      : "Mostrar senha";

    botao.setAttribute("aria-pressed", String(mostrar));
  });

  senha.insertAdjacentElement("afterend", botao);
}

// ---------- CARREGAR USUÁRIO ----------

async function carregarUsuario() {
  try {
    const data = await api("/api/eu");
    usuarioAtual = data.usuario || null;

    atualizarBotaoModerador();
    atualizarVisibilidadeNotificacoes();
    atualizarBotoesConta();
    atualizarInterfacePerfil();

    if (!usuarioAtual) return;

    if (usuarioAtual.tipo === "moderador") {
      if ($("formModerador")) {
        $("formModerador").hidden = true;
      }

      if ($("painelPendentes")) {
        $("painelPendentes").hidden = false;
      }

      abrirPainel("moderacao");
      await carregarPendentes();
      await carregarHistoricoModeracao();
      return;
    }

    if ($("linkPerfil")) {
      $("linkPerfil").hidden = false;
    }

    await carregarResumoMeuPerfil();
    await carregarMinhasFigurinhas();
    await carregarNotificacoes();

  } catch (error) {
    console.error("Erro ao carregar usuário:", error);

    usuarioAtual = null;

    atualizarBotaoModerador();
    atualizarVisibilidadeNotificacoes();
    atualizarBotoesConta();
  }
}

// ---------- FUNÇÃO AUXILIAR DO AVATAR ----------
function atualizarInterfacePerfil() {
  if (!usuarioAtual) return;

  if ($("nomePerfil")) {
    const nomeMostrar = usuarioAtual.nome_exibicao || formatarNomeUsuario(usuarioAtual.username);
    $("nomePerfil").textContent = nomeMostrar;
  }

  const avatar = $("avatarUsuario");
  if (avatar) {
    if (usuarioAtual.foto_perfil) {
      avatar.style.backgroundImage = `url(${usuarioAtual.foto_perfil})`;
      avatar.style.backgroundSize = "cover";
      avatar.style.backgroundPosition = "center";
      avatar.textContent = "";
    } else {
      avatar.style.backgroundImage = "none";
      const nomeLimpo = String(usuarioAtual.username || "").replace(/^@/, "").trim();
      avatar.textContent = nomeLimpo ? nomeLimpo.charAt(0).toUpperCase() : "?";
    }
  }
}

// ---------- EDITAR PERFIL ----------
$("btnEditarPerfil")?.addEventListener("click", () => {
  if (!usuarioAtual) return;

  $("nomeExibicao").value = usuarioAtual.nome_exibicao || "";
  $("usernameExibicao").value = usuarioAtual.username || "";
  
  const avatarEditar = $("avatarEditar");
  const nomeLimpo = String(usuarioAtual.username || "").replace(/^@/, "").trim();
  
  if (usuarioAtual.foto_perfil) {
    avatarEditar.style.backgroundImage = `url(${usuarioAtual.foto_perfil})`;
    avatarEditar.style.backgroundSize = "cover";
    avatarEditar.style.backgroundPosition = "center";
    avatarEditar.textContent = "";
  } else {
    avatarEditar.style.backgroundImage = "none";
    avatarEditar.textContent = nomeLimpo ? nomeLimpo.charAt(0).toUpperCase() : "?";
  }

  fotoBase64Temp = null;
  fecharPainel("perfil");
  abrirPainel("editarPerfil");
});

$("inputFoto")?.addEventListener("change", (event) => {
  const arquivo = event.target.files[0];
  if (!arquivo) return;

  if (arquivo.size > 2 * 1024 * 1024) {
    alert("A imagem é muito grande. Escolha uma foto de até 2MB.");
    event.target.value = "";
    return;
  }

  const leitor = new FileReader();
  leitor.onload = (e) => {
    fotoBase64Temp = e.target.result;
    const avatarEditar = $("avatarEditar");
    avatarEditar.style.backgroundImage = `url(${fotoBase64Temp})`;
    avatarEditar.style.backgroundSize = "cover";
    avatarEditar.style.backgroundPosition = "center";
    avatarEditar.textContent = "";
  };
  leitor.readAsDataURL(arquivo);
});

$("cancelarEditarPerfil")?.addEventListener("click", () => {
  fecharPainel("editarPerfil");
  abrirPainel("perfil");
});

$("fecharEditarPerfil")?.addEventListener("click", () => {
  fecharPainel("editarPerfil");
  abrirPainel("perfil");
});

$("formEditarPerfil")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const botao = $("salvarPerfil");
  const nomeExibicao = $("nomeExibicao").value.trim();
  const usernameNovo = $("usernameExibicao").value.replace(/^@/, "").trim();

  if (!usernameNovo) {
    alert("O nome de usuário não pode ficar vazio.");
    return;
  }

  botao.disabled = true;
  botao.textContent = "Salvando...";

  try {
    const resposta = await api("/api/perfil/editar", {
      method: "POST",
      body: {
        nome_exibicao: nomeExibicao,
        username: usernameNovo,
        foto_perfil: fotoBase64Temp
      }
    });

    usuarioAtual = resposta.usuario;
    
    atualizarInterfacePerfil();
    
    fecharPainel("editarPerfil");
    abrirPainel("perfil");

  } catch (error) {
    alert(error.message);
  } finally {
    botao.disabled = false;
    botao.textContent = "Salvar";
  }
});

// ---------- LOGIN E CADASTRO ----------

async function entrarOuCadastrar(event) {
  event.preventDefault();

  const username = $("username")?.value.trim();
  const password = $("password")?.value;

  if (!username || !password) {
    mensagem("mensagemConta", "Preencha todos os campos.", true);
    return;
  }

  const botao = $("enviarConta");

  if (botao) {
    botao.disabled = true;
    botao.textContent = "Aguarde...";
  }

  try {
    if (modoConta === "login") {
      await api("/api/login", {
        method: "POST",
        body: { username, password }
      });

      await carregarUsuario();
      atualizarBotoesConta();

      if (usuarioAtual?.tipo !== "moderador") {
        fecharPainel("areaConta");
        abrirPainel("perfil");
      }
    } else {
      await api("/api/cadastro", {
        method: "POST",
        body: { username, password }
      });

      mensagem(
        "mensagemConta",
        "Conta criada! Faça login para continuar."
      );

      modoConta = "login";
      atualizarConta();
    }

  } catch (error) {
    mensagem("mensagemConta", error.message, true);
  } finally {
    if (botao) {
      botao.disabled = false;
      botao.textContent =
        modoConta === "login" ? "Entrar" : "Criar conta";
    }
  }
}

// ---------- LOGIN MODERADOR ----------

async function loginModerador(event) {
  event.preventDefault();

  const password = $("senhaModerador")?.value;

  if (!password) {
    mensagem("mensagemModerador", "Digite a senha.", true);
    return;
  }

  const botao = $("formModerador")?.querySelector(
    "button[type='submit']"
  );

  if (botao) {
    botao.disabled = true;
    botao.textContent = "Verificando...";
  }

  try {
    await api("/api/moderador/login", {
      method: "POST",
      body: { password }
    });

    const data = await api("/api/eu");

    if (data.usuario?.tipo !== "moderador") {
      throw new Error("A sessão não foi reconhecida como moderador.");
    }

    usuarioAtual = data.usuario;

    atualizarBotaoModerador();
    atualizarVisibilidadeNotificacoes();
    atualizarBotoesConta();

    if ($("formModerador")) {
      $("formModerador").hidden = true;
    }

    if ($("painelPendentes")) {
      $("painelPendentes").hidden = false;
    }

    mensagem("mensagemModerador", "Login de moderador realizado!");

    await carregarPendentes();
    await carregarHistoricoModeracao();

  } catch (error) {
    mensagem("mensagemModerador", error.message, true);
  } finally {
    if (botao) {
      botao.disabled = false;
      botao.textContent = "Entrar na moderação";
    }
  }
}

// ---------- SAIR ----------

async function sair() {
  try {
    await api("/api/logout", { method: "POST" });
    location.reload();
  } catch (error) {
    alert(error.message);
  }
}

// ---------- TEXTO ----------

function criarTexto(texto, classe) {
  const elemento = document.createElement("p");
  elemento.textContent = texto;

  if (classe) elemento.className = classe;

  return elemento;
}

// ---------- CONTROLE DE REPRODUÇÃO ----------

function pararOutrosVideos(videoAtual) {
  document.querySelectorAll(".video-figurinha-publica").forEach((video) => {
    if (video !== videoAtual) {
      video.pause();
      video.currentTime = 0;

      const botao = video
        .closest(".figurinha-midia")
        ?.querySelector(".botao-som-figurinha");

      botao?.classList.remove("tocando");
      botao?.setAttribute("aria-pressed", "false");
    }
  });
}

function criarBotaoSom(video, titulo) {
  const botao = document.createElement("button");

  botao.type = "button";
  botao.className = "botao-som-figurinha";
  botao.setAttribute("aria-label", `Reproduzir vídeo: ${titulo}`);
  botao.setAttribute("aria-pressed", "false");
  botao.title = "Reproduzir vídeo com som";

  botao.innerHTML = `
<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="speakerBody" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#d0d0d5"/>
    </linearGradient>
    <linearGradient id="speakerRing" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#e0e0e5"/>
      <stop offset="100%" stop-color="#a0a0a5"/>
    </linearGradient>
    <linearGradient id="speakerHole" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#222222"/>
      <stop offset="100%" stop-color="#050505"/>
    </linearGradient>
    <linearGradient id="speakerCone" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#8e8e93"/>
    </linearGradient>
  </defs>
  <path d="M18 38 L8 48 C5 51 8 56 12 55 L24 47 Z" fill="url(#speakerRing)" stroke="#505055" stroke-width="1"/>
  <ellipse cx="32" cy="28" rx="22" ry="20" fill="url(#speakerRing)" stroke="#303035" stroke-width="1.5"/>
  <ellipse cx="32" cy="28" rx="15" ry="13" fill="url(#speakerHole)"/>
  <ellipse cx="29" cy="25" rx="7" ry="5" fill="url(#speakerCone)"/>
  <path d="M48 20 Q54 28 48 36" fill="none" stroke="#3edfc4" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M53 15 Q61 28 53 41" fill="none" stroke="#3edfc4" stroke-width="3.5" stroke-linecap="round" opacity="0.6"/>
</svg>
`;

  botao.addEventListener("click", async () => {
    const eVideoPrevia = video === $("videoPrevia");

    if (video.paused) {
      pararOutrosVideos(video);

      video.currentTime = 0;
      video.muted = false;
      video.volume = 1;

      if (eVideoPrevia) {
        somPreviaAtivado = true;
        atualizarBotaoSomPrevia();
      }

      try {
        await video.play();

        botao.classList.add("tocando");
        botao.setAttribute("aria-pressed", "true");
        botao.title = "Parar e voltar ao início";
      } catch (error) {
        console.error("Erro ao reproduzir vídeo:", error);
      }
    } else {
      video.pause();
      video.currentTime = 0;

      if (eVideoPrevia) {
        somPreviaAtivado = false;
        video.muted = true;
        atualizarBotaoSomPrevia();
      }

      botao.classList.remove("tocando");
      botao.setAttribute("aria-pressed", "false");
      botao.title = "Reproduzir vídeo com som";
    }
  });

  return botao;
}

// ---------- CARDS ----------

function criarCard(figurinha, tipo = "publica") {
  const card = document.createElement("article");
  card.className = "figurinha-card card";

  if (tipo === "moderacao") {
    card.classList.add("card-moderacao");
  }

  const titulo = document.createElement("h3");
  titulo.textContent =
    figurinha.title || figurinha.nome || "Figurinha";

  const videoUrl = figurinha.video_url || figurinha.video;
  const imagemUrl = figurinha.image_url || figurinha.imagem;
  const audioUrl = figurinha.audio_url || figurinha.audio;

  if (tipo === "moderacao") {
    card.appendChild(titulo);

    if (videoUrl) {
      const areaMidia = document.createElement("div");
      areaMidia.className = "figurinha-midia";

      const video = document.createElement("video");
      video.src = videoUrl;
      video.playsInline = true;
      video.preload = "metadata";
      video.controls = false;
      video.muted = false;
      video.volume = 1;
      video.poster = imagemUrl || "";
      video.className = "video-figurinha-publica";

      video.setAttribute("disablepictureinpicture", "");
      video.setAttribute("controlslist", "nodownload noplaybackrate");

      areaMidia.appendChild(video);

      const botaoSom = criarBotaoSom(video, titulo.textContent);
      areaMidia.appendChild(botaoSom);

      card.appendChild(areaMidia);

      const duracao = criarIndicadorDuracao(video);
      card.appendChild(duracao);
    } else if (audioUrl) {
      if (imagemUrl) {
        const imagem = document.createElement("img");
        imagem.src = imagemUrl;
        imagem.alt = titulo.textContent;
        imagem.loading = "lazy";
        imagem.style.width = "90px";
        imagem.style.height = "90px";
        imagem.style.objectFit = "contain";
        imagem.style.display = "block";
        imagem.style.margin = "10px auto";
        card.appendChild(imagem);
      }

      const audio = document.createElement("audio");
      audio.src = audioUrl;
      audio.controls = true;
      audio.preload = "none";
      card.appendChild(audio);
    } else if (imagemUrl) {
      const imagem = document.createElement("img");
      imagem.src = imagemUrl;
      imagem.alt = titulo.textContent;
      imagem.loading = "lazy";
      imagem.style.width = "90px";
      imagem.style.height = "90px";
      imagem.style.objectFit = "contain";
      imagem.style.display = "block";
      imagem.style.margin = "10px auto";
      card.appendChild(imagem);
    }

  } else if (videoUrl) {
    card.appendChild(titulo);

    const areaMidia = document.createElement("div");
    areaMidia.className = "figurinha-midia";

    const video = document.createElement("video");
    video.src = videoUrl;
    video.playsInline = true;
    video.preload = "metadata";
    video.controls = false;
    video.muted = false;
    video.volume = 1;
    video.poster = imagemUrl || "";
    video.className = "video-figurinha-publica";

    video.setAttribute("disablepictureinpicture", "");
    video.setAttribute("controlslist", "nodownload noplaybackrate");

    areaMidia.appendChild(video);

    const botaoSom = criarBotaoSom(video, titulo.textContent);
    areaMidia.appendChild(botaoSom);

    card.appendChild(areaMidia);

    const duracao = criarIndicadorDuracao(video);
    card.appendChild(duracao);

  } else {
    card.appendChild(titulo);

    if (imagemUrl) {
      const imagem = document.createElement("img");
      imagem.src = imagemUrl;
      imagem.alt = titulo.textContent;
      imagem.loading = "lazy";
      card.appendChild(imagem);
    }
  }

  if (tipo === "minha") {
    if (figurinha.status === "approved") {
      card.appendChild(
        criarTexto("aprovada", "status-aprovado")
      );

      if (figurinha.channel_posted_at) {
        card.appendChild(
          criarTexto(
            "Publicada no canal do WhatsApp",
            "status-aprovado"
          )
        );
      }
    } else if (figurinha.status === "rejected") {
      card.appendChild(
        criarTexto("recusada", "status-recusada")
      );

      if (figurinha.rejection_reason) {
        card.appendChild(
          criarTexto(
            `Motivo: ${figurinha.rejection_reason}`,
            "motivo-recusa"
          )
        );
      }
    } else {
      card.appendChild(
        criarTexto("pendente", "status-pendente")
      );
    }

    if (
      figurinha.status === "approved" ||
      figurinha.status === "rejected"
    ) {
      const apagar = document.createElement("button");

      apagar.type = "button";
      apagar.textContent = "Apagar";
      apagar.className = "botao-apagar-figurinha";

      apagar.addEventListener("click", async () => {
        const confirmar = confirm(
          "Tem certeza de que deseja apagar esta figurinha?"
        );

        if (!confirmar) return;

        apagar.disabled = true;
        apagar.textContent = "Apagando...";

        try {
          await api(
            `/api/minhas-figurinhas/${encodeURIComponent(figurinha.id)}`,
            { method: "DELETE" }
          );

          await carregarMinhasFigurinhas();
          await carregarNotificacoes();
          await carregarResumoMeuPerfil();
        } catch (error) {
          alert(error.message);
          apagar.disabled = false;
          apagar.textContent = "Apagar";
        }
      });

      card.appendChild(apagar);
    }
  }

  return card;
}

// ---------- FIGURINHAS PÚBLICAS ----------

async function carregarFigurinhas() {
  const lista = $("lista");
  const vazio = $("vazio");
  const contador = $("contador");

  if (!lista) return;

  try {
    const resposta = await api("/api/figurinhas");

    const figurinhas = Array.isArray(resposta)
      ? resposta
      : resposta.figurinhas || [];

    lista.replaceChildren();

    if (contador) {
      contador.textContent = `${figurinhas.length} figurinha(s)`;
    }

    if (vazio) {
      vazio.hidden = figurinhas.length !== 0;
    }

    figurinhas.forEach((figurinha) => {
      lista.appendChild(criarCard(figurinha));
    });

    filtrarFigurinhas();

  } catch (error) {
    console.error(error);

    if (contador) {
      contador.textContent = "Erro ao carregar";
    }
  }
}

// ---------- MINHAS FIGURINHAS ----------

async function carregarMinhasFigurinhas() {
  const lista = $("minhasFigurinhas");
  if (!lista) return;

  try {
    const resposta = await api("/api/minhas-figurinhas");

    const figurinhas = Array.isArray(resposta)
      ? resposta
      : resposta.figurinhas || [];

    lista.replaceChildren();

    if (!figurinhas.length) {
      lista.textContent = "Você ainda não enviou figurinhas.";
      return;
    }

    figurinhas.forEach((figurinha) => {
      lista.appendChild(criarCard(figurinha, "minha"));
    });

  } catch (error) {
    console.error(error);
    lista.textContent = error.message;
  }
}

// ---------- NOTIFICAÇÕES ----------

function atualizarVisibilidadeNotificacoes() {
  const area = $("areaNotificacoes");

  if (!area) return;

  const mostrar =
    usuarioAtual &&
    usuarioAtual.tipo === "usuario";

  area.hidden = !mostrar;

  if (!mostrar) {
    fecharPainel("painelNotificacoes");
  }
}

function atualizarContadorNotificacoes() {
  const contador = $("contadorNotificacoes");

  if (!contador) return;

  const naoLidas = notificacoesCarregadas.filter(
    notificacao => !notificacao.notification_seen_at
  ).length;

  contador.textContent = naoLidas > 99
    ? "99+"
    : String(naoLidas);

  contador.hidden = naoLidas === 0;
}

function mostrarListaNotificacoes() {
  const lista = $("listaNotificacoes");

  if (!lista) return;

  lista.replaceChildren();

  if (!notificacoesCarregadas.length) {
    lista.appendChild(
      criarTexto(
        "Você ainda não tem notificações.",
        "notificacoes-vazias"
      )
    );

    return;
  }

  notificacoesCarregadas.forEach((notificacao) => {
    const item = document.createElement("article");
    item.className = "notificacao-item";

    const publicada = Boolean(notificacao.channel_posted_at);
    const aprovada = notificacao.status === "approved";

    item.classList.add(
      publicada || aprovada ? "aprovada" : "recusada"
    );

    const titulo = document.createElement("strong");

    if (publicada) {
      titulo.textContent = "Figurinha publicada no canal! 🎉";
    } else if (aprovada) {
      titulo.textContent = "Figurinha aprovada!";
    } else {
      titulo.textContent = "Figurinha recusada";
    }

    item.appendChild(titulo);

    item.appendChild(
      criarTexto(
        notificacao.title || "Sua figurinha",
        "notificacao-titulo"
      )
    );

    if (publicada) {
      item.appendChild(
        criarTexto(
          "Sua figurinha foi publicada no canal do WhatsApp.",
          "notificacao-mensagem"
        )
      );

      if (notificacao.channel_post_url) {
        const linkCanal = document.createElement("a");
        linkCanal.href = notificacao.channel_post_url;
        linkCanal.textContent = "Ver a Figurinha no Canal";
        linkCanal.className = "notificacao-link-canal";
        linkCanal.target = "_blank";
        linkCanal.rel = "noopener noreferrer";
        item.appendChild(linkCanal);
      }

      const dataPublicacao = new Date(
        notificacao.channel_posted_at
      );

      if (!Number.isNaN(dataPublicacao.getTime())) {
        item.appendChild(
          criarTexto(
            `Publicada em: ${dataPublicacao.toLocaleString("pt-BR")}`,
            "notificacao-data"
          )
        );
      }
    } else {
      if (!aprovada && notificacao.rejection_reason) {
        item.appendChild(
          criarTexto(
            `Motivo: ${notificacao.rejection_reason}`,
            "notificacao-motivo"
          )
        );
      }

      if (notificacao.reviewed_at) {
        const data = new Date(notificacao.reviewed_at);

        if (!Number.isNaN(data.getTime())) {
          item.appendChild(
            criarTexto(
              data.toLocaleString("pt-BR"),
              "notificacao-data"
            )
          );
        }
      }
    }

    if (!notificacao.notification_seen_at) {
      item.classList.add("nao-lida");
    }

    lista.appendChild(item);
  });
}

async function carregarNotificacoes() {
  if (
    !usuarioAtual ||
    usuarioAtual.tipo !== "usuario"
  ) {
    notificacoesCarregadas = [];
    atualizarContadorNotificacoes();
    return;
  }

  try {
    const resposta = await api("/api/notificacoes");

    notificacoesCarregadas = Array.isArray(resposta)
      ? resposta
      : resposta.notificacoes || [];

    atualizarContadorNotificacoes();
    mostrarListaNotificacoes();

  } catch (error) {
    console.error("Erro nas notificações:", error);
  }
}

async function abrirNotificacoes() {
  const painel = $("painelNotificacoes");

  if (!painel) return;

  const vaiAbrir = painel.hidden;

  painel.hidden = !vaiAbrir;

  $("btnNotificacoes")?.setAttribute(
    "aria-expanded",
    String(vaiAbrir)
  );

  if (!vaiAbrir) return;

  await carregarNotificacoes();

  const existemNaoLidas = notificacoesCarregadas.some(
    notificacao => !notificacao.notification_seen_at
  );

  if (existemNaoLidas) {
    try {
      await api("/api/notificacoes/visualizadas", {
        method: "POST"
      });

      const agora = new Date().toISOString();

      notificacoesCarregadas = notificacoesCarregadas.map(
        notificacao => ({
          ...notificacao,
          notification_seen_at:
            notificacao.notification_seen_at || agora
        })
      );

      atualizarContadorNotificacoes();
      mostrarListaNotificacoes();
    } catch (error) {
      console.error(
        "Não foi possível marcar as notificações:",
        error
      );
    }
  }
}

// ---------- SENHA DO MODERADOR ----------

function alternarVisibilidadeSenha() {
  const senha = $("senhaModerador");
  const botao = $("mostrarSenhaModerador");

  if (!senha || !botao) return;

  const mostrar = senha.type === "password";

  senha.type = mostrar ? "text" : "password";

  botao.textContent = mostrar
    ? "Parar de mostrar senha"
    : "Mostrar senha";

  botao.setAttribute("aria-pressed", String(mostrar));
}

// ---------- ZOOM ----------

function atualizarZoom() {
  const video = $("videoPrevia");
  const controle = $("controleZoom");
  const nivel = $("nivelZoom");
  const valor = $("valorZoom");

  const enquadramento = $("enquadramento")?.value || "preencher";

  if (controle) {
    controle.hidden = enquadramento !== "zoom";
  }

  if (nivel) {
    nivel.value = String(zoomPercent);
  }

  if (valor) {
    valor.textContent = `${zoomPercent}%`;
  }

  if (video) {
    const escala = 1 + zoomPercent / 50;

    video.style.transform =
      enquadramento === "zoom"
        ? `scale(${escala})`
        : "scale(1)";

    video.style.transformOrigin = "center center";
  }
}

function alterarZoom(novoValor) {
  zoomPercent = Math.max(
    0,
    Math.min(100, Number(novoValor) || 0)
  );

  atualizarZoom();
}

// ---------- EVENTO DO VÍDEO ----------

function esperarEventoVideo(video, evento, tempoLimite = 5000) {
  return new Promise((resolve, reject) => {
    const temporizador = setTimeout(() => {
      limpar();
      reject(new Error("Tempo esgotado ao analisar o vídeo."));
    }, tempoLimite);

    function concluir() {
      limpar();
      resolve();
    }

    function falhar() {
      limpar();
      reject(new Error("Não foi possível analisar este vídeo."));
    }

    function limpar() {
      clearTimeout(temporizador);
      video.removeEventListener(evento, concluir);
      video.removeEventListener("error", falhar);
    }

    video.addEventListener(evento, concluir, { once: true });
    video.addEventListener("error", falhar, { once: true });
  });
}

// ---------- FOCO AUTOMÁTICO ----------

async function analisarFocoAutomatico() {
  const video = $("videoPrevia");

  if (!video || !tokenVideo || analisandoFoco) return;

  if (!video.videoWidth || !video.videoHeight) {
    mensagem(
      "mensagemEditor",
      "Aguarde o vídeo carregar para usar o foco automático."
    );
    return;
  }

  analisandoFoco = true;

  const tempoOriginal = video.currentTime;
  const estavaPausado = video.paused;

  mensagem(
    "mensagemEditor",
    "Analisando o movimento do vídeo..."
  );

  try {
    const canvas = document.createElement("canvas");
    const contexto = canvas.getContext("2d", {
      willReadFrequently: true
    });

    if (!contexto) {
      throw new Error("Não foi possível iniciar a análise.");
    }

    const largura = 48;
    const altura = 48;

    canvas.width = largura;
    canvas.height = altura;

    const duracao = Number.isFinite(video.duration)
      ? video.duration
      : 0;

    if (!duracao) {
      throw new Error("A duração do vídeo não está disponível.");
    }

    const quantidade = 8;
    const amostras = [];

    const tempos = Array.from(
      { length: quantidade },
      (_, indice) => {
        return Math.min(
          duracao - 0.05,
          Math.max(
            0,
            (duracao * (indice + 1)) / (quantidade + 1)
          )
        );
      }
    );

    video.pause();

    for (const tempo of tempos) {
      if (Math.abs(video.currentTime - tempo) > 0.02) {
        const aguardando = esperarEventoVideo(video, "seeked");
        video.currentTime = tempo;
        await aguardando;
      }

      contexto.drawImage(video, 0, 0, largura, altura);

      const pixels = contexto.getImageData(
        0, 0, largura, altura
      ).data;

      amostras.push(new Uint8ClampedArray(pixels));
    }

    let somaX = 0;
    let somaY = 0;
    let pesoTotal = 0;

    for (let quadro = 1; quadro < amostras.length; quadro++) {
      const anterior = amostras[quadro - 1];
      const atual = amostras[quadro];

      for (let y = 0; y < altura; y++) {
        for (let x = 0; x < largura; x++) {
          const indice = (y * largura + x) * 4;

          const diferenca =
            Math.abs(atual[indice] - anterior[indice]) +
            Math.abs(atual[indice + 1] - anterior[indice + 1]) +
            Math.abs(atual[indice + 2] - anterior[indice + 2]);

          if (diferenca > 65) {
            const peso = diferenca - 65;

            somaX += x * peso;
            somaY += y * peso;
            pesoTotal += peso;
          }
        }
      }
    }

    if (pesoTotal > 0) {
      posicaoVideo.x = Math.max(
        0,
        Math.min(100, (somaX / pesoTotal / (largura - 1)) * 100)
      );

      posicaoVideo.y = Math.max(
        0,
        Math.min(100, (somaY / pesoTotal / (altura - 1)) * 100)
      );
    } else {
      posicaoVideo = { x: 50, y: 50 };
    }

    mensagem(
      "mensagemEditor",
      "Foco automático aplicado! A região com mais movimento foi estimada."
    );

  } catch (error) {
    console.error("Erro no foco automático:", error);

    posicaoVideo = { x: 50, y: 50 };

    mensagem(
      "mensagemEditor",
      "Não foi possível analisar o vídeo. Foi usado o centro como foco.",
      true
    );

  } finally {
    try {
      if (Math.abs(video.currentTime - tempoOriginal) > 0.02) {
        const aguardando = esperarEventoVideo(video, "seeked");
        video.currentTime = tempoOriginal;
        await aguardando;
      }
    } catch (error) {
      console.warn(
        "Não foi possível restaurar a posição do vídeo:",
        error
      );
    }

    if (!estavaPausado) {
      video.play().catch(() => {});
    }

    analisandoFoco = false;

    video.style.objectFit = "cover";
    video.style.transform = "scale(1)";
    video.style.objectPosition =
      `${posicaoVideo.x}% ${posicaoVideo.y}%`;

    atualizarModoMover();
  }
}

// ---------- ENQUADRAMENTO ----------

async function atualizarEnquadramento() {
  const video = $("videoPrevia");
  const enquadramento = $("enquadramento")?.value || "preencher";

  atualizarZoom();

  if (!video || !tokenVideo) return;

  if (enquadramento === "inteiro") {
    modoMover = false;
    posicaoVideo = { x: 50, y: 50 };

    video.style.objectFit = "contain";
    video.style.objectPosition = "50% 50%";
    video.style.transform = "scale(1)";

    atualizarModoMover();

    mensagem(
      "mensagemEditor",
      "O vídeo inteiro será exibido dentro do quadrado."
    );

    return;
  }

  if (enquadramento === "foco") {
    modoMover = false;

    video.style.objectFit = "cover";
    video.style.transform = "scale(1)";
    video.style.objectPosition =
      `${posicaoVideo.x}% ${posicaoVideo.y}%`;

    atualizarModoMover();

    await analisarFocoAutomatico();

    return;
  }

  video.style.objectFit = "cover";
  video.style.objectPosition =
    `${posicaoVideo.x}% ${posicaoVideo.y}%`;

  atualizarModoMover();
  atualizarZoom();

  if (enquadramento === "zoom") {
    mensagem(
      "mensagemEditor",
      "Ajuste o nível de zoom usando o controle de 0% a 100%."
    );
  } else {
    mensagem(
      "mensagemEditor",
      "O vídeo preencherá o quadrado. Você pode ajustar a posição."
    );
  }
}

// ---------- LIMPAR EDITOR ----------

function limparEditor() {
  tokenVideo = null;
  posicaoVideo = { x: 50, y: 50 };
  modoMover = false;
  arrastando = false;
  ponteiroId = null;
  inicioArrasto = null;
  zoomPercent = 0;
  analisandoFoco = false;

  duracaoOriginal = 0;
  inicioTrecho = 0;
  duracaoTrecho = 1;
  somPreviaAtivado = true;

  const video = $("videoPrevia");

  if (video) {
    video.pause();
    video.removeAttribute("src");
    video.load();
    video.style.objectPosition = "50% 50%";
    video.style.objectFit = "cover";
    video.style.transform = "scale(1)";
    video.muted = !somPreviaAtivado;
    video.volume = 1;
  }

  if ($("editorFigurinha")) {
    $("editorFigurinha").hidden = true;
  }

  if ($("enviarParaFila")) {
    $("enviarParaFila").hidden = true;
  }

  if ($("controleZoom")) {
    $("controleZoom").hidden = true;
  }

  if ($("nivelZoom")) {
    $("nivelZoom").value = "0";
  }

  if ($("valorZoom")) {
    $("valorZoom").textContent = "0%";
  }

  atualizarControlesTrecho();
  atualizarBotaoReproducaoPrevia();
  atualizarBotaoSomPrevia();

  if ($("btnMoverVideo")) {
    $("btnMoverVideo").classList.remove("ativo");
    $("btnMoverVideo").setAttribute("aria-pressed", "false");
    $("btnMoverVideo").textContent = "Mover vídeo";
  }

  if ($("btnPreencher")) {
    $("btnPreencher").classList.remove("ativo");
  }

  atualizarModoMover();
}

// ---------- BUSCAR VÍDEO ----------

async function buscarVideo(event) {
  event.preventDefault();

  if (!usuarioAtual || usuarioAtual.tipo === "moderador") {
    mensagem(
      "resultadoLink",
      "Entre em uma conta para criar uma figurinha.",
      true
    );
    return;
  }

  const botao = $("importarLink");
  const url = $("linkVideo")?.value.trim();
  const autorizado = $("autorizadoVideo")?.checked === true;

  if (!url) {
    mensagem("resultadoLink", "Cole o link do vídeo.", true);
    return;
  }

  if (!autorizado) {
    mensagem(
      "resultadoLink",
      "Confirme que tem autorização para usar o vídeo.",
      true
    );
    return;
  }

  limparEditor();

  if (botao) {
    botao.disabled = true;
    botao.textContent = "Buscando...";
  }

  mensagem("resultadoLink", "Buscando vídeo. Aguarde...");

  try {
    const data = await api("/api/preparar-video", {
      method: "POST",
      body: { url, autorizado: true }
    });

    if (!data.token || !data.preview_url) {
      throw new Error("O servidor não retornou os dados da prévia.");
    }

    tokenVideo = data.token;

    const video = $("videoPrevia");

    if (!video) {
      throw new Error("Elemento de prévia não encontrado.");
    }

    video.crossOrigin = "anonymous";
    video.src = data.preview_url;
    video.style.objectFit = "cover";
    video.style.objectPosition = "50% 50%";
    video.style.transform = "scale(1)";

    video.muted = !somPreviaAtivado;
    video.volume = 1;

    posicaoVideo = { x: 50, y: 50 };
    zoomPercent = 0;

    if ($("enquadramento")) {
      $("enquadramento").value = "preencher";
    }

    if ($("nivelZoom")) {
      $("nivelZoom").value = "0";
    }

    atualizarZoom();

    abrirPainel("editorFigurinha");

    if ($("enviarParaFila")) {
      $("enviarParaFila").hidden = false;
    }

    video.load();
    atualizarEnquadramento();
    atualizarBotaoSomPrevia();

    mensagem(
      "resultadoLink",
      "Vídeo carregado! Confira a prévia e ajuste o enquadramento."
    );

    mensagem("mensagemEditor", "Vídeo pronto para editar.");

  } catch (error) {
    mensagem("resultadoLink", error.message, true);
    limparEditor();
  } finally {
    if (botao) {
      botao.disabled = false;
      botao.textContent = "Buscar vídeo";
    }
  }
}

// ---------- PREENCHER VÍDEO ----------

function preencherVideo() {
  const video = $("videoPrevia");

  if (!video || !tokenVideo) return;

  posicaoVideo = { x: 50, y: 50 };
  modoMover = false;
  zoomPercent = 0;

  video.style.objectFit = "cover";
  video.style.objectPosition = "50% 50%";
  video.style.transform = "scale(1)";

  if ($("enquadramento")) {
    $("enquadramento").value = "preencher";
  }

  atualizarZoom();
  atualizarModoMover();

  if ($("btnPreencher")) {
    $("btnPreencher").classList.add("ativo");
  }

  mensagem("mensagemEditor", "Vídeo ajustado ao formato quadrado.");
}

// ---------- MODO DE MOVIMENTAÇÃO ----------

function atualizarModoMover() {
  const area = $("areaPrevia");
  const botao = $("btnMoverVideo");
  const enquadramento = $("enquadramento")?.value || "preencher";

  const permiteMover =
    enquadramento !== "inteiro" &&
    enquadramento !== "foco";

  if (!permiteMover) {
    modoMover = false;
  }

  if (area) {
    area.classList.toggle("modo-mover", modoMover);
  }

  if (botao) {
    botao.disabled = !tokenVideo || !permiteMover;
    botao.classList.toggle("ativo", modoMover);
    botao.setAttribute("aria-pressed", String(modoMover));
    botao.textContent = modoMover
      ? "Concluir movimento"
      : "Mover vídeo";
  }
}

function alternarMoverVideo() {
  if (!tokenVideo) return;

  const enquadramento = $("enquadramento")?.value || "preencher";

  if (enquadramento === "inteiro" || enquadramento === "foco") {
    mensagem(
      "mensagemEditor",
      "O movimento está disponível nos modos Preencher e Zoom.",
      true
    );
    return;
  }

  modoMover = !modoMover;
  atualizarModoMover();

  mensagem(
    "mensagemEditor",
    modoMover
      ? "Arraste o vídeo com o dedo para posicioná-lo."
      : "Posicionamento concluído."
  );
}

// ---------- ARRASTAR VÍDEO ----------

function iniciarArrasto(event) {
  if (!modoMover || !tokenVideo) return;

  const area = $("areaPrevia");
  if (!area) return;

  event.preventDefault();

  arrastando = true;
  ponteiroId = event.pointerId;

  inicioArrasto = {
    x: event.clientX,
    y: event.clientY,
    posX: posicaoVideo.x,
    posY: posicaoVideo.y,
    largura: area.clientWidth,
    altura: area.clientHeight
  };

  area.setPointerCapture?.(event.pointerId);
}

function moverArrasto(event) {
  if (
    !arrastando ||
    !inicioArrasto ||
    event.pointerId !== ponteiroId
  ) {
    return;
  }

  event.preventDefault();

  const deltaX = event.clientX - inicioArrasto.x;
  const deltaY = event.clientY - inicioArrasto.y;

  const largura = Math.max(inicioArrasto.largura, 1);
  const altura = Math.max(inicioArrasto.altura, 1);

  posicaoVideo.x = Math.max(
    0,
    Math.min(100, inicioArrasto.posX - (deltaX / largura) * 100)
  );

  posicaoVideo.y = Math.max(
    0,
    Math.min(100, inicioArrasto.posY - (deltaY / altura) * 100)
  );

  const video = $("videoPrevia");

  if (video) {
    video.style.objectPosition =
      `${posicaoVideo.x}% ${posicaoVideo.y}%`;
  }
}

function finalizarArrasto(event) {
  if (
    !arrastando ||
    (event && event.pointerId !== ponteiroId)
  ) {
    return;
  }

  arrastando = false;
  ponteiroId = null;
  inicioArrasto = null;
}

// ---------- ENVIAR PARA FILA ----------

async function enviarParaFila() {
  if (!tokenVideo) {
    mensagem("mensagemEditor", "Busque um vídeo antes de enviar.", true);
    return;
  }

  const botao = $("enviarParaFila");
  const title = $("tituloFigurinha")?.value.trim() || "Figurinha";
  const framing = $("enquadramento")?.value || "preencher";
  const autorizado = $("autorizadoVideo")?.checked === true;

  if (!autorizado) {
    mensagem(
      "mensagemEditor",
      "Confirme que tem autorização para usar o vídeo.",
      true
    );
    return;
  }

  const epsilon = 0.05;

  if (
    !Number.isFinite(inicioTrecho) ||
    !Number.isFinite(duracaoTrecho) ||
    inicioTrecho < 0 ||
    duracaoTrecho < 1 ||
    duracaoTrecho > 25 ||
    inicioTrecho + duracaoTrecho > duracaoOriginal + epsilon
  ) {
    mensagem(
      "mensagemEditor",
      "Confira o início e a duração do trecho.",
      true
    );
    return;
  }

  if (botao) {
    botao.disabled = true;
    botao.textContent = "Enviando...";
  }

  mensagem(
    "mensagemEditor",
    "Criando a figurinha e enviando para aprovação..."
  );

  try {
    await api("/api/enviar-para-fila", {
      method: "POST",
      body: {
        token: tokenVideo,
        title,
        framing,
        zoom: zoomPercent,
        start: inicioTrecho,
        duration: duracaoTrecho,
        position: {
          x: posicaoVideo.x,
          y: posicaoVideo.y
        },
        autorizado: true
      }
    });

    mensagem(
      "mensagemEditor",
      "Figurinha enviada para a fila de aprovação!"
    );

    limparEditor();

    if ($("formCriar")) {
      $("formCriar").reset();
    }

    await carregarMinhasFigurinhas();
    await carregarResumoMeuPerfil();

  } catch (error) {
    mensagem("mensagemEditor", error.message, true);
  } finally {
    if (botao) {
      botao.disabled = false;
      botao.textContent = "Enviar para Fila";
    }
  }
}

// ---------- MODERAÇÃO ----------

async function carregarPendentes() {
  const lista = $("listaPendentes");
  if (!lista) return;

  try {
    const resposta = await api("/api/moderador/pendentes");

    const figurinhas = Array.isArray(resposta)
      ? resposta
      : resposta.figurinhas || [];

    lista.replaceChildren();

    if (!figurinhas.length) {
      lista.textContent =
        "Nenhuma figurinha aguardando publicação ou aprovação.";
      return;
    }

    figurinhas.forEach((figurinha) => {
      const card = criarCard(figurinha, "moderacao");

      const botoes = document.createElement("div");
      botoes.className = "botoes-moderacao";

      if (figurinha.status === "pending") {
        const aprovar = document.createElement("button");
        aprovar.type = "button";
        aprovar.textContent = "Aprovar";

        aprovar.addEventListener("click", () => {
          moderar(figurinha.id, "aprovar");
        });

        const rejeitar = document.createElement("button");
        rejeitar.type = "button";
        rejeitar.textContent = "Rejeitar";

        rejeitar.addEventListener("click", () => {
          moderar(figurinha.id, "rejeitar");
        });

        botoes.append(aprovar, rejeitar);
      } else if (
        figurinha.status === "approved" &&
        !figurinha.channel_posted_at
      ) {
        const publicada = document.createElement("button");
        publicada.type = "button";
        publicada.textContent = "Marcar como publicada no canal";
        publicada.className = "botao-publicada";

        publicada.addEventListener("click", () => {
          marcarComoPublicada(figurinha.id, publicada);
        });

        botoes.appendChild(publicada);

        const enviarWhatsApp = document.createElement("button");
        enviarWhatsApp.type = "button";
        enviarWhatsApp.textContent = "Enviar para meu WhatsApp 🔊";
        enviarWhatsApp.className = "botao-publicada";

        enviarWhatsApp.addEventListener("click", () => {
          enviarFigurinhaParaWhatsApp(figurinha.id, enviarWhatsApp);
        });

        botoes.appendChild(enviarWhatsApp);

        const aviso = criarTexto(
          "Aprovada — aguardando publicação no canal do WhatsApp.",
          "status-pendente"
        );

        card.appendChild(aviso);
      }

      if (botoes.children.length) {
        card.appendChild(botoes);
      }

      lista.appendChild(card);
    });

  } catch (error) {
    lista.textContent = error.message;
  }
}

// ---------- HISTÓRICO DA MODERAÇÃO ----------

function criarAreaHistoricoModeracao() {
  const figurinhas = $("figurinhas");

  if (!figurinhas || $("historicoModeracao")) return;

  const area = document.createElement("section");
  area.id = "historicoModeracao";
  area.hidden = true;

  const titulo = document.createElement("h2");
  titulo.textContent = "Meu histórico de moderação";

  const tituloAprovadas = document.createElement("h3");
  tituloAprovadas.textContent = "Aprovadas por mim";

  const aprovadas = document.createElement("div");
  aprovadas.id = "historicoAprovadas";
  aprovadas.className = "grid";

  const tituloRecusadas = document.createElement("h3");
  tituloRecusadas.textContent = "Recusadas por mim";

  const recusadas = document.createElement("div");
  recusadas.id = "historicoRecusadas";
  recusadas.className = "grid";

  area.append(
    titulo,
    tituloAprovadas,
    aprovadas,
    tituloRecusadas,
    recusadas
  );

  const topo = figurinhas.querySelector(".topo");

  if (topo) {
    topo.insertAdjacentElement("afterend", area);
  } else {
    figurinhas.prepend(area);
  }
}

async function carregarHistoricoModeracao() {
  if (usuarioAtual?.tipo !== "moderador") return;

  criarAreaHistoricoModeracao();

  const area = $("historicoModeracao");
  const aprovadas = $("historicoAprovadas");
  const recusadas = $("historicoRecusadas");

  if (!area || !aprovadas || !recusadas) return;

  area.hidden = false;
  aprovadas.textContent = "Carregando...";
  recusadas.textContent = "Carregando...";

  try {
    const resposta = await api("/api/moderador/historico");

    const figurinhas = Array.isArray(resposta)
      ? resposta
      : resposta.figurinhas || [];

    aprovadas.replaceChildren();
    recusadas.replaceChildren();

    const listaAprovadas = figurinhas.filter(
      item => item.status === "approved"
    );

    const listaRecusadas = figurinhas.filter(
      item => item.status === "rejected"
    );

    function adicionarItens(lista, destino, rejeitada = false) {
      if (!lista.length) {
        destino.textContent = "Nenhuma figurinha encontrada.";
        return;
      }

      lista.forEach(item => {
        const card = criarCard(item, "moderacao");

        card.appendChild(
          criarTexto(
            `Decisão em: ${
              item.reviewed_at
                ? new Date(item.reviewed_at).toLocaleString("pt-BR")
                : "Data indisponível"
            }`,
            "notificacao-data"
          )
        );

        if (rejeitada && item.rejection_reason) {
          card.appendChild(
            criarTexto(
              `Motivo: ${item.rejection_reason}`,
              "motivo-recusa"
            )
          );
        }

        destino.appendChild(card);
      });
    }

    adicionarItens(listaAprovadas, aprovadas);
    adicionarItens(listaRecusadas, recusadas, true);

  } catch (error) {
    console.error("Erro ao carregar histórico:", error);
    aprovadas.textContent = error.message;
    recusadas.textContent = error.message;
  }
}

// ---------- ENVIAR FIGURINHA PARA MEU WHATSAPP ----------

async function enviarFigurinhaParaWhatsApp(id, botao) {
  if (botao) {
    botao.disabled = true;
    botao.textContent = "Adicionando à fila...";
  }

  try {
    const resposta = await api(
      `/api/moderador/figurinhas/${encodeURIComponent(id)}/enviar-whatsapp`,
      { method: "POST" }
    );

    alert(resposta.mensagem || "Pedido adicionado à fila!");

    if (botao) {
      botao.textContent = "Pedido enviado à fila ✓";
    }

  } catch (error) {
    alert(error.message);

    if (botao) {
      botao.disabled = false;
      botao.textContent = "Enviar para meu WhatsApp 🔊";
    }
  }
}

// ---------- MARCAR FIGURINHA COMO PUBLICADA ----------

async function marcarComoPublicada(id, botao) {
  const linkInformado = prompt(
    "Cole o link da publicação específica da figurinha no canal do WhatsApp:"
  );

  if (linkInformado === null) return;

  let linkPublicacao;

  try {
    linkPublicacao = new URL(linkInformado.trim());

    if (
      linkPublicacao.protocol !== "https:" ||
      !["whatsapp.com", "www.whatsapp.com"].includes(linkPublicacao.hostname) ||
      !linkPublicacao.pathname.startsWith("/channel/") ||
      linkPublicacao.pathname.split("/").filter(Boolean).length < 3
    ) {
      throw new Error("Link inválido");
    }

  } catch {
    alert("Cole o link de uma publicação específica do canal do WhatsApp.");
    return;
  }

  if (botao) {
    botao.disabled = true;
    botao.textContent = "Registrando publicação...";
  }

  try {
    const resposta = await api(
      `/api/moderador/figurinhas/${encodeURIComponent(id)}/publicada`,
      {
        method: "POST",
        body: {
          channel_post_url: linkPublicacao.href
        }
      }
    );

    alert(
      resposta.mensagem ||
      "Publicação registrada com sucesso!"
    );

    await carregarPendentes();
    await carregarFigurinhas();

  } catch (error) {
    alert(error.message);

    if (botao) {
      botao.disabled = false;
      botao.textContent = "Marcar como publicada no canal";
    }
  }
}

// ---------- APROVAR OU REJEITAR ----------

async function moderar(id, acao) {
  let body;

  if (acao === "rejeitar") {
    const motivo = prompt(
      "Digite o motivo da recusa desta figurinha:"
    );

    if (motivo === null) return;

    if (!motivo.trim()) {
      alert("Você precisa informar o motivo da recusa.");
      return;
    }

    body = {
      reason: motivo.trim()
    };
  }

  try {
    await api(
      `/api/moderador/figurinhas/${encodeURIComponent(id)}/${acao}`,
      {
        method: "POST",
        body
      }
    );

    await carregarPendentes();
    await carregarFigurinhas();
    await carregarHistoricoModeracao();

  } catch (error) {
    alert(error.message);
  }
}

// ---------- PESQUISA ----------

function filtrarFigurinhas() {
  const campo = $("pesquisa");
  if (!campo) return;

  const termo = campo.value.toLowerCase().trim();

  document
    .querySelectorAll("#lista .figurinha-card")
    .forEach((card) => {
      const titulo =
        card.querySelector("h3")?.textContent.toLowerCase() || "";

      card.hidden = !titulo.includes(termo);
    });
}

// ---------- INICIALIZAÇÃO ----------

function inicializarSite() {
  adicionarEstiloBotaoSom();
  adicionarLinkTermosUso();
  adicionarEstiloPerfilPublico();

  atualizarBotaoModerador();
  atualizarBotoesConta();

  $("formConta")?.addEventListener("submit", entrarOuCadastrar);
  $("formCriar")?.addEventListener("submit", buscarVideo);
  $("formModerador")?.addEventListener("submit", loginModerador);

  $("btnEntrar")?.addEventListener("click", () => {
    modoConta = "login";
    atualizarConta();

    fecharPainel("moderacao");
    fecharPainel("criar");
    fecharPainel("perfil");
    fecharPainel("editarPerfil");

    abrirPainel("areaConta");
  });

  $("btnModerador")?.addEventListener("click", () => {
    if (usuarioAtual?.tipo !== "moderador") return;

    fecharPainel("areaConta");
    fecharPainel("criar");
    fecharPainel("perfil");
    fecharPainel("editarPerfil");

    abrirPainel("moderacao");
    carregarHistoricoModeracao();
  });

  $("linkPerfil")?.addEventListener("click", (event) => {
    event.preventDefault();
    abrirPainel("perfil");
    carregarMinhasFigurinhas();
  });

  $("criarFigurinha")?.addEventListener("click", () => {
    fecharPainel("perfil");
    abrirPainel("criar");
  });

  $("sairConta")?.addEventListener("click", sair);
  $("sairModerador")?.addEventListener("click", sair);

  $("fecharConta")?.addEventListener("click", () => {
    fecharPainel("areaConta");
  });

  $("fecharCriar")?.addEventListener("click", () => {
    fecharPainel("criar");
    limparEditor();
  });

  $("fecharModeracao")?.addEventListener("click", () => {
    fecharPainel("moderacao");
  });

  $("btnNotificacoes")?.addEventListener("click", abrirNotificacoes);

  $("fecharNotificacoes")?.addEventListener("click", () => {
    fecharPainel("painelNotificacoes");

    $("btnNotificacoes")?.setAttribute(
      "aria-expanded",
      "false"
    );
  });

  $("mostrarSenhaModerador")?.addEventListener(
    "click",
    alternarVisibilidadeSenha
  );

  $("pesquisa")?.addEventListener("input", filtrarFigurinhas);

  $("btnPreencher")?.addEventListener("click", preencherVideo);
  $("btnMoverVideo")?.addEventListener("click", alternarMoverVideo);
  $("enviarParaFila")?.addEventListener("click", enviarParaFila);

  $("enquadramento")?.addEventListener(
    "change",
    atualizarEnquadramento
  );

  $("nivelZoom")?.addEventListener("input", (event) => {
    alterarZoom(event.target.value);
  });

  // CONTROLES DO TRECHO
  $("inicioTrecho")?.addEventListener("input", (event) => {
    alterarInicioTrecho(event.target.value);
  });

  $("duracaoTrecho")?.addEventListener("input", (event) => {
    alterarDuracaoTrecho(event.target.value);
  });

  $("btnPausarPrevia")?.addEventListener(
    "click",
    alternarReproducaoPrevia
  );

  $("btnSomPrevia")?.addEventListener(
    "click",
    alternarSomPrevia
  );

  configurarTrechoVideo();

  const area = $("areaPrevia");

  area?.addEventListener("pointerdown", iniciarArrasto);
  area?.addEventListener("pointermove", moverArrasto);
  area?.addEventListener("pointerup", finalizarArrasto);
  area?.addEventListener("pointercancel", finalizarArrasto);

  criarBotaoMostrarSenhaConta();

  atualizarConta();
  atualizarVisibilidadeNotificacoes();
  atualizarZoom();
  atualizarControlesTrecho();
  atualizarBotaoReproducaoPrevia();
  atualizarBotaoSomPrevia();

  const perfilNaUrl = new URLSearchParams(
    window.location.search
  ).get("perfil");

  if (perfilNaUrl) {
    abrirPerfilPublico(perfilNaUrl);
  }

  carregarUsuario();
  carregarFigurinhas();
}

// ---------- INICIAR SITE ----------

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", inicializarSite);
} else {
  inicializarSite();
    }
