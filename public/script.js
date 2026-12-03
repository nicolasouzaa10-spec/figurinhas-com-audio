let figurinhas = [];
let modoConta = "login";
let usuarioAtual = null;

const $ = id => document.getElementById(id);

async function api(url, options = {}) {
  const resposta = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(options.headers || {})
    }
  });

  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    throw new Error(dados.erro || "Ocorreu um erro.");
  }

  return dados;
}

function mostrar(id) {
  $(id).hidden = false;
}

function esconder(id) {
  $(id).hidden = true;
}

function fecharPaineis() {
  ["areaConta", "perfil", "criar", "moderacao"].forEach(esconder);
}

function mensagem(id, texto, erro = false) {
  $(id).textContent = texto;
  $(id).style.color = erro ? "#ff6464" : "#24a56a";
}

function mostrarConta(modo = "login") {
  fecharPaineis();
  modoConta = modo;
  $("tituloConta").textContent =
    modo === "login" ? "Entrar" : "Criar conta";
  $("enviarConta").textContent =
    modo === "login" ? "Entrar" : "Criar conta";
  $("trocarConta").firstChild.textContent =
    modo === "login" ? "Não tem conta? " : "Já tem conta? ";
  $("alternarConta").textContent =
    modo === "login" ? "Criar conta" : "Entrar";
  $("formConta").reset();
  mensagem("mensagemConta", "");
  mostrar("areaConta");
}

async function atualizarUsuario() {
  try {
    const dados = await api("/api/eu");
    usuarioAtual = dados.usuario;

    $("btnEntrar").hidden = true;
    $("linkPerfil").hidden = false;

    if (usuarioAtual.tipo === "moderador") {
      $("linkPerfil").textContent = "Moderação";
    } else {
      $("linkPerfil").textContent = "Perfil";
    }
  } catch {
    usuarioAtual = null;
    $("btnEntrar").hidden = false;
    $("linkPerfil").hidden = true;
  }
}

async function carregarFigurinhas() {
  try {
    const dados = await api("/api/figurinhas");
    figurinhas = dados;
    renderizar();
  } catch (erro) {
    console.error(erro);
    $("contador").textContent = "Não foi possível carregar.";
    $("lista").innerHTML = "";
    mostrar("vazio");
  }
}

function criarCard(figurinha) {
  const card = document.createElement("article");
  card.className = "card";

  const linha = document.createElement("div");
  linha.className = "figurinha-linha";

  const imagem = document.createElement("img");
  imagem.className = "card-img";
  imagem.src = figurinha.imagem;
  imagem.alt = figurinha.nome || figurinha.title || "Figurinha";
  imagem.loading = "lazy";

  const botao = document.createElement("button");
  botao.className = "audio-btn";
  botao.type = "button";
  botao.textContent = "🔊";
  botao.setAttribute("aria-label", "Ouvir áudio");

  const audio = document.createElement("audio");
  audio.src = figurinha.audio;
  audio.preload = "none";

  botao.addEventListener("click", async () => {
    if (audio.paused) {
      document.querySelectorAll("audio").forEach(outro => {
        if (outro !== audio) {
          outro.pause();
          outro.currentTime = 0;
        }
      });

      document.querySelectorAll(".audio-btn").forEach(outro => {
        if (outro !== botao) outro.textContent = "🔊";
      });

      try {
        await audio.play();
        botao.textContent = "⏸️";
      } catch {
        mensagem("mensagemCriar", "Não foi possível reproduzir o áudio.", true);
      }
    } else {
      audio.pause();
      botao.textContent = "🔊";
    }
  });

  audio.addEventListener("ended", () => {
    botao.textContent = "🔊";
  });

  linha.append(imagem, botao);

  const titulo = document.createElement("h3");
  titulo.textContent = figurinha.nome || figurinha.title || "Figurinha";

  card.append(linha, titulo, audio);
  return card;
}

function renderizar() {
  const termo = $("pesquisa").value.toLowerCase().trim();

  const filtradas = figurinhas.filter(item =>
    (item.nome || "").toLowerCase().includes(termo)
  );

  $("lista").replaceChildren(
    ...filtradas.map(criarCard)
  );

  $("vazio").hidden = filtradas.length > 0;

  $("contador").textContent =
    `${filtradas.length} figurinha${filtradas.length === 1 ? "" : "s"}`;
}

async function abrirPerfil() {
  if (!usuarioAtual) {
    mostrarConta();
    return;
  }

  if (usuarioAtual.tipo === "moderador") {
    await abrirModeracao();
    return;
  }

  fecharPaineis();
  $("nomePerfil").textContent = usuarioAtual.username;
  mostrar("perfil");

  $("minhasFigurinhas").innerHTML = "<p>Carregando...</p>";

  try {
    const dados = await api("/api/minhas-figurinhas");

    $("minhasFigurinhas").replaceChildren();

    if (!dados.length) {
      $("minhasFigurinhas").innerHTML =
        "<p>Você ainda não enviou figurinhas.</p>";
      return;
    }

    dados.forEach(item => {
      const card = document.createElement("article");
      card.className = "card";

      const titulo = document.createElement("h3");
      titulo.textContent = item.title;

      const status = document.createElement("p");
      const nomes = {
        pending: "⏳ Aguardando aprovação",
        approved: "✅ Aprovada",
        rejected: "❌ Rejeitada"
      };
      status.textContent = nomes[item.status] || item.status;

      card.append(titulo, status);
      $("minhasFigurinhas").appendChild(card);
    });
  } catch (erro) {
    $("minhasFigurinhas").textContent = erro.message;
  }
}

// CADASTRO E LOGIN

$("btnEntrar").addEventListener("click", () => mostrarConta("login"));

$("alternarConta").addEventListener("click", () => {
  mostrarConta(modoConta === "login" ? "cadastro" : "login");
});

$("fecharConta").addEventListener("click", () => esconder("areaConta"));

$("formConta").addEventListener("submit", async event => {
  event.preventDefault();

  const username = $("username").value.trim();
  const password = $("password").value;

  try {
    const rota = modoConta === "login"
      ? "/api/login"
      : "/api/cadastro";

    const dados = await api(rota, {
      method: "POST",
      body: JSON.stringify({ username, password })
    });

    mensagem("mensagemConta", dados.mensagem);
    await atualizarUsuario();

    setTimeout(() => {
      fecharPaineis();
      abrirPerfil();
    }, 500);
  } catch (erro) {
    mensagem("mensagemConta", erro.message, true);
  }
});

// PERFIL

$("linkPerfil").addEventListener("click", event => {
  event.preventDefault();
  abrirPerfil();
});

$("sairConta").addEventListener("click", async () => {
  try {
    await api("/api/logout", { method: "POST" });
    usuarioAtual = null;
    fecharPaineis();
    await atualizarUsuario();
    alert("Você saiu da sua conta.");
  } catch (erro) {
    alert(erro.message);
  }
});

// CRIAR FIGURINHA

$("criarFigurinha").addEventListener("click", () => {
  fecharPaineis();
  $("formCriar").reset();
  $("previaVideo").hidden = true;
  $("resultadoLink").hidden = true;
  mensagem("mensagemCriar", "");
  mostrar("criar");
});

$("fecharCriar").addEventListener("click", () => esconder("criar"));

$("videoArquivo").addEventListener("change", () => {
  const arquivo = $("videoArquivo").files[0];

  if (!arquivo) return;

  const video = $("previaVideo");
  video.src = URL.createObjectURL(arquivo);
  video.hidden = false;
});

$("importarLink").addEventListener("click", async () => {
  const url = $("linkVideo").value.trim();

  if (!url) {
    mensagem("mensagemCriar", "Cole um link primeiro.", true);
    return;
  }

  try {
    const dados = await api("/api/importar-link", {
      method: "POST",
      body: JSON.stringify({ url })
    });

    $("resultadoLink").textContent =
      `${dados.plataforma}: link reconhecido. Agora envie o arquivo do vídeo, se não houver uma opção oficial de importação.`;

    mostrar("resultadoLink");
    mensagem("mensagemCriar", "Link verificado!");
  } catch (erro) {
    mensagem("mensagemCriar", erro.message, true);
  }
});

$("formCriar").addEventListener("submit", async event => {
  event.preventDefault();

  const arquivo = $("videoArquivo").files[0];

  if (!arquivo) {
    mensagem("mensagemCriar", "Escolha um vídeo do celular.", true);
    return;
  }

  const botao = $("enviarFigurinha");
  botao.disabled = true;
  botao.textContent = "Enviando...";

  try {
    const formulario = new FormData();

    formulario.append("title", $("tituloFigurinha").value);
    formulario.append("framing", $("enquadramento").value);
    formulario.append("video", arquivo);

    const dados = await api("/api/figurinhas", {
      method: "POST",
      body: formulario
    });

    mensagem("mensagemCriar", dados.mensagem);
    $("formCriar").reset();
    $("previaVideo").hidden = true;

    setTimeout(() => {
      esconder("criar");
      abrirPerfil();
    }, 1200);

  } catch (erro) {
    mensagem("mensagemCriar", erro.message, true);
  } finally {
    botao.disabled = false;
    botao.textContent = "Enviar para aprovação";
  }
});

// MODERAÇÃO

async function abrirModeracao() {
  fecharPaineis();
  mostrar("moderacao");
  $("listaPendentes").innerHTML = "<p>Carregando...</p>";

  try {
    const dados = await api("/api/moderador/pendentes");

    $("listaPendentes").replaceChildren();

    if (!dados.length) {
      $("listaPendentes").innerHTML =
        "<p>Nenhuma figurinha aguardando aprovação.</p>";
      return;
    }

    dados.forEach(item => {
      const card = document.createElement("article");
      card.className = "card";

      const titulo = document.createElement("h3");
      titulo.textContent = item.title;

      const video = document.createElement("video");
      video.src = item.video_url;
      video.controls = true;
      video.playsInline = true;
      video.style.width = "100%";

      const aprovar = document.createElement("button");
      aprovar.textContent = "Aprovar";
      aprovar.className = "botao-principal";

      const rejeitar = document.createElement("button");
      rejeitar.textContent = "Rejeitar";
      rejeitar.className = "botao-sair";

      aprovar.addEventListener("click", () =>
        analisarFigurinha(item.id, "aprovar")
      );

      rejeitar.addEventListener("click", () =>
        analisarFigurinha(item.id, "rejeitar")
      );

      card.append(titulo, video, aprovar, rejeitar);
      $("listaPendentes").appendChild(card);
    });
  } catch (erro) {
    $("listaPendentes").textContent = erro.message;
  }
}

async function analisarFigurinha(id, acao) {
  try {
    const dados = await api(
      `/api/moderador/figurinhas/${id}/${acao}`,
      { method: "POST" }
    );

    alert(dados.mensagem);
    await abrirModeracao();
  } catch (erro) {
    alert(erro.message);
  }
}

$("fecharModeracao").addEventListener("click", () => esconder("moderacao"));

// INICIALIZAÇÃO

$("pesquisa").addEventListener("input", renderizar);

async function iniciar() {
  await atualizarUsuario();
  await carregarFigurinhas();
}

iniciar();
