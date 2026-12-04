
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

function abrirPainel(id) {
  if ($(id)) $(id).hidden = false;
}

function fecharPainel(id) {
  if ($(id)) $(id).hidden = true;
}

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

async function carregarUsuario() {
  try {
    const data = await api("/api/eu");
    usuarioAtual = data.usuario || null;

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
      return;
    }

    if ($("nomePerfil")) {
      $("nomePerfil").textContent = usuarioAtual.username;
    }

    if ($("linkPerfil")) {
      $("linkPerfil").hidden = false;
    }

    await carregarMinhasFigurinhas();
  } catch {
    usuarioAtual = null;
  }
}

// LOGIN E CADASTRO

async function entrarOuCadastrar(event) {
  event.preventDefault();

  const username = $("username")?.value.trim();
  const password = $("password")?.value;

  if (!username || !password) {
    mensagem("mensagemConta", "Preencha todos os campos.", true);
    return;
  }

  try {
    if (modoConta === "login") {
      await api("/api/login", {
        method: "POST",
        body: { username, password }
      });

      await carregarUsuario();

      if (usuarioAtual?.tipo !== "moderador") {
        fecharPainel("areaConta");
        abrirPainel("perfil");
      }
    } else {
      await api("/api/cadastro", {
        method: "POST",
        body: { username, password }
      });

      mensagem("mensagemConta", "Conta criada! Faça login para continuar.");

      modoConta = "login";
      atualizarConta();
    }
  } catch (error) {
    mensagem("mensagemConta", error.message, true);
  }
}

// LOGIN DO MODERADOR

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

    if ($("formModerador")) {
      $("formModerador").hidden = true;
    }

    if ($("painelPendentes")) {
      $("painelPendentes").hidden = false;
    }

    mensagem("mensagemModerador", "Login de moderador realizado!");
    await carregarPendentes();
  } catch (error) {
    mensagem("mensagemModerador", error.message, true);
  } finally {
    if (botao) {
      botao.disabled = false;
      botao.textContent = "Entrar na moderação";
    }
  }
}

// SAIR

async function sair() {
  try {
    await api("/api/logout", { method: "POST" });
    location.reload();
  } catch (error) {
    alert(error.message);
  }
}

// CARDS DE FIGURINHAS

function criarCard(figurinha, tipo = "publica") {
  const card = document.createElement("article");
  card.className = "figurinha-card";

  const titulo = document.createElement("h3");
  titulo.textContent =
    figurinha.title || figurinha.nome || "Figurinha";

  card.appendChild(titulo);

  const imagemUrl = figurinha.image_url || figurinha.imagem;

  if (imagemUrl) {
    const imagem = document.createElement("img");
    imagem.src = imagemUrl;
    imagem.alt = titulo.textContent;
    imagem.loading = "lazy";
    card.appendChild(imagem);
  }

  const audioUrl = figurinha.audio_url || figurinha.audio;

  if (audioUrl) {
    const audio = document.createElement("audio");
    audio.controls = true;
    audio.preload = "none";
    audio.src = audioUrl;
    card.appendChild(audio);
  }

  if (tipo === "minha") {
    const status = document.createElement("p");
    status.textContent =
      `Status: ${figurinha.status || "pendente"}`;
    card.appendChild(status);
  }

  return card;
}

// FIGURINHAS PÚBLICAS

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

// MINHAS FIGURINHAS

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

// CONFIGURAR PRÉVIA CONFORME ENQUADRAMENTO

function atualizarEnquadramento() {
  const video = $("videoPrevia");
  const enquadramento = $("enquadramento")?.value || "preencher";

  if (!video || !tokenVideo) return;

  if (enquadramento === "inteiro" || enquadramento === "foco") {
    modoMover = false;
    posicaoVideo = { x: 50, y: 50 };

    video.style.objectFit = "contain";
    video.style.objectPosition = "50% 50%";

    atualizarModoMover();

    mensagem(
      "mensagemEditor",
      "O vídeo inteiro será exibido dentro do quadrado."
    );

    return;
  }

  video.style.objectFit = "cover";
  video.style.objectPosition =
    `${posicaoVideo.x}% ${posicaoVideo.y}%`;

  mensagem(
    "mensagemEditor",
    "O vídeo preencherá o quadrado. Você pode ajustar a posição."
  );
}

// LIMPAR EDITOR

function limparEditor() {
  tokenVideo = null;
  posicaoVideo = { x: 50, y: 50 };
  modoMover = false;
  arrastando = false;
  ponteiroId = null;
  inicioArrasto = null;

  const video = $("videoPrevia");

  if (video) {
    video.pause();
    video.removeAttribute("src");
    video.load();
    video.style.objectPosition = "50% 50%";
    video.style.objectFit = "cover";
  }

  if ($("editorFigurinha")) {
    $("editorFigurinha").hidden = true;
  }

  if ($("enviarParaFila")) {
    $("enviarParaFila").hidden = true;
  }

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

// BUSCAR VÍDEO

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
  const title = $("tituloFigurinha")?.value.trim();
  const autorizado = $("autorizadoVideo")?.checked === true;

  if (!url || !title) {
    mensagem("resultadoLink", "Preencha o nome e o link do vídeo.", true);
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

    video.src = data.preview_url;
    video.style.objectFit = "cover";
    video.style.objectPosition = "50% 50%";

    posicaoVideo = { x: 50, y: 50 };

    if ($("enquadramento")) {
      $("enquadramento").value = "preencher";
    }

    abrirPainel("editorFigurinha");

    if ($("enviarParaFila")) {
      $("enviarParaFila").hidden = false;
    }

    video.load();
    atualizarEnquadramento();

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

// BOTÃO PREENCHER

function preencherVideo() {
  const video = $("videoPrevia");

  if (!video || !tokenVideo) return;

  posicaoVideo = { x: 50, y: 50 };
  modoMover = false;

  video.style.objectFit = "cover";
  video.style.objectPosition = "50% 50%";

  if ($("enquadramento")) {
    $("enquadramento").value = "preencher";
  }

  atualizarModoMover();

  if ($("btnPreencher")) {
    $("btnPreencher").classList.add("ativo");
  }

  mensagem("mensagemEditor", "Vídeo ajustado ao formato quadrado.");
}

// ATUALIZAR MODO DE MOVIMENTAÇÃO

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

// ATIVAR/DESATIVAR MOVER VÍDEO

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

// ARRASTAR VÍDEO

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

  // O percentual acompanha o object-position usado na prévia
  // e enviado ao servidor para o recorte final.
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

// ENVIAR PARA FILA

async function enviarParaFila() {
  if (!tokenVideo) {
    mensagem("mensagemEditor", "Busque um vídeo antes de enviar.", true);
    return;
  }

  const botao = $("enviarParaFila");
  const title = $("tituloFigurinha")?.value.trim();
  const framing = $("enquadramento")?.value || "preencher";
  const autorizado = $("autorizadoVideo")?.checked === true;

  if (!title) {
    mensagem("mensagemEditor", "Digite o nome da figurinha.", true);
    return;
  }

  if (!autorizado) {
    mensagem(
      "mensagemEditor",
      "Confirme que tem autorização para usar o vídeo.",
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
  } catch (error) {
    mensagem("mensagemEditor", error.message, true);
  } finally {
    if (botao) {
      botao.disabled = false;
      botao.textContent = "Enviar para Fila";
    }
  }
}

// MODERAÇÃO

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
      lista.textContent = "Nenhuma figurinha pendente.";
      return;
    }

    figurinhas.forEach((figurinha) => {
      const card = criarCard(figurinha);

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

      card.append(aprovar, rejeitar);
      lista.appendChild(card);
    });
  } catch (error) {
    lista.textContent = error.message;
  }
}

async function moderar(id, acao) {
  try {
    await api(`/api/moderador/figurinhas/${id}/${acao}`, {
      method: "POST"
    });

    await carregarPendentes();
    await carregarFigurinhas();
  } catch (error) {
    alert(error.message);
  }
}

// PESQUISA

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

// INICIALIZAÇÃO

document.addEventListener("DOMContentLoaded", () => {
  $("formConta")?.addEventListener("submit", entrarOuCadastrar);
  $("formCriar")?.addEventListener("submit", buscarVideo);
  $("formModerador")?.addEventListener("submit", loginModerador);

  $("btnEntrar")?.addEventListener("click", () => {
    modoConta = "login";
    atualizarConta();
    abrirPainel("areaConta");
  });

  $("btnModerador")?.addEventListener("click", () => {
    abrirPainel("moderacao");
  });

  $("linkPerfil")?.addEventListener("click", (event) => {
    event.preventDefault();
    abrirPainel("perfil");
    carregarMinhasFigurinhas();
  });

  $("criarFigurinha")?.addEventListener("click", () => {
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

  $("pesquisa")?.addEventListener("input", filtrarFigurinhas);
  $("btnPreencher")?.addEventListener("click", preencherVideo);
  $("btnMoverVideo")?.addEventListener("click", alternarMoverVideo);
  $("enviarParaFila")?.addEventListener("click", enviarParaFila);

  $("enquadramento")?.addEventListener(
    "change",
    atualizarEnquadramento
  );

  const area = $("areaPrevia");

  area?.addEventListener("pointerdown", iniciarArrasto);
  area?.addEventListener("pointermove", moverArrasto);
  area?.addEventListener("pointerup", finalizarArrasto);
  area?.addEventListener("pointercancel", finalizarArrasto);

  atualizarConta();
  carregarUsuario();
  carregarFigurinhas();
});
