const $ = (id) => document.getElementById(id);

let modoConta = "login";
let usuarioAtual = null;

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
    titulo.textContent = modoConta === "login" ? "Entrar" : "Criar conta";
  }

  if (botao) {
    botao.textContent = modoConta === "login" ? "Entrar" : "Criar conta";
  }

  if (trocar) {
    trocar.replaceChildren(
      document.createTextNode(
        modoConta === "login" ? "Não tem conta? " : "Já tem conta? "
      )
    );

    const alternar = document.createElement("button");
    alternar.type = "button";
    alternar.textContent = modoConta === "login" ? "Criar conta" : "Entrar";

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

// LOGIN E CADASTRO DE USUÁRIOS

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

      mensagem("mensagemConta", "Conta criada com sucesso!");

      modoConta = "login";
      atualizarConta();
      return;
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

  const botao = $("formModerador")?.querySelector("button[type='submit']");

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

// SAIR DA CONTA OU DA MODERAÇÃO

async function sair() {
  try {
    await api("/api/logout", { method: "POST" });
    location.reload();
  } catch (error) {
    alert(error.message);
  }
}

// CRIAR CARD DE FIGURINHA

function criarCard(figurinha, tipo = "publica") {
  const card = document.createElement("article");
  card.className = "figurinha-card";

  const titulo = document.createElement("h3");
  titulo.textContent = figurinha.title || figurinha.nome || "Figurinha";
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
    status.textContent = `Status: ${figurinha.status || "pendente"}`;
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

// CRIAR FIGURINHA POR LINK

async function criarFigurinha(event) {
  event.preventDefault();

  const botao = $("importarLink");
  const formulario = $("formCriar");

  const url = $("linkVideo")?.value.trim();
  const title = $("tituloFigurinha")?.value.trim();
  const framing = $("enquadramento")?.value;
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

  if (botao) {
    botao.disabled = true;
    botao.textContent = "Processando...";
  }

  mensagem("resultadoLink", "Buscando o vídeo e criando sua figurinha...");

  try {
    const data = await api("/api/importar-link", {
      method: "POST",
      body: {
        url,
        title,
        framing,
        autorizado: true
      }
    });

    mensagem(
      "resultadoLink",
      data.mensagem || "Figurinha enviada para aprovação!"
    );

    if (formulario) formulario.reset();

    await carregarMinhasFigurinhas();
  } catch (error) {
    mensagem("resultadoLink", error.message, true);
  } finally {
    if (botao) {
      botao.disabled = false;
      botao.textContent = "Criar figurinha";
    }
  }
}

// LISTA DE FIGURINHAS PENDENTES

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

// APROVAR OU REJEITAR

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

// PESQUISAR FIGURINHAS

function filtrarFigurinhas() {
  const campo = $("pesquisa");
  if (!campo) return;

  const termo = campo.value.toLowerCase().trim();

  document.querySelectorAll("#lista .figurinha-card").forEach((card) => {
    const titulo =
      card.querySelector("h3")?.textContent.toLowerCase() || "";

    card.hidden = !titulo.includes(termo);
  });
}

// INICIALIZAÇÃO

document.addEventListener("DOMContentLoaded", () => {
  $("formConta")?.addEventListener("submit", entrarOuCadastrar);

  $("formCriar")?.addEventListener("submit", criarFigurinha);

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

  // BOTÃO SAIR DA MODERAÇÃO
  $("sairModerador")?.addEventListener("click", sair);

  $("fecharConta")?.addEventListener("click", () => {
    fecharPainel("areaConta");
  });

  $("fecharCriar")?.addEventListener("click", () => {
    fecharPainel("criar");
  });

  $("fecharModeracao")?.addEventListener("click", () => {
    fecharPainel("moderacao");
  });

  $("pesquisa")?.addEventListener("input", filtrarFigurinhas);

  atualizarConta();

  carregarUsuario();
  carregarFigurinhas();
});
