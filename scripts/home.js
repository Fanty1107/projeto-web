// home.js - página inicial

const TMDB_KEY = "ad00a32d4848f052602c96aacd56f60b"; // pegar a chave em themoviedb.org/settings/api
const TMDB_URL = "https://api.themoviedb.org/3";
const TMDB_IMG = "https://image.tmdb.org/t/p";
const JIKAN_URL = "https://api.jikan.moe/v4";//Fora do ar no momento de teste

// nomes das páginas, se alguém mudar o nome de um arquivo é só mudar aqui
const paginas = {
  filmes: "filmes.html",
  series: "series.html",
  animes: "animes.html",
  filmeDetalhe: "filme-detalhes.html",
  serieDetalhe: "serie-detalhes.html",
  animeDetalhe: "anime-detalhes.html"
};

// imagem usada quando o título não tem pôster
const semImagem = "data:image/svg+xml;utf8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513">' +
  '<rect width="100%" height="100%" fill="#221e2e"/>' +
  '<text x="50%" y="50%" fill="#b2abc6" font-family="sans-serif" font-size="20" text-anchor="middle">Sem imagem</text>' +
  '</svg>'
);


// ---------- funções gerais ----------

async function buscarDados(url) {
  const resposta = await fetch(url);
  if (!resposta.ok) {
    throw new Error("Erro " + resposta.status + " na requisição");
  }
  return await resposta.json();
}

function urlTMDB(caminho) {
  return TMDB_URL + caminho + "?api_key=" + TMDB_KEY + "&language=pt-BR";
}

// evita que algum texto da API quebre o HTML
function limparTexto(texto) {
  const div = document.createElement("div");
  div.textContent = texto || "";
  return div.innerHTML;
}


// ---------- converte os dados das APIs para o mesmo formato ----------

function converterFilme(f) {
  return {
    tipo: "filmeDetalhe",
    id: f.id,
    titulo: f.title,
    nota: f.vote_average,
    ano: (f.release_date || "").slice(0, 4),
    sinopse: f.overview,
    poster: f.poster_path ? TMDB_IMG + "/w342" + f.poster_path : semImagem,
    fundo: f.backdrop_path ? TMDB_IMG + "/w1280" + f.backdrop_path : null
  };
}

function converterSerie(s) {
  return {
    tipo: "serieDetalhe",
    id: s.id,
    titulo: s.name,
    nota: s.vote_average,
    ano: (s.first_air_date || "").slice(0, 4),
    sinopse: s.overview,
    poster: s.poster_path ? TMDB_IMG + "/w342" + s.poster_path : semImagem,
    fundo: s.backdrop_path ? TMDB_IMG + "/w1280" + s.backdrop_path : null
  };
}

function converterAnime(a) {
  let poster = semImagem;
  if (a.images && a.images.jpg && a.images.jpg.large_image_url) {
    poster = a.images.jpg.large_image_url;
  }
  return {
    tipo: "animeDetalhe",
    id: a.mal_id,
    titulo: a.title_english || a.title,
    nota: a.score,
    ano: a.year || "",
    sinopse: a.synopsis,
    poster: poster,
    fundo: null
  };
}


// ---------- montagem da tela ----------

function criarCard(item) {
  const link = paginas[item.tipo] + "?id=" + item.id;

  let nota = "";
  if (item.nota) {
    nota = '<span class="nota"><i class="bi bi-star-fill"></i> ' + Number(item.nota).toFixed(1) + "</span>";
  }
  const ano = item.ano ? "· " + item.ano : "";

  return `
    <div class="col">
      <a class="titulo-card" href="${link}">
        <img class="poster" src="${item.poster}" alt="Pôster de ${limparTexto(item.titulo)}" loading="lazy">
        <p class="nome">${limparTexto(item.titulo)}</p>
        <p class="meta mb-0">${nota} ${ano}</p>
      </a>
    </div>`;
}

function mostrarCards(idGrid, lista) {
  let html = "";
  for (let i = 0; i < lista.length; i++) {
    html += criarCard(lista[i]);
  }
  document.getElementById(idGrid).innerHTML = html;
}

// quadradinhos cinza enquanto a API ainda não respondeu
function mostrarCarregando(idGrid) {
  let html = "";
  for (let i = 0; i < 6; i++) {
    html += '<div class="col"><div class="skeleton"></div></div>';
  }
  document.getElementById(idGrid).innerHTML = html;
}

function esvaziarGrid(idGrid) {
  document.getElementById(idGrid).innerHTML = "";
}

function mostrarErro(mensagem) {
  const aviso = `
    <div class="alert alert-warning alert-dismissible mt-4" role="alert">
      ${limparTexto(mensagem)}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Fechar"></button>
    </div>`;
  document.getElementById("avisoErro").insertAdjacentHTML("beforeend", aviso);
}

// coloca a imagem de fundo na apresentação (usa o primeiro filme em alta que tiver imagem)
function mostrarFundo(filmes) {
  for (let i = 0; i < filmes.length; i++) {
    if (filmes[i].fundo) {
      const hero = document.getElementById("heroFundo");
      hero.style.backgroundImage = "url('" + filmes[i].fundo + "')";
      hero.classList.remove("hero-slide--vazio");
      return;
    }
  }
}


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
  if (TMDB_KEY === "COLE_SUA_CHAVE_AQUI") {
    mostrarErro("Falta a chave da TMDB. Cole a sua no começo do arquivo scripts/home.js para carregar filmes e séries.");
    esvaziarGrid("gridFilmes");
    esvaziarGrid("gridSeries");
    return;
  }

  try {
    const respostaFilmes = await buscarDados(urlTMDB("/trending/movie/week"));
    const respostaSeries = await buscarDados(urlTMDB("/trending/tv/week"));

    const filmes = respostaFilmes.results.map(converterFilme);
    const series = respostaSeries.results.map(converterSerie);

    mostrarCards("gridFilmes", filmes.slice(0, 6));
    mostrarCards("gridSeries", series.slice(0, 6));
    mostrarFundo(filmes);
  } catch (erro) {
    console.error(erro);
    mostrarErro("Não foi possível carregar filmes e séries agora. Tente recarregar a página.");
    esvaziarGrid("gridFilmes");
    esvaziarGrid("gridSeries");
  }
}

function esperar(milissegundos) {
  return new Promise(function (resolver) {
    setTimeout(resolver, milissegundos);
  });
}

// o Jikan às vezes responde 429 (muitas requisições) ou erro 5xx,
// então se falhar a gente espera um pouco e tenta de novo (até 3 vezes)
async function carregarAnimes() {
  const url = JIKAN_URL + "/top/anime?limit=6&sfw=true";

  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    try {
      const resposta = await buscarDados(url);
      mostrarCards("gridAnimes", resposta.data.map(converterAnime));
      return;
    } catch (erro) {
      console.error("Jikan, tentativa " + tentativa + ":", erro);
      if (tentativa < 3) {
        await esperar(1500);
      }
    }
  }

  mostrarErro("Não foi possível carregar os animes agora. Tente recarregar a página.");
  esvaziarGrid("gridAnimes");
}


// ---------- início ----------

mostrarCarregando("gridFilmes");
mostrarCarregando("gridSeries");
mostrarCarregando("gridAnimes");

carregarFilmesESeries();
carregarAnimes();
