let figurinhas = [];
let categoriaAtual = "todos";

const lista = document.getElementById("lista");
const contador = document.getElementById("contador");
const pesquisa = document.getElementById("pesquisa");
const vazio = document.getElementById("vazio");

async function carregarFigurinhas() {
  try {
    const resposta = await fetch("/api/figurinhas");
    figurinhas = await resposta.json();

    renderizar();

  } catch (erro) {
    console.error("Erro ao carregar figurinhas:", erro);

    figurinhas = [];
    renderizar();
  }
}


function renderizar() {

  const termo = pesquisa.value
    .toLowerCase()
    .trim();

  const filtradas = figurinhas.filter(figurinha => {

    const combinaNome =
      figurinha.nome
        .toLowerCase()
        .includes(termo);

    let combinaCategoria = true;

    if (categoriaAtual !== "todos") {
      combinaCategoria =
        figurinha.nome
          .toLowerCase()
          .includes(categoriaAtual);
    }

    return combinaNome && combinaCategoria;
  });


  lista.innerHTML = "";


  if (filtradas.length === 0) {

    vazio.style.display = "block";

  } else {

    vazio.style.display = "none";

    filtradas.forEach(figurinha => {

      const card = document.createElement("article");

      card.className = "card";

      card.innerHTML = `
        <img
          class="card-img"
          src="${figurinha.imagem}"
          alt="${escaparHTML(figurinha.nome)}"
          loading="lazy"
        >

        <h3>
          ${escaparHTML(figurinha.nome)}
        </h3>

        <audio
          controls
          preload="none"
        >
          <source
            src="${figurinha.audio}"
            type="audio/mpeg"
          >

          Seu navegador não suporta áudio.
        </audio>
      `;

      lista.appendChild(card);
    });
  }


  contador.textContent =
    `${filtradas.length} figurinha${filtradas.length === 1 ? "" : "s"}`;
}


function escaparHTML(texto) {

  const div = document.createElement("div");

  div.textContent = texto;

  return div.innerHTML;
}


pesquisa.addEventListener("input", renderizar);


document.querySelectorAll(".categoria")
  .forEach(botao => {

    botao.addEventListener("click", () => {

      document
        .querySelectorAll(".categoria")
        .forEach(b => b.classList.remove("ativo"));

      botao.classList.add("ativo");

      categoriaAtual =
        botao.dataset.categoria;

      renderizar();
    });
  });


carregarFigurinhas();
