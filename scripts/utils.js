// utils.js - constantes e funções compartilhadas por todas as páginas.


const TMDB_KEY = "ad00a32d4848f052602c96aacd56f60b";
const TMDB_URL = "https://api.themoviedb.org/3";
const TMDB_IMG = "https://image.tmdb.org/t/p";
const ANILIST_URL = "https://graphql.anilist.co";

// imagem usada quando o título não tem pôster
const semImagem = "data:image/svg+xml;utf8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513">' +
  '<rect width="100%" height="100%" fill="#221e2e"/>' +
  '<text x="50%" y="50%" fill="#b2abc6" font-family="sans-serif" font-size="20" text-anchor="middle">Sem imagem</text>' +
  '</svg>'
);

// páginas de catálogo e de detalhes usadas nos links dos cards
const paginas = {
  filmes: "filmes.html",
  series: "series.html",
  animes: "animes.html",
  filmeDetalhe: "filme-detalhes.html",
  serieDetalhe: "serie-detalhes.html",
  animeDetalhe: "anime-detalhes.html"
};


// ---------- requisições ----------

async function buscarDados(url) {
  const resposta = await fetch(url);
  if (!resposta.ok) {
    throw new Error("Erro " + resposta.status + " na requisição");
  }
  return await resposta.json();
}

// monta a url da TMDB já com a chave e o idioma
function urlTMDB(caminho) {
  return TMDB_URL + caminho + "?api_key=" + TMDB_KEY + "&language=pt-BR";
}

// o AniList usa GraphQL: um POST com a consulta escrita no corpo
async function buscarAniList(consulta, variaveis) {
  const resposta = await fetch(ANILIST_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json"
    },
    body: JSON.stringify({ query: consulta, variables: variaveis || {} })
  });
  if (!resposta.ok) {
    throw new Error("Erro " + resposta.status + " no AniList");
  }

  const dados = await resposta.json();
  if (dados.errors) {
    throw new Error(dados.errors[0].message);
  }
  return dados.data;
}

function esperar(milissegundos) {
  return new Promise(function (resolver) {
    setTimeout(resolver, milissegundos);
  });
}


// ---------- conversores (APIs -> formato comum) ----------

function converterFilme(f) {
  return {
    tipo: "filmeDetalhe",
    id: f.id,
    titulo: f.title,
    nota: f.vote_average,
    ano: (f.release_date || "").slice(0, 4),
    sinopse: f.overview,
    generos: f.genre_ids || [],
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
    generos: s.genre_ids || [],
    poster: s.poster_path ? TMDB_IMG + "/w342" + s.poster_path : semImagem,
    fundo: s.backdrop_path ? TMDB_IMG + "/w1280" + s.backdrop_path : null
  };
}

function converterAnime(a) {
  let poster = semImagem;
  if (a.coverImage && a.coverImage.large) {
    poster = a.coverImage.large;
  }

  // o AniList dá a nota de 0 a 100, aqui usamos de 0 a 10
  let nota = null;
  if (a.averageScore) {
    nota = a.averageScore / 10;
  }

  return {
    tipo: "animeDetalhe",
    id: a.id,
    titulo: a.title.english || a.title.romaji,
    nota: nota,
    ano: a.seasonYear || "",
    sinopse: "",
    poster: poster,
    fundo: null
  };
}


// ---------- textos ----------

// evita que algum texto da API quebre o HTML
function limparTexto(texto) {
  const div = document.createElement("div");
  div.textContent = texto || "";
  return div.innerHTML;
}

// a descrição do AniList vem com tags HTML (<br>, <i>...), aqui a gente tira
// o <br> vira o separador (um espaço, ou "\n" para manter a quebra de linha)
function tirarHTML(texto, separador) {
  if (!texto) return "";
  return texto.replace(/<br\s*\/?>/gi, separador || " ").replace(/<[^>]*>/g, "").trim();
}

// 136 minutos -> "2h 16min"
function formatarDuracao(minutos) {
  if (!minutos) return "";
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return resto + "min";
  return horas + "h " + resto + "min";
}

// "1999-03-31" -> "31/03/1999"
function formatarData(data) {
  if (!data) return "";
  const partes = data.split("-");
  return partes[2] + "/" + partes[1] + "/" + partes[0];
}

function formatarDinheiro(valor) {
  if (!valor) return "";
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

// monta uma linha da ficha técnica (só se tiver valor)
function linhaFicha(titulo, valor) {
  if (!valor) return "";
  return '<dt class="col-sm-4 col-lg-3">' + titulo + '</dt><dd class="col-sm-8 col-lg-9">' + limparTexto(valor) + "</dd>";
}


// ---------- avisos e carregamento ----------

// aviso amarelo nas páginas de catálogo
function mostrarErro(mensagem) {
  const aviso = `
    <div class="alert alert-warning alert-dismissible mt-4" role="alert">
      ${limparTexto(mensagem)}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Fechar"></button>
    </div>`;
  document.getElementById("avisoErro").insertAdjacentHTML("beforeend", aviso);
}

// aviso nas páginas de detalhes (com link para voltar ao catálogo)
function mostrarErroDetalhe(mensagem, paginaVoltar, textoVoltar) {
  const aviso = `
    <div class="alert alert-warning mt-4" role="alert">
      ${limparTexto(mensagem)}
      <a href="${paginaVoltar}" class="alert-link">${textoVoltar}</a>
    </div>`;
  document.getElementById("avisoErro").insertAdjacentHTML("beforeend", aviso);
  document.getElementById("carregando").classList.add("d-none");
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

// volta a página de catálogo para as listas padrão e limpa a busca
function limparBusca() {
  document.getElementById("buscaTexto").value = "";
  document.getElementById("buscaGenero").value = "";
  document.getElementById("resultados").classList.add("d-none");
  document.getElementById("listasPadrao").classList.remove("d-none");
  esvaziarGrid("gridBusca");
}

// coloca a imagem de fundo na apresentação (usa o primeiro item que tiver imagem)
function mostrarFundo(itens, idHero) {
  const hero = document.getElementById(idHero || "heroFundo");
  if (!hero) return;

  for (let i = 0; i < itens.length; i++) {
    if (itens[i].fundo) {
      hero.style.backgroundImage = "url('" + itens[i].fundo + "')";
      hero.classList.remove("hero-slide--vazio");
      return;
    }
  }
}

// card de um título; "paginaDetalhes" é a página que abre ao clicar (ex: "filme-detalhes.html")
function criarCard(item, paginaDetalhes) {
  const link = paginaDetalhes + "?id=" + item.id;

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

function montarCards(lista, paginaDetalhes) {
  let html = "";
  for (let i = 0; i < lista.length; i++) {
    html += criarCard(lista[i], paginaDetalhes);
  }
  return html;
}

function mostrarCards(idGrid, lista, paginaDetalhes) {
  document.getElementById(idGrid).innerHTML = montarCards(lista, paginaDetalhes);
}

// card simples das páginas de detalhes (elenco, personagens, semelhantes)
// se "link" for vazio o card não é clicável
function montarCard(link, imagem, nome, extra) {
  const abreLink = link ? '<a class="titulo-card" href="' + link + '">' : '<div class="titulo-card">';
  const fechaLink = link ? "</a>" : "</div>";

  return `
    <div class="col">
      ${abreLink}
        <img class="poster" src="${imagem}" alt="${limparTexto(nome)}" loading="lazy">
        <p class="nome">${limparTexto(nome)}</p>
        <p class="meta mb-0">${limparTexto(extra)}</p>
      ${fechaLink}
    </div>`;
}

// elenco da TMDB (filmes e séries)
function montarElenco(atores, idSecao, idGrid) {
  const lista = atores.slice(0, 12);
  const secao = document.getElementById(idSecao || "secaoElenco");
  const grid = document.getElementById(idGrid || "gridElenco");

  if (lista.length === 0) {
    secao.classList.add("d-none");
    return;
  }

  let html = "";
  lista.forEach(function (ator) {
    const foto = ator.profile_path ? TMDB_IMG + "/w185" + ator.profile_path : semImagem;
    html += montarCard(null, foto, ator.name, ator.character || "");
  });
  grid.innerHTML = html;
}

// títulos semelhantes já convertidos para o formato comum
function montarSemelhantes(itens, paginaDetalhes, idSecao, idGrid) {
  const lista = itens.slice(0, 6);
  const secao = document.getElementById(idSecao || "secaoSemelhantes");
  const grid = document.getElementById(idGrid || "gridSemelhantes");

  if (lista.length === 0) {
    secao.classList.add("d-none");
    return;
  }

  let html = "";
  lista.forEach(function (item) {
    html += montarCard(paginaDetalhes + "?id=" + item.id, item.poster, item.titulo, item.ano);
  });
  grid.innerHTML = html;
}

// carrossel do topo: só entram os títulos que têm imagem de fundo
// rotulo = texto da etiqueta (ex: "Filme em alta")
function montarCarrossel(itens, rotulo, paginaDetalhes) {
  const slides = itens.filter(function (item) {
    return item.fundo;
  }).slice(0, 5);

  if (slides.length === 0) return;

  let htmlSlides = "";
  let htmlBotoes = "";

  slides.forEach(function (item, i) {
    const ativo = i === 0 ? "active" : "";
    const sinopse = limparTexto(item.sinopse) || "Sem sinopse disponível.";

    htmlSlides += `
      <div class="carousel-item ${ativo}">
        <div class="hero-slide" style="background-image:url('${item.fundo}')" role="img" aria-label="Imagem de ${limparTexto(item.titulo)}">
          <div class="container hero-conteudo">
            <span class="hero-categoria">${rotulo}</span>
            <h1 class="hero-titulo">${limparTexto(item.titulo)}</h1>
            <p class="hero-sinopse">${sinopse}</p>
            <a class="btn btn-accent" href="${paginaDetalhes}?id=${item.id}">Ver detalhes</a>
          </div>
        </div>
      </div>`;

    const atributos = i === 0 ? 'class="active" aria-current="true"' : "";
    htmlBotoes += `<button type="button" data-bs-target="#heroCarousel" data-bs-slide-to="${i}" ${atributos} aria-label="Slide ${i + 1}"></button>`;
  });

  document.getElementById("heroSlides").innerHTML = htmlSlides;
  document.getElementById("heroIndicators").innerHTML = htmlBotoes;
}

// preenche o select de gêneros com os dados da TMDB
// tipo = "movie" (padrão) ou "tv"
async function carregarGeneros(idSelect, tipo) {
  const resposta = await buscarDados(urlTMDB("/genre/" + (tipo || "movie") + "/list"));
  let opcoes = "";
  resposta.genres.forEach(function (genero) {
    opcoes += '<option value="' + genero.id + '">' + limparTexto(genero.name) + "</option>";
  });
  document.getElementById(idSelect).insertAdjacentHTML("beforeend", opcoes);
}


// ---------- trailer ----------

// procura um trailer do YouTube na lista de vídeos da TMDB (prefere português)
function acharTrailer(videos) {
  const trailers = (videos || []).filter(function (v) {
    return v.site === "YouTube" && v.type === "Trailer";
  });
  if (trailers.length === 0) return null;

  for (let i = 0; i < trailers.length; i++) {
    if (trailers[i].iso_639_1 === "pt") return trailers[i].key;
  }
  return trailers[0].key;
}

// liga o modal do trailer (o código do vídeo fica em data-video no botão #btnTrailer)
function configurarTrailer() {
  const modal = document.getElementById("modalTrailer");
  const video = document.getElementById("videoTrailer");
  if (!modal || !video) return;

  // coloca o vídeo quando o modal abre
  modal.addEventListener("show.bs.modal", function () {
    const chave = document.getElementById("btnTrailer").dataset.video;
    video.src = "https://www.youtube.com/embed/" + chave + "?autoplay=1";
  });

  // tira o vídeo quando fecha, senão o som continua tocando
  modal.addEventListener("hidden.bs.modal", function () {
    video.src = "";
  });
}
