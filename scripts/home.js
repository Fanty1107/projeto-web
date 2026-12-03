// home.js - página inicial

// ---------- busca ----------

// manda o texto para a página da categoria escolhida (filmes.html?busca=...)
document.getElementById("formBusca").addEventListener("submit", function (e) {
  e.preventDefault();
  const tipo = document.getElementById("buscaTipo").value;
  const texto = document.getElementById("buscaTexto").value.trim();

  if (texto !== "") {
    window.location.href = paginas[tipo] + "?busca=" + encodeURIComponent(texto);
  }
});


// ---------- chamadas das APIs ----------

// as duas APIs são independentes: se uma falhar a outra continua funcionando
async function carregarFilmesESeries() {
  try {
    const respostas = await Promise.all([
      buscarDados(urlTMDB("/trending/movie/week")),
      buscarDados(urlTMDB("/trending/tv/week"))
    ]);

    const filmes = respostas[0].results.map(converterFilme);
    const series = respostas[1].results.map(converterSerie);

    mostrarCards("gridFilmes", filmes.slice(0, 6), paginas.filmeDetalhe);
    mostrarCards("gridSeries", series.slice(0, 6), paginas.serieDetalhe);
    mostrarFundo(filmes);
  } catch (erro) {
    console.error(erro);
    mostrarErro("Não foi possível carregar filmes e séries agora. Tente recarregar a página.");
  }
}

// animes mais bem avaliados
const consultaAnimes = `
  query {
    Page(page: 1, perPage: 6) {
      media(type: ANIME, sort: SCORE_DESC, isAdult: false) {
        id
        title { romaji english }
        averageScore
        seasonYear
        coverImage { large }
      }
    }
  }`;

// se a API falhar a gente espera um pouco e tenta de novo (até 3 vezes)
async function carregarAnimes() {
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    try {
      const dados = await buscarAniList(consultaAnimes);
      mostrarCards("gridAnimes", dados.Page.media.map(converterAnime), paginas.animeDetalhe);
      return;
    } catch (erro) {
      console.error("AniList, tentativa " + tentativa + ":", erro);
      if (tentativa < 3) {
        await esperar(1500);
      }
    }
  }

  mostrarErro("Não foi possível carregar os animes agora. Tente recarregar a página.");
  esvaziarGrid("gridAnimes");
}


// ---------- início ----------

carregarFilmesESeries();
carregarAnimes();
