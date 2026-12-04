function criarCard(figurinha, tipo = "publica") {
  const card = document.createElement("article");
  card.className = "figurinha-card card";

  if (tipo === "moderacao") {
    card.classList.add("card-moderacao");
  }

  const titulo = document.createElement("h3");
  titulo.textContent =
    figurinha.title || figurinha.nome || "Figurinha";

  card.appendChild(titulo);

  const videoUrl = figurinha.video_url || figurinha.video;
  const imagemUrl = figurinha.image_url || figurinha.imagem;
  const audioUrl = figurinha.audio_url || figurinha.audio;

  if (tipo === "minha" && videoUrl) {
    const areaVideo = document.createElement("div");
    areaVideo.className = "figurinha-video-area";

    const video = document.createElement("video");
    video.src = videoUrl;
    video.playsInline = true;
    video.preload = "metadata";
    video.muted = true;
    video.loop = true;
    video.className = "figurinha-video";

    video.setAttribute(
      "aria-label",
      `Vídeo da figurinha ${titulo.textContent}`
    );

    const som = document.createElement("button");
    som.type = "button";
    som.className = "figurinha-som";
    som.textContent = "🔊";
    som.setAttribute("aria-label", "Ativar ou desativar o som");

    som.addEventListener("click", async (event) => {
      event.stopPropagation();

      video.muted = !video.muted;
      som.textContent = video.muted ? "🔇" : "🔊";

      if (video.paused) {
        try {
          await video.play();
        } catch (error) {
          console.error("Não foi possível reproduzir o vídeo:", error);
        }
      }
    });

    video.addEventListener("click", async () => {
      if (video.paused) {
        try {
          await video.play();
        } catch (error) {
          console.error(error);
        }
      } else {
        video.pause();
      }
    });

    areaVideo.append(video, som);
    card.appendChild(areaVideo);

  } else {
    if (imagemUrl) {
      const imagem = document.createElement("img");
      imagem.src = imagemUrl;
      imagem.alt = titulo.textContent;
      imagem.loading = "lazy";

      if (tipo === "moderacao") {
        imagem.style.width = "90px";
        imagem.style.height = "90px";
        imagem.style.maxWidth = "90px";
        imagem.style.objectFit = "contain";
        imagem.style.display = "block";
        imagem.style.margin = "10px auto";
      }

      card.appendChild(imagem);
    }

    if (audioUrl) {
      const audio = document.createElement("audio");
      audio.controls = true;
      audio.preload = "none";
      audio.src = audioUrl;

      if (tipo === "moderacao") {
        audio.style.width = "100%";
        audio.style.maxWidth = "150px";
      }

      card.appendChild(audio);
    }
  }

  if (tipo === "minha") {
    if (figurinha.status === "approved") {
      card.appendChild(
        criarTexto("Aprovada", "status-aprovado")
      );

    } else if (figurinha.status === "rejected") {
      card.appendChild(
        criarTexto("Recusada", "status-recusada")
      );

      if (figurinha.rejection_reason) {
        card.appendChild(
          criarTexto(
            `Motivo: ${figurinha.rejection_reason}`,
            "motivo-recusa"
          )
        );
      }

      const apagar = document.createElement("button");
      apagar.type = "button";
      apagar.textContent = "Apagar";
      apagar.className = "botao-apagar-figurinha";

      apagar.addEventListener("click", async () => {
        const confirmar = confirm(
          "Tem certeza de que deseja apagar esta figurinha recusada?"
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

        } catch (error) {
          alert(error.message);
          apagar.disabled = false;
          apagar.textContent = "Apagar";
        }
      });

      card.appendChild(apagar);

    } else {
      card.appendChild(
        criarTexto("Pendente", "status-pendente")
      );
    }
  }

  return card;
}
