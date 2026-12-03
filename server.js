
const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();

const PORT = process.env.PORT || 3000;

const publicDir = path.join(__dirname, "public");
const stickersDir = path.join(publicDir, "figurinhas");

// Servir os arquivos do site
app.use(express.static(publicDir));

// API que encontra automaticamente os vídeos
app.get("/api/figurinhas", (req, res) => {
  if (!fs.existsSync(stickersDir)) {
    return res.json([]);
  }

  const arquivos = fs.readdirSync(stickersDir);

  const videos = arquivos.filter(arquivo =>
    /\.(mp4|webm|mov)$/i.test(arquivo)
  );

  const resultado = videos.map(video => {
    const nomeBase = path.parse(video).name;

    return {
      nome: nomeBase
        .replace(/[-_]/g, " ")
        .replace(/\b\w/g, letra => letra.toUpperCase()),

      video: `/figurinhas/${encodeURIComponent(video)}`
    };
  });

  res.json(resultado);
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`Figurinhas com áudio rodando na porta ${PORT}`);
});
