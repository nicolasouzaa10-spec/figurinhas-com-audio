const $ = (id) => document.getElementById(id);

async function api(url, options = {}) {
  const config = { ...options, headers: { ...(options.headers || {}) } };

  if (config.body && typeof config.body !== "string" && !(config.body instanceof FormData)) {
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

function mostrarMensagem(elemento, mensagem, erro = false) {
  if (!elemento) return;
  elemento.textContent = mensagem;
  elemento.style.color = erro ? "#ff6b6b" : "#65d69a";
}

async function carregarUsuario() {
  try {
    const data = await api("/api/eu");
    const usuario = data.usuario || data.user;

    if (usuario) {
      if ($("nomeUsuario")) $("nomeUsuario").textContent = usuario.username;
      if ($("areaLogin")) $("areaLogin").hidden = true;
      if ($("areaPerfil")) $("areaPerfil").hidden = false;
    }
  } catch (error) {
    console.log("Nenhum usuário conectado.");
  }
}

async function carregarFigurinhas() {
  const lista = $("listaFigurinhas");
  if (!lista) return;

  try {
    const data = await api("/api/figurinhas");
    const figurinhas = data.figurinhas || [];

    lista.replaceChildren();

    if (!figurinhas.length) {
      lista.textContent = "Ainda não há figurinhas publicadas.";
      return;
    }

    figurinhas.forEach((figurinha) => {
      const card = document.createElement("article");
      card.className = "figurinha-card";

      const titulo = document.createElement("h3");
      titulo.textContent = figurinha.title;

      const imagem = document.createElement("img");
      imagem.src = figurinha.image_url;
      imagem.alt = figurinha.title;
      imagem.loading = "lazy";

      const audio = document.createElement("audio");
      audio.controls = true;
      audio.src = figurinha.audio_url;
      audio.preload = "none";

      card.append(titulo, imagem, audio);
      lista.appendChild(card);
    });
  } catch (error) {
    console.error(error);
    lista.textContent = "Não foi possível carregar as figurinhas.";
  }
}

async function entrar(event) {
  event.preventDefault();

  const mensagem = $("mensagemLogin");

  try {
    await api("/api/login", {
      method: "POST",
      body: {
        username: $("loginUsuario").value.trim(),
        password: $("loginSenha").value
      }
    });

    mostrarMensagem(mensagem, "Login realizado!");
    await carregarUsuario();
  } catch (error) {
    mostrarMensagem(mensagem, error.message, true);
  }
}

async function cadastrar(event) {
  event.preventDefault();

  const mensagem = $("mensagemCadastro");

  try {
    await api("/api/cadastro", {
      method: "POST",
      body: {
        username: $("cadastroUsuario").value.trim(),
        password: $("cadastroSenha").value
      }
    });

    mostrarMensagem(mensagem, "Conta criada! Agora faça login.");
    if ($("formCadastro")) $("formCadastro").reset();
  } catch (error) {
    mostrarMensagem(mensagem, error.message, true);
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

async function criarFigurinha(event) {
  event.preventDefault();

  const formulario = $("formCriar");
  const botao = $("importarLink");
  const mensagem = $("resultadoLink");

  const url = $("linkVideo")?.value.trim();
  const title = $("tituloFigurinha")?.value.trim();
  const framing = $("enquadramento")?.value;
  const autorizado = $("autorizadoVideo")?.checked === true;

  if (!url) {
    mostrarMensagem(mensagem, "Cole o link do TikTok ou Instagram.", true);
    return;
  }

  if (!title) {
    mostrarMensagem(mensagem, "Digite um título para a figurinha.", true);
    return;
  }

  if (!autorizado) {
    mostrarMensagem(mensagem, "Confirme que tem autorização para usar o vídeo.", true);
    return;
  }

  if (botao) {
    botao.disabled = true;
    botao.textContent = "Processando...";
  }

  mostrarMensagem(mensagem, "Buscando o vídeo e criando sua figurinha...");

  try {
    const data = await api("/api/importar-link", {
      method: "POST",
      body: { url, title, framing, autorizado: true }
    });

    mostrarMensagem(
      mensagem,
      data.mensagem || data.message || "Figurinha enviada para aprovação!"
    );

    if (formulario) formulario.reset();

    await carregarMinhasFigurinhas();
  } catch (error) {
    mostrarMensagem(mensagem, error.message, true);
  } finally {
    if (botao) {
      botao.disabled = false;
      botao.textContent = "Criar figurinha";
    }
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
      const item = document.createElement("p");
      item.textContent = `${figurinha.title} — ${figurinha.status}`;
      lista.appendChild(item);
    });
  } catch (error) {
    console.error(error);
  }
}

async function loginModerador(event) {
  event.preventDefault();

  try {
    await api("/api/moderador/login", {
      method: "POST",
      body: {
        password: $("senhaModerador").value
      }
    });

    mostrarMensagem($("mensagemModerador"), "Acesso autorizado!");
    await carregarPendentes();
  } catch (error) {
    mostrarMensagem($("mensagemModerador"), error.message, true);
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
      const card = document.createElement("article");
      card.className = "figurinha-card";

      const titulo = document.createElement("h3");
      titulo.textContent = figurinha.title;

      const imagem = document.createElement("img");
      imagem.src = figurinha.image_url;
      imagem.alt = figurinha.title;

      const audio = document.createElement("audio");
      audio.controls = true;
      audio.src = figurinha.audio_url;

      const aprovar = document.createElement("button");
      aprovar.textContent = "Aprovar";
      aprovar.addEventListener("click", () => moderar(figurinha.id, "aprovar"));

      const rejeitar = document.createElement("button");
      rejeitar.textContent = "Rejeitar";
      rejeitar.addEventListener("click", () => moderar(figurinha.id, "rejeitar"));

      card.append(titulo, imagem, audio, aprovar, rejeitar);
      lista.appendChild(card);
    });
  } catch (error) {
    mostrarMensagem($("mensagemModerador"), error.message, true);
  }
}

async function moderar(id, acao) {
  try {
    await api(`/api/moderador/${acao}/${id}`, { method: "POST" });
    await carregarPendentes();
  } catch (error) {
    alert(error.message);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  $("formLogin")?.addEventListener("submit", entrar);
  $("formCadastro")?.addEventListener("submit", cadastrar);
  $("formCriar")?.addEventListener("submit", criarFigurinha);
  $("formModerador")?.addEventListener("submit", loginModerador);

  $("botaoSair")?.addEventListener("click", sair);

  carregarUsuario();
  carregarFigurinhas();
});

