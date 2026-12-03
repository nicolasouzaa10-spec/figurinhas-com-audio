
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
  const painel = $(id);
  if (painel) painel.hidden = false;
}

function fecharPainel(id) {
  const painel = $(id);
  if (painel) painel.hidden = true;
}

function atualizarConta() {
  const titulo = $("tituloConta");
  const botao = $("enviarConta");
  const trocar = $("trocarConta");

  if (titulo) titulo.textContent = modoConta === "login" ? "Entrar" : "Criar conta";
  if (botao) botao.textContent = modoConta === "login" ? "Entrar" : "Criar conta";

  if (trocar) {
    trocar.replaceChildren();

    const texto = document.createTextNode(
      modoConta === "login" ? "Não tem conta? " : "Já tem conta? "
    );

    const botaoTrocar = document.createElement("button");
    botaoTrocar.type = "button";
    botaoTrocar.id = "alternarConta";
    botaoTrocar.textContent = modoConta === "login" ? "Criar conta" : "Entrar";
    botaoTrocar.addEventListener("click", () => {
      modoConta = modoConta === "login" ? "cadastro" : "login";
      mensagem("mensagemConta", "");
      atualizarConta();
    });

    trocar.append(texto, botaoTrocar);
  }
}

async function carregarUsuario() {
  try {
    const data = await api("/api/eu");
    usuarioAtual = data.usuario || data.user || null;

    if (!usuarioAtual) return;

    if ($("nomePerfil")) {
      $("nomePerfil").textContent = "@" + usuarioAtual.username;
    }

    if ($("linkPerfil")) $("linkPerfil").hidden = false;

    await carregarMinhasFigurinhas();
  } catch (error) {
    usuarioAtual = null;
  }
}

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

      mensagem("mensagemConta", "Login realizado!");
    } else {
      await api("/api/cadastro", {
        method: "POST",
        body: { username, password }
      });

      mensagem("mensagemConta", "Conta criada! Agora entre com sua conta.");
      modoConta = "login";
      atualizarConta();
      return;
    }

    await carregarUsuario();
    fecharPainel("areaConta");
    abrirPainel("perfil");
  } catch (error) {
    mensagem("mensagemConta", error.message, true);
  }
}

async function sair() {
  try {
    await api("/api/logout", { method: "POST" });
    location.reload();
  } catch (error) {
    alert(error.message);
  }
}

function criarCard(figurinha) {
  const card = document.createElement("article");
  card.className = "figurinha-card";

  const titulo = document.createElement("h3");
  titulo.textContent = figurinha.title || "Figurinha";

  card.appendChild(titulo);

  if (figurinha.image_url) {
    const imagem = document.createElement("img");
    imagem.src = figurinha.image_url;
    imagem.alt = figurinha.title || "Figurinha";
    imagem.loading = "lazy";
    card.appendChild(imagem);
  }

  if (figurinha.audio_url) {
    const audio = document.createElement("audio");
    audio.controls = true;
    audio.preload = "none";
    audio.src = figurinha.audio_url;
    card.appendChild(audio);
  }

  return card;
}

async function carregarFigurinhas() {
  const lista = $("lista");
  const vazio = $("vazio");
  const contador = $("contador");

  if (!lista) return;

  try {
    const data = await api("/api/figurinhas");
    const figurinhas = data.figurinhas || [];

    lista.replaceChildren();

    if (contador) {
      contador.textContent = `${figurinhas.length} figurinha(s)`;
    }

    if (vazio) vazio.hidden = figurinhas.length !== 0;

    figurinhas.forEach((figurinha) => {
      lista.appendChild(criarCard(figurinha));
    });
  } catch (error) {
    console.error(error);
    if (contador) contador.textContent = "Erro ao carregar";
  }
}

async function carregarMinhasFigurinhas() {
  const lista = $("minhasFigurinhas");
  if (!lista) return;

  try {
    const data = await api("/api/minhas-figurinhas");
    const figurinhas = data.figurinhas || [];

    lista.replaceChildren();

    if (!figurinhas.length) {
      lista.textContent = "Você ainda não enviou figurinhas.";
      return;
    }

    figurinhas.forEach((figurinha) => {
      const item = document.createElement("div");
      item.className = "figurinha-card";

      const titulo = document.createElement("h3");
      titulo.textContent = figurinha.title;

      const status = document.createElement("p");
      status.textContent = `Status: ${figurinha.status}`;

      item.append(titulo, status);
      lista.appendChild(item);
    });
  } catch (error) {
    console.error(error);
  }
}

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
    mensagem("resultadoLink", "Confirme que tem autorização para usar o vídeo.", true);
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
      data.mensagem || data.message || "Figurinha enviada para aprovação!"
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

async function loginModerador(event) {
  event.preventDefault();

  try {
    await api("/api/moderador/login", {
      method: "POST",
      body: {
        password: $("senhaModerador")?.value
      }
    });

    mensagem("mensagemModerador", "Acesso autorizado!");
    await carregarPendentes();
  } catch (error) {
    mensagem("mensagemModerador", error.message, true);
  }
}

async function carregarPendentes() {
  const lista = $("listaPendentes");
  if (!lista) return;

  try {
    const data = await api("/api/moderador/pendentes");
    const figurinhas = data.figurinhas || [];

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
      aprovar.addEventListener("click", () => moderar(figurinha.id, "aprovar"));

      const rejeitar = document.createElement("button");
      rejeitar.type = "button";
      rejeitar.textContent = "Rejeitar";
      rejeitar.addEventListener("click", () => moderar(figurinha.id, "rejeitar"));

      card.append(aprovar, rejeitar);
      lista.appendChild(card);
    });
  } catch (error) {
    mensagem("mensagemModerador", error.message, true);
  }
}

async function moderar(id, acao) {
  try {
    await api(`/api/moderador/${acao}/${id}`, {
      method: "POST"
    });

    await carregarPendentes();
  } catch (error) {
    alert(error.message);
  }
}

function configurarPesquisa() {
  const campo = $("pesquisa");
  if (!campo) return;

  campo.addEventListener("input", () => {
    const termo = campo.value.toLowerCase().trim();

    document.querySelectorAll("#lista .figurinha-card").forEach((card) => {
      const titulo = card.querySelector("h3")?.textContent.toLowerCase() || "";
      card.hidden = !titulo.includes(termo);
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  $("formConta")?.addEventListener("submit", entrarOuCadastrar);
  $("formCriar")?.addEventListener("submit", criarFigurinha);

  $("btnEntrar")?.addEventListener("click", () => {
    modoConta = "login";
    atualizarConta();
    abrirPainel("areaConta");
  });

  $("linkPerfil")?.addEventListener("click", (event) => {
    event.preventDefault();
    abrirPainel("perfil");
    carregarMinhasFigurinhas();
  });

  $("criarFigurinha")?.addEventListener("click", () => abrirPainel("criar"));
  $("sairConta")?.addEventListener("click", sair);

  $("fecharConta")?.addEventListener("click", () => fecharPainel("areaConta"));
  $("fecharCriar")?.addEventListener("click", () => fecharPainel("criar"));
  $("fecharModeracao")?.addEventListener("click", () => fecharPainel("moderacao"));

  $("alternarConta")?.addEventListener("click", () => {
    modoConta = modoConta === "login" ? "cadastro" : "login";
    atualizarConta();
  });

  configurarPesquisa();

  carregarUsuario();
  carregarFigurinhas();
});
