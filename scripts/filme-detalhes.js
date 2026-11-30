// filme-detalhes.js - página de detalhes de um filme (usa a API da TMDB)
// a página recebe o id pela url: filme-detalhes.html?id=603

const TMDB_KEY = "ad00a32d4848f052602c96aacd56f60b"; 
const TMDB_URL = "https://api.themoviedb.org/3";
const TMDB_IMG = "https://image.tmdb.org/t/p";

const paginaDetalhes = "filme-detalhes.html";

// imagem usada quando não tem foto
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

function limparTexto(texto) {
  const div = document.createElement("div");
  div.textContent = texto || "";
  return div.innerHTML;
}

function mostrarErro(mensagem) {
  const aviso = `
    <div class="alert alert-warning mt-4" role="alert">
      ${limparTexto(mensagem)}
      <a href="filmes.html" class="alert-link">Voltar para os filmes</a>
    </div>`;
  document.getElementById("avisoErro").insertAdjacentHTML("beforeend", aviso);
  document.getElementById("carregando").classList.add("d-none");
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
  return valor.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}


// ---------- montagem da página ----------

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

function montarElenco(atores) {
  const lista = atores.slice(0, 12);
  if (lista.length === 0) {
    document.getElementById("secaoElenco").classList.add("d-none");
    return;
  }

  let html = "";
  lista.forEach(function (ator) {
    const foto = ator.profile_path ? TMDB_IMG + "/w185" + ator.profile_path : semImagem;
    html += montarCard(null, foto, ator.name, ator.character || "");
  });
  document.getElementById("gridElenco").innerHTML = html;
}

function montarSemelhantes(filmes) {
  const lista = filmes.slice(0, 6);
  if (lista.length === 0) {
    document.getElementById("secaoSemelhantes").classList.add("d-none");
    return;
  }

  let html = "";
  lista.forEach(function (f) {
    const poster = f.poster_path ? TMDB_IMG + "/w342" + f.poster_path : semImagem;
    const ano = (f.release_date || "").slice(0, 4);
    html += montarCard(paginaDetalhes + "?id=" + f.id, poster, f.title, ano);
  });
  document.getElementById("gridSemelhantes").innerHTML = html;
}

// procura um trailer do YouTube (prefere português, depois qualquer idioma)
function acharTrailer(videos) {
  const trailers = videos.filter(function (v) {
    return v.site === "YouTube" && v.type === "Trailer";
  });
  if (trailers.length === 0) return null;

  for (let i = 0; i < trailers.length; i++) {
    if (trailers[i].iso_639_1 === "pt") return trailers[i].key;
  }
  return trailers[0].key;
}

// monta uma linha da ficha técnica (só se tiver valor)
function linhaFicha(titulo, valor) {
  if (!valor) return "";
  return '<dt class="col-sm-4 col-lg-3">' + titulo + '</dt><dd class="col-sm-8 col-lg-9">' + limparTexto(valor) + "</dd>";
}

function montarPagina(filme) {
  const titulo = filme.title;
  const ano = (filme.release_date || "").slice(0, 4);

  document.title = titulo + " — LetterMoe";

  // topo
  document.getElementById("detalheTitulo").textContent = titulo;
  document.getElementById("detalheSlogan").textContent = filme.tagline || "";
  if (filme.backdrop_path) {
    const fundo = document.getElementById("detalheFundo");
    fundo.style.backgroundImage = "url('" + TMDB_IMG + "/w1280" + filme.backdrop_path + "')";
    fundo.classList.remove("hero-slide--vazio");
  }

  // pôster
  const poster = document.getElementById("detalhePoster");
  poster.src = filme.poster_path ? TMDB_IMG + "/w500" + filme.poster_path : semImagem;
  poster.alt = "Pôster de " + titulo;

  // nota, ano e duração
  let meta = "";
  if (filme.vote_average) {
    meta += '<span class="nota"><i class="bi bi-star-fill"></i> ' + filme.vote_average.toFixed(1) + "</span> ";
    meta += '<span class="text-body-secondary">(' + filme.vote_count + " votos)</span>";
  }
  if (ano) meta += " · " + ano;
  if (filme.runtime) meta += " · " + formatarDuracao(filme.runtime);
  document.getElementById("detalheMeta").innerHTML = meta;

  // gêneros
  let generos = "";
  filme.genres.forEach(function (g) {
    generos += '<span class="badge text-bg-dark border me-1">' + limparTexto(g.name) + "</span>";
  });
  document.getElementById("detalheGeneros").innerHTML = generos;

  document.getElementById("detalheSinopse").textContent = filme.overview || "Sem sinopse disponível em português.";

  // ficha técnica
  const diretores = filme.credits.crew.filter(function (pessoa) {
    return pessoa.job === "Director";
  }).map(function (pessoa) {
    return pessoa.name;
  });

  document.getElementById("detalheFicha").innerHTML =
    linhaFicha("Diretor", diretores.join(", ")) +
    linhaFicha("Lançamento", formatarData(filme.release_date)) +
    linhaFicha("Título original", filme.original_title !== filme.title ? filme.original_title : "") +
    linhaFicha("Orçamento", formatarDinheiro(filme.budget)) +
    linhaFicha("Bilheteria", formatarDinheiro(filme.revenue));

  // trailer (o botão só aparece se existir um)
  const chave = acharTrailer(filme.videos.results);
  if (chave) {
    const botao = document.getElementById("btnTrailer");
    botao.classList.remove("d-none");
    botao.dataset.video = chave;
  }

  montarElenco(filme.credits.cast);
  montarSemelhantes(filme.similar.results);

  document.getElementById("carregando").classList.add("d-none");
  document.getElementById("conteudo").classList.remove("d-none");
}


// ---------- trailer (modal) ----------

const modalTrailer = document.getElementById("modalTrailer");
const videoTrailer = document.getElementById("videoTrailer");

// coloca o vídeo quando o modal abre
modalTrailer.addEventListener("show.bs.modal", function () {
  const chave = document.getElementById("btnTrailer").dataset.video;
  videoTrailer.src = "https://www.youtube.com/embed/" + chave + "?autoplay=1";
});

// tira o vídeo quando fecha, senão o som continua tocando
modalTrailer.addEventListener("hidden.bs.modal", function () {
  videoTrailer.src = "";
});


// ---------- início ----------

async function carregarFilme() {
  const parametros = new URLSearchParams(window.location.search);
  const id = parametros.get("id");

  if (!id || isNaN(id)) {
    mostrarErro("Nenhum filme foi escolhido.");
    return;
  }

  //if (TMDB_KEY === "ad00a32d4848f052602c96aacd56f60b") {
 //   mostrarErro("Falta a chave da TMDB. Cole a sua no começo do arquivo scripts/filme-detalhes.js.");
 //   return;
 // }

  // uma chamada só traz os detalhes, o elenco, os vídeos e os filmes parecidos
  const url = TMDB_URL + "/movie/" + id +
    "?api_key=" + TMDB_KEY +
    "&language=pt-BR" +
    "&append_to_response=credits,videos,similar" +
    "&include_video_language=pt,en";

  try {
    const filme = await buscarDados(url);
    montarPagina(filme);
  } catch (erro) {
    console.error(erro);
    if (erro.message.includes("404")) {
      mostrarErro("Filme não encontrado.");
    } else {
      mostrarErro("Não foi possível carregar o filme agora. Tente recarregar a página.");
    }
  }
}

carregarFilme();
