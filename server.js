const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();

const PORT = process.env.PORT || 3000;

const publicDir = path.join(__dirname, "public");
const stickersDir = path.join(publicDir, "figurinhas");

// Servir os arquivos do site
app.use(express.static(publicDir));

// API que encontra automaticamente as figurinhas
app.get("/api/figurinhas", (req, res) => {

  if (!fs.existsSync(stickersDir)) {
    return res.json([]);
  }

  const arquivos = fs.readdirSync(stickersDir);

  const imagens = arquivos.filter(arquivo =>
    /\.(webp|png|jpg|jpeg)$/i.test(arquivo)
  );

  const audios = arquivos.filter(arquivo =>
    /\.(mp3|ogg|wav|m4a)$/i.test(arquivo)
  );

  const resultado = imagens
    .map(imagem => {

      const nomeBase = path.parse(imagem).name;

      const audio = audios.find(
        arquivo =>
          path.parse(arquivo).name === nomeBase
      );

      // Se não tiver áudio correspondente, ignora
      if (!audio) {
        return null;
      }

      return {
        nome: nomeBase
          .replace(/[-_]/g, " ")
          .replace(/\b\w/g, letra =>
            letra.toUpperCase()
          ),

        imagem:
          `/figurinhas/${encodeURIComponent(imagem)}`,

        audio:
          `/figurinhas/${encodeURIComponent(audio)}`
      };

    })
    .filter(Boolean);

  res.json(resultado);
});


// Iniciar servidor
app.listen(PORT, () => {

  console.log(
    `Figurinhas com áudio rodando na porta ${PORT}`
  );

});
