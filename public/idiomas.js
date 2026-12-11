const textosTraduzidos = {
  pt: {
    navFigurinhas: "Figurinhas", navSobre: "Sobre", navAtualizacoes: "📢 Atualizações", entrar: "Entrar", logo: "🔊 Figurinhas com áudio",
    heroTitulo: "Suas figurinhas favoritas em um só lugar", heroSubtitulo: "Escute, crie e compartilhe figurinhas com áudio.", badgeHero: "🔊 FIGURINHAS COM ÁUDIO", pesquisaPlaceholder: "🔎 Pesquisar figurinha...",
    sobreTitulo: "Sobre o site", sobreTexto: "Crie e compartilhe figurinhas com áudio com a comunidade.", atualizacoesTitulo: "📢 Registro de atualizações", atualizacoesSubtitulo: "Acompanhe as novidades e melhorias do site.",
    figurinhasDisponiveis: "Figurinhas disponíveis", carregando: "Carregando..."
  },
  en: {
    navFigurinhas: "Stickers", navSobre: "About", navAtualizacoes: "📢 Updates", entrar: "Sign In", logo: "🔊 Stickers with Audio",
    heroTitulo: "Your favorite stickers in one place", heroSubtitulo: "Listen, create and share stickers with audio.", badgeHero: "🔊 STICKERS WITH AUDIO", pesquisaPlaceholder: "🔎 Search sticker...",
    sobreTitulo: "About the site", sobreTexto: "Create and share audio stickers with the community.", atualizacoesTitulo: "📢 Update Log", atualizacoesSubtitulo: "Follow the news and improvements of the site.",
    figurinhasDisponiveis: "Available stickers", carregando: "Loading..."
  },
  es: {
    navFigurinhas: "Figuritas", navSobre: "Acerca de", navAtualizacoes: "📢 Actualizaciones", entrar: "Ingresar", logo: "🔊 Figuritas con Audio",
    heroTitulo: "Tus figuritas favoritas en un solo lugar", heroSubtitulo: "Escucha, crea y comparte figuritas con audio.", badgeHero: "🔊 FIGURITAS CON AUDIO", pesquisaPlaceholder: "🔎 Buscar figurita...",
    sobreTitulo: "Acerca del sitio", sobreTexto: "Crea y comparte figuritas de audio con la comunidad.", atualizacoesTitulo: "📢 Registro de actualizaciones", atualizacoesSubtitulo: "Sigue las novedades y mejoras del sitio.",
    figurinhasDisponiveis: "Figuritas disponibles", carregando: "Cargando..."
  }
};

function traduzirSite(idioma) {
  const elementos = document.querySelectorAll('[data-i18n]');
  elementos.forEach(el => {
    const chave = el.getAttribute('data-i18n');
    const texto = textosTraduzidos[idioma][chave];
    if (texto) {
      if (el.hasAttribute('data-i18n-placeholder') || el.tagName === 'INPUT') {
        el.placeholder = texto;
      } else {
        el.textContent = texto;
      }
    }
  });
  document.documentElement.lang = idioma;
  localStorage.setItem('lang', idioma);
}

// Ativa os botões de idioma
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.btn-lang').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const idioma = btn.getAttribute('data-lang');
      traduzirSite(idioma);
    });
  });
  
  // Aplica o idioma salvo ao abrir o site
  const idiomaSalvo = localStorage.getItem('lang') || 'pt';
  traduzirSite(idiomaSalvo);
});
