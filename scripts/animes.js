// animes.js - página de animes (usa a API do AniList, que é GraphQL)
// documentação: https://docs.anilist.co (não precisa de cadastro nem de chave)
// as sinopses vêm em inglês, então são traduzidas para o português do Brasil (veja "tradução")

const ANILIST_URL = "https://graphql.anilist.co";

const paginaDetalhes = "anime-detalhes.html";

// imagem usada quando o anime não tem pôster
const semImagem = "data:image/svg+xml;utf8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513">' +
  '<rect width="100%" height="100%" fill="#221e2e"/>' +
  '<text x="50%" y="50%" fill="#b2abc6" font-family="sans-serif" font-size="20" text-anchor="middle">Sem imagem</text>' +
  '</svg>'
);

// o AniList devolve os gêneros em inglês, aqui traduzimos só para mostrar na tela
const generosPT = {
  "Action": "Ação",
  "Adventure": "Aventura",
  "Comedy": "Comédia",
  "Drama": "Drama",
  "Ecchi": "Ecchi",
  "Fantasy": "Fantasia",
  "Horror": "Terror",
  "Mahou Shoujo": "Garota mágica",
  "Mecha": "Mecha",
  "Music": "Música",
  "Mystery": "Mistério",
  "Psychological": "Psicológico",
  "Romance": "Romance",
  "Sci-Fi": "Ficção científica",
  "Slice of Life": "Cotidiano",
  "Sports": "Esportes",
  "Supernatural": "Sobrenatural",
  "Thriller": "Suspense"
};

// campos que todos os cards usam (assim escrevemos uma vez só)
const camposAnime = `
  fragment camposAnime on Media {
    id
    title { romaji english }
    coverImage { large }
    bannerImage
    averageScore
    seasonYear
    startDate { year }
    genres
    description(asHtml: false)
  }`;

// controle da busca (para o botão "carregar mais")
let paginaBusca = 1;
let temMaisPaginas = false;


// ---------- funções gerais ----------

// manda uma consulta GraphQL para o AniList e devolve o campo "data"
async function consultarAniList(consulta, variaveis) {
  const resposta = await fetch(ANILIST_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json"
    },
    body: JSON.stringify({ query: consulta, variables: variaveis || {} })
  });
  if (!resposta.ok) {
    throw new Error("Erro " + resposta.status + " na requisição");
  }
  const resultado = await resposta.json();
  return resultado.data;
}

// evita que algum texto da API quebre o HTML (inclusive dentro de atributos)
function limparTexto(texto) {
  const div = document.createElement("div");
  div.textContent = texto || "";
  return div.innerHTML.replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// a sinopse do AniList vem com <br>, <i> etc: tira as tags e devolve só o texto
function limparDescricao(descricao) {
  if (!descricao) return "";
  const comQuebras = descricao.replace(/<br\s*\/?>/gi, " ");
  const texto = new DOMParser().parseFromString(comQuebras, "text/html").body.textContent;
  // tira avisos de fonte, como "(Source: Crunchyroll)"
  return texto.replace(/\(Source:[^)]*\)/gi, "").replace(/\[Written by[^\]]*\]/gi, "").trim();
}

// corta o texto sem partir uma palavra no meio
function cortarTexto(texto, limite) {
  if (texto.length <= limite) return { texto: texto, cortado: false };
  let corte = texto.slice(0, limite);
  const ultimoEspaco = corte.lastIndexOf(" ");
  if (ultimoEspaco > 0) corte = corte.slice(0, ultimoEspaco);
  return { texto: corte, cortado: true };
}

function converterAnime(a) {
  return {
    id: a.id,
    titulo: a.title.english || a.title.romaji,
    nota: a.averageScore ? a.averageScore / 10 : null, // o AniList usa nota de 0 a 100
    ano: a.seasonYear || (a.startDate && a.startDate.year) || "",
    sinopse: limparDescricao(a.description),
    generos: a.genres || [],
    poster: a.coverImage && a.coverImage.large ? a.coverImage.large : semImagem,
    fundo: a.bannerImage || null
  };
}


// ---------- tradução (inglês -> português do Brasil) ----------
// primeiro tenta o tradutor do Google (sem chave); se falhar, tenta o MyMemory;
// se os dois falharem devolve null e a página mostra o texto original

async function traduzirGoogle(texto) {
  const url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=pt&dt=t";
  const resposta = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "q=" + encodeURIComponent(texto)
  });
  if (!resposta.ok) throw new Error("Erro " + resposta.status + " no tradutor");
  const dados = await resposta.json();
  return dados[0].map(function (parte) {
    return parte[0];
  }).join("");
}

// o MyMemory só aceita textos pequenos, então a sinopse é dividida em pedaços
async function traduzirMyMemory(texto) {
  const pedacos = texto.match(/[^.!?\n]+[.!?]*\s*|\n+/g) || [texto];
  const grupos = [];
  let atual = "";
  pedacos.forEach(function (p) {
    if ((atual + p).length > 450 && atual !== "") {
      grupos.push(atual);
      atual = "";
    }
    atual += p;
  });
  if (atual !== "") grupos.push(atual);

  let resultado = "";
  for (let i = 0; i < grupos.length; i++) {
    if (grupos[i].trim() === "") {
      resultado += grupos[i];
      continue;
    }
    const url = "https://api.mymemory.translated.net/get?langpair=en|pt-BR&q=" + encodeURIComponent(grupos[i]);
    const resposta = await fetch(url);
    if (!resposta.ok) throw new Error("Erro " + resposta.status + " no tradutor");
    const dados = await resposta.json();
    const traduzido = dados.responseData && dados.responseData.translatedText;
    if (Number(dados.responseStatus) !== 200 || !traduzido || traduzido.includes("MYMEMORY WARNING")) {
      throw new Error("Tradução indisponível");
    }
    resultado += traduzido + (grupos[i].endsWith(" ") ? " " : "");
  }
  return resultado;
}

// devolve o texto em português, ou null se não deu para traduzir
async function traduzir(texto) {
  if (!texto) return "";

  const chave = "trad:" + texto.length + ":" + texto.slice(0, 60);
  try {
    const guardado = sessionStorage.getItem(chave);
    if (guardado) return guardado;
  } catch (e) { /* sem armazenamento, segue sem cache */ }

  let traducao = null;
  try {
    traducao = await traduzirGoogle(texto);
  } catch (erro) {
    console.error(erro);
    try {
      traducao = await traduzirMyMemory(texto);
    } catch (erro2) {
      console.error(erro2);
    }
  }

  if (traducao) {
    try { sessionStorage.setItem(chave, traducao); } catch (e) { /* ignora */ }
  }
  return traducao;
}


// ---------- montagem da tela ----------

function criarCard(anime) {
  const link = paginaDetalhes + "?id=" + anime.id;

  let nota = "";
  if (anime.nota) {
    nota = '<span class="nota"><i class="bi bi-star-fill"></i> ' + Number(anime.nota).toFixed(1) + "</span>";
  }
  const ano = anime.ano ? "· " + anime.ano : "";

  return `
    <div class="col">
      <a class="titulo-card" href="${link}">
        <img class="poster" src="${anime.poster}" alt="Pôster de ${limparTexto(anime.titulo)}" loading="lazy">
        <p class="nome">${limparTexto(anime.titulo)}</p>
        <p class="meta mb-0">${nota} ${ano}</p>
      </a>
    </div>`;
}

function montarCards(lista) {
  let html = "";
  for (let i = 0; i < lista.length; i++) {
    html += criarCard(lista[i]);
  }
  return html;
}

function mostrarCards(idGrid, lista) {
  document.getElementById(idGrid).innerHTML = montarCards(lista);
}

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

// aviso amarelo no topo da página (some quando o usuário fecha)
function mostrarErro(mensagem) {
  const aviso = `
    <div class="alert alert-warning alert-dismissible mt-4" role="alert">
      ${limparTexto(mensagem)}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Fechar"></button>
    </div>`;
  document.getElementById("avisoErro").innerHTML = aviso;
}

// carrossel do topo: só entram os animes que têm imagem de banner
function montarCarrossel(animes) {
  const slides = animes.filter(function (anime) {
    return anime.fundo;
  }).slice(0, 5);

  if (slides.length === 0) return;

  let htmlSlides = "";
  let htmlBotoes = "";

  slides.forEach(function (anime, i) {
    const ativo = i === 0 ? "active" : "";

    htmlSlides += `
      <div class="carousel-item ${ativo}">
        <div class="hero-slide" style="background-image:url('${anime.fundo}')" role="img" aria-label="Imagem de ${limparTexto(anime.titulo)}">
          <div class="container hero-conteudo">
            <span class="hero-categoria">Anime em alta</span>
            <h1 class="hero-titulo">${limparTexto(anime.titulo)}</h1>
            <p class="hero-sinopse" id="sinopseSlide${i}">${anime.sinopse ? "Traduzindo sinopse…" : "Sem sinopse disponível."}</p>
            <a class="btn btn-accent" href="${paginaDetalhes}?id=${anime.id}">Ver detalhes</a>
          </div>
        </div>
      </div>`;

    const atributos = i === 0 ? 'class="active" aria-current="true"' : "";
    htmlBotoes += `<button type="button" data-bs-target="#heroCarousel" data-bs-slide-to="${i}" ${atributos} aria-label="Slide ${i + 1}"></button>`;
  });

  document.getElementById("heroSlides").innerHTML = htmlSlides;
  document.getElementById("heroIndicators").innerHTML = htmlBotoes;

  // traduz só o começo da sinopse (o resto não cabe no carrossel)
  slides.forEach(function (anime, i) {
    if (!anime.sinopse) return;
    const corte = cortarTexto(anime.sinopse, 300);
    traduzir(corte.texto).then(function (traducao) {
      const reticencias = corte.cortado ? "…" : "";
      document.getElementById("sinopseSlide" + i).textContent = (traducao || corte.texto) + reticencias;
    });
  });
}


// ---------- listas padrão (em alta, melhores, em exibição) ----------

// uma única requisição traz as três listas (o AniList deixa pedir várias de uma vez)
async function carregarListas() {
  const consulta = `
    query {
      alta: Page(page: 1, perPage: 12) {
        media(type: ANIME, sort: TRENDING_DESC, isAdult: false) { ...camposAnime }
      }
      melhores: Page(page: 1, perPage: 6) {
        media(type: ANIME, sort: SCORE_DESC, popularity_greater: 20000, isAdult: false) { ...camposAnime }
      }
      exibicao: Page(page: 1, perPage: 6) {
        media(type: ANIME, status: RELEASING, sort: POPULARITY_DESC, isAdult: false) { ...camposAnime }
      }
    }
    ${camposAnime}`;

  try {
    const dados = await consultarAniList(consulta);

    const animesAlta = dados.alta.media.map(converterAnime);

    mostrarCards("gridAlta", animesAlta.slice(0, 6));
    mostrarCards("gridMelhores", dados.melhores.media.map(converterAnime));
    mostrarCards("gridExibicao", dados.exibicao.media.map(converterAnime));
    montarCarrossel(animesAlta);
  } catch (erro) {
    console.error(erro);
    esvaziarGrid("gridAlta");
    esvaziarGrid("gridMelhores");
    esvaziarGrid("gridExibicao");
    mostrarErro("Não foi possível carregar os animes agora. Tente recarregar a página em instantes.");
  }
}

// preenche o select de gêneros com os dados da API
async function carregarGeneros() {
  try {
    const dados = await consultarAniList("query { GenreCollection }");
    let opcoes = "";
    dados.GenreCollection.forEach(function (genero) {
      if (genero === "Hentai") return; // o site é para todos os públicos
      const nome = generosPT[genero] || genero;
      opcoes += '<option value="' + limparTexto(genero) + '">' + limparTexto(nome) + "</option>";
    });
    document.getElementById("buscaGenero").insertAdjacentHTML("beforeend", opcoes);
  } catch (erro) {
    console.error(erro);
  }
}


// ---------- busca ----------

// reiniciar = true quando é uma busca nova, false quando é "carregar mais"
async function buscarAnimes(reiniciar) {
  const texto = document.getElementById("buscaTexto").value.trim();
  const genero = document.getElementById("buscaGenero").value;
  const msg = document.getElementById("msgBusca");
  const botaoMais = document.getElementById("btnMais");

  // sem texto e sem gênero: volta para as listas padrão
  if (texto === "" && genero === "") {
    limparBusca();
    return;
  }

  if (reiniciar) {
    paginaBusca = 1;
    mostrarCarregando("gridBusca");
  } else {
    paginaBusca++;
  }

  document.getElementById("resultados").classList.remove("d-none");
  document.getElementById("listasPadrao").classList.add("d-none");
  document.getElementById("avisoErro").innerHTML = "";
  msg.classList.add("d-none");
  botaoMais.classList.add("d-none");

  // o AniList filtra texto e gênero juntos; só montamos as variáveis que foram preenchidas
  const consulta = `
    query ($pagina: Int, $busca: String, $genero: String, $ordem: [MediaSort]) {
      Page(page: $pagina, perPage: 18) {
        pageInfo { hasNextPage }
        media(type: ANIME, search: $busca, genre: $genero, sort: $ordem, isAdult: false) { ...camposAnime }
      }
    }
    ${camposAnime}`;

  const variaveis = {
    pagina: paginaBusca,
    ordem: texto !== "" ? ["SEARCH_MATCH"] : ["POPULARITY_DESC"]
  };
  if (texto !== "") variaveis.busca = texto;
  if (genero !== "") variaveis.genero = genero;

  try {
    const dados = await consultarAniList(consulta, variaveis);
    temMaisPaginas = dados.Page.pageInfo.hasNextPage;

    const animes = dados.Page.media.map(converterAnime);

    const grid = document.getElementById("gridBusca");
    if (reiniciar) {
      grid.innerHTML = montarCards(animes);
    } else {
      grid.insertAdjacentHTML("beforeend", montarCards(animes));
    }

    if (reiniciar && animes.length === 0) {
      msg.textContent = "Nenhum anime encontrado. Tente outro nome ou outro gênero.";
      msg.classList.remove("d-none");
    }

    if (temMaisPaginas) {
      botaoMais.classList.remove("d-none");
    }
  } catch (erro) {
    console.error(erro);
    if (reiniciar) esvaziarGrid("gridBusca");
    mostrarErro("Não foi possível fazer a busca agora. Tente de novo em instantes.");
  }
}

function limparBusca() {
  document.getElementById("buscaTexto").value = "";
  document.getElementById("buscaGenero").value = "";
  document.getElementById("resultados").classList.add("d-none");
  document.getElementById("listasPadrao").classList.remove("d-none");
  esvaziarGrid("gridBusca");
}

document.getElementById("formBusca").addEventListener("submit", function (e) {
  e.preventDefault();
  buscarAnimes(true);
});

document.getElementById("btnMais").addEventListener("click", function () {
  buscarAnimes(false);
});



// ---------- início ----------

mostrarCarregando("gridAlta");
mostrarCarregando("gridMelhores");
mostrarCarregando("gridExibicao");

carregarListas();
carregarGeneros();

// se veio da home com ?busca=texto, já faz a busca
const parametros = new URLSearchParams(window.location.search);
const buscaInicial = parametros.get("busca");
if (buscaInicial) {
  document.getElementById("buscaTexto").value = buscaInicial;
  buscarAnimes(true);
}
