
let figurinhas = [];
let categoriaAtual = "todos";

const lista = document.getElementById("lista");
const contador = document.getElementById("contador");
const pesquisa = document.getElementById("pesquisa");
const vazio = document.getElementById("vazio");

async function carregarFigurinhas() {
  try {
    const resposta = await fetch("/api/figurinhas");

    if (!resposta.ok) {
      throw new Error("Falha ao carregar figurinhas");
    }

    figurinhas = await resposta.json();
    renderizar();

  } catch (erro) {
    console.error("Erro:", erro);
    figurinhas = [];
    renderizar();
  }
}

function renderizar() {
  const termo = pesquisa.value.toLowerCase().trim();

  const filtradas = figurinhas.filter(figurinha => {
    const nome = figurinha.nome.toLowerCase();

    const combinaNome = nome.includes(termo);

    const combinaCategoria =
      categoriaAtual === "todos" ||
      nome.includes(categoriaAtual);

    return combinaNome && combinaCategoria;
  });

  lista.innerHTML = "";

  vazio.style.display =
    filtradas.length ? "none" : "block";

  filtradas.forEach(figurinha => {
    const card = document.createElement("article");
    card.className = "card";

    // Linha da figurinha e do alto-falante
    const linha = document.createElement("div");
    linha.className = "figurinha-linha";

    // Imagem animada
    const imagem = document.createElement("img");
    imagem.className = "card-img";
    imagem.src = figurinha.imagem;
    imagem.alt = figurinha.nome;
    imagem.loading = "lazy";

    // Botão de alto-falante
    const botao = document.createElement("button");
    botao.className = "audio-btn";
    botao.type = "button";
    botao.textContent = "🔊";
    botao.setAttribute("aria-label", "Ouvir áudio");

    // Arquivo de áudio
    const audio = document.createElement("audio");
    audio.src = figurinha.audio;
    audio.preload = "none";

    botao.addEventListener("click", async () => {
      if (audio.paused) {

        // Parar outros áudios
        document.querySelectorAll("audio").forEach(outro => {
          if (outro !== audio) {
            outro.pause();
            outro.currentTime = 0;
          }
        });

        document.querySelectorAll(".audio-btn").forEach(outro => {
          if (outro !== botao) {
            outro.textContent = "🔊";
          }
        });

        try {
          await audio.play();
          botao.textContent = "⏸️";
        } catch (erro) {
          botao.textContent = "⚠️";
          console.error("Erro ao reproduzir áudio:", erro);
        }

      } else {
        audio.pause();
        botao.textContent = "🔊";
      }
    });

    audio.addEventListener("ended", () => {
      botao.textContent = "🔊";
    });

    audio.addEventListener("error", () => {
      botao.textContent = "⚠️";
    });

    // Montar figurinha
    linha.append(imagem, botao);

    const titulo = document.createElement("h3");
    titulo.textContent = "Seja bem-vindo ano novo";

    card.append(linha, titulo, audio);
    lista.appendChild(card);
  });

  contador.textContent =
    `${filtradas.length} figurinha${filtradas.length === 1 ? "" : "s"}`;
}

// Pesquisa
pesquisa.addEventListener("input", renderizar);

// Categorias
document.querySelectorAll(".categoria").forEach(botao => {
  botao.addEventListener("click", () => {

    document.querySelectorAll(".categoria").forEach(item => {
      item.classList.remove("ativo");
    });

    botao.classList.add("ativo");
    categoriaAtual = botao.dataset.categoria;

    renderizar();
  });
});

// Carregar figurinhas
carregarFigurinhas();
