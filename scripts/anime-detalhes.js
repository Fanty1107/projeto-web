// anime-detalhes.js - página de detalhes de um anime (usa a API do AniList, GraphQL)
// a página recebe o id pela url: anime-detalhes.html?id=1535
// (o id é o do AniList, o mesmo que os cards do catálogo enviam)
// as sinopses vêm em inglês, então são traduzidas para o português do Brasil (veja "tradução")

const ANILIST_URL = "https://graphql.anilist.co";

const paginaDetalhes = "anime-detalhes.html";

// imagem usada quando não tem foto
const semImagem = "data:image/svg+xml;utf8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513">' +
  '<rect width="100%" height="100%" fill="#221e2e"/>' +
  '<text x="50%" y="50%" fill="#b2abc6" font-family="sans-serif" font-size="20" text-anchor="middle">Sem imagem</text>' +
  '</svg>'
);

// traduções só para mostrar na tela (a API devolve tudo em inglês)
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

const formatosPT = {
  "TV": "Série de TV",
  "TV_SHORT": "Série curta",
  "MOVIE": "Filme",
  "SPECIAL": "Especial",
  "OVA": "OVA",
  "ONA": "ONA (web)",
  "MUSIC": "Clipe musical"
};

const statusPT = {
  "FINISHED": "Finalizado",
  "RELEASING": "Em exibição",
  "NOT_YET_RELEASED": "Ainda não lançado",
  "CANCELLED": "Cancelado",
  "HIATUS": "Em hiato"
};

const temporadasPT = {
  "WINTER": "Inverno",
  "SPRING": "Primavera",
  "SUMMER": "Verão",
  "FALL": "Outono"
};

const fontesPT = {
  "ORIGINAL": "Original",
  "MANGA": "Mangá",
  "LIGHT_NOVEL": "Light novel",
  "NOVEL": "Romance",
  "WEB_NOVEL": "Web novel",
  "VISUAL_NOVEL": "Visual novel",
  "VIDEO_GAME": "Videogame",
  "ANIME": "Outro anime",
  "COMIC": "Quadrinhos",
  "MULTIMEDIA_PROJECT": "Projeto multimídia",
  "OTHER": "Outra"
};

const papeisPT = {
  "MAIN": "Principal",
  "SUPPORTING": "Coadjuvante",
  "BACKGROUND": "Figurante"
};

// quantos episódios aparecem antes do botão "mostrar todos"
const EPISODIOS_VISIVEIS = 10;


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

// a sinopse do AniList vem com <br>, <i> etc: troca <br> por quebra de linha e tira as tags
function limparDescricao(descricao) {
  if (!descricao) return "";
  const comQuebras = descricao.replace(/<br\s*\/?>/gi, "\n");
  const texto = new DOMParser().parseFromString(comQuebras, "text/html").body.textContent;
  // tira avisos de fonte, como "(Source: Crunchyroll)", e linhas em branco sobrando
  return texto
    .replace(/\(Source:[^)]*\)/gi, "")
    .replace(/\[Written by[^\]]*\]/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// só aceita links http/https vindos da API
function linkSeguro(url) {
  if (url && /^https?:\/\/[^\s"'<>]+$/.test(url)) return url;
  return "";
}

function mostrarErro(mensagem) {
  const aviso = `
    <div class="alert alert-warning mt-4" role="alert">
      ${limparTexto(mensagem)}
      <a href="animes.html" class="alert-link">Voltar para os animes</a>
    </div>`;
  document.getElementById("avisoErro").insertAdjacentHTML("beforeend", aviso);
  document.getElementById("carregando").classList.add("d-none");
}

// 90 minutos -> "1h 30min"
function formatarDuracao(minutos) {
  if (!minutos) return "";
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return resto + "min";
  if (resto === 0) return horas + "h";
  return horas + "h " + resto + "min";
}

// {year: 2013, month: 4, day: 7} -> "07/04/2013" (mês e dia podem faltar)
function formatarData(data) {
  if (!data || !data.year) return "";
  const ano = String(data.year);
  if (!data.month) return ano;
  const mes = String(data.month).padStart(2, "0");
  if (!data.day) return mes + "/" + ano;
  return String(data.day).padStart(2, "0") + "/" + mes + "/" + ano;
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

function montarPersonagens(personagens) {
  const lista = personagens.slice(0, 12);
  if (lista.length === 0) return;

  let html = "";
  lista.forEach(function (item) {
    const personagem = item.node;
    const foto = personagem.image && personagem.image.large ? personagem.image.large : semImagem;

    // papel na história + dublador japonês (se tiver)
    let extra = papeisPT[item.role] || "";
    if (item.voiceActors && item.voiceActors.length > 0) {
      extra += (extra ? " · " : "") + item.voiceActors[0].name.full;
    }
    html += montarCard(null, foto, personagem.name.full, extra);
  });
  document.getElementById("gridPersonagens").innerHTML = html;
  document.getElementById("secaoPersonagens").classList.remove("d-none");
}

function montarSemelhantes(recomendacoes) {
  // às vezes a recomendação vem vazia (anime removido do site), então filtramos
  const lista = recomendacoes.filter(function (r) {
    return r.mediaRecommendation;
  }).slice(0, 6);

  if (lista.length === 0) return;

  let html = "";
  lista.forEach(function (r) {
    const a = r.mediaRecommendation;
    const poster = a.coverImage && a.coverImage.large ? a.coverImage.large : semImagem;
    const titulo = a.title.english || a.title.romaji;
    const ano = a.seasonYear || (a.startDate && a.startDate.year) || "";
    const nota = a.averageScore ? "★ " + (a.averageScore / 10).toFixed(1) : "";
    const extra = nota + (nota && ano ? " · " : "") + ano;
    html += montarCard(paginaDetalhes + "?id=" + a.id, poster, titulo, extra);
  });
  document.getElementById("gridSemelhantes").innerHTML = html;
  document.getElementById("secaoSemelhantes").classList.remove("d-none");
}

// lista de episódios (o AniList só informa para animes que passam em sites de streaming)
function montarEpisodios(episodios) {
  const lista = episodios.filter(function (ep) {
    return ep.title;
  });
  if (lista.length === 0) return;

  // se todos os títulos começam com "Episode N", ordena pelo número
  const comNumero = lista.every(function (ep) {
    return /^Episode\s+\d+/i.test(ep.title);
  });
  if (comNumero) {
    lista.sort(function (a, b) {
      return parseInt(a.title.match(/\d+/)[0]) - parseInt(b.title.match(/\d+/)[0]);
    });
  }

  let html = "";
  lista.forEach(function (ep, i) {
    const escondido = i >= EPISODIOS_VISIVEIS ? " d-none episodio-extra" : "";
    const titulo = limparTexto(ep.title.replace(/^Episode\s+/i, "Episódio "));
    const link = linkSeguro(ep.url);
    const site = ep.site ? ' <span class="text-body-secondary small">(' + limparTexto(ep.site) + ")</span>" : "";

    if (link) {
      html += '<a class="list-group-item list-group-item-action' + escondido + '" href="' + link +
        '" target="_blank" rel="noopener">' + titulo + site + ' <i class="bi bi-box-arrow-up-right ms-1 small"></i></a>';
    } else {
      html += '<div class="list-group-item' + escondido + '">' + titulo + "</div>";
    }
  });
  document.getElementById("listaEpisodios").innerHTML = html;
  document.getElementById("secaoEpisodios").classList.remove("d-none");

  // botão para mostrar o resto da lista
  if (lista.length > EPISODIOS_VISIVEIS) {
    const botao = document.getElementById("btnMaisEpisodios");
    botao.textContent = "Mostrar todos os " + lista.length + " episódios";
    botao.classList.remove("d-none");
    botao.addEventListener("click", function () {
      document.querySelectorAll(".episodio-extra").forEach(function (item) {
        item.classList.remove("d-none");
      });
      botao.classList.add("d-none");
    });
  }
}

// devolve o link do vídeo (para o modal) ou "" se não tiver trailer
function linkTrailer(trailer) {
  if (!trailer || !trailer.id) return "";
  const id = encodeURIComponent(trailer.id);
  if (trailer.site === "youtube") {
    return "https://www.youtube.com/embed/" + id + "?autoplay=1";
  }
  if (trailer.site === "dailymotion") {
    return "https://www.dailymotion.com/embed/video/" + id + "?autoplay=1";
  }
  return "";
}

// monta uma linha da ficha técnica (só se tiver valor)
function linhaFicha(titulo, valor) {
  if (!valor) return "";
  return '<dt class="col-sm-4 col-lg-3">' + titulo + '</dt><dd class="col-sm-8 col-lg-9">' + limparTexto(valor) + "</dd>";
}

// sinopse: aparece uma mensagem enquanto traduz; se a tradução falhar, mostra o original
async function montarSinopse(sinopse) {
  const campo = document.getElementById("detalheSinopse");
  const nota = document.getElementById("notaSinopse");

  if (!sinopse) {
    campo.textContent = "Sem sinopse disponível.";
    return;
  }

  campo.textContent = "Traduzindo sinopse…";
  const traducao = await traduzir(sinopse);

  if (traducao) {
    campo.textContent = traducao;
    nota.textContent = "Sinopse traduzida automaticamente do inglês.";
  } else {
    campo.textContent = sinopse;
    nota.textContent = "Não foi possível traduzir agora, por isso a sinopse aparece no original, em inglês.";
  }
}

function montarPagina(anime) {
  const titulo = anime.title.english || anime.title.romaji;
  const ano = anime.seasonYear || (anime.startDate && anime.startDate.year) || "";

  document.title = titulo + " — LetterMoe";

  // topo: o subtítulo mostra o outro nome do anime
  document.getElementById("detalheTitulo").textContent = titulo;
  let subtitulo = "";
  if (anime.title.english && anime.title.romaji !== anime.title.english) {
    subtitulo = anime.title.romaji;
  } else if (anime.title.native) {
    subtitulo = anime.title.native;
  }
  document.getElementById("detalheSubtitulo").textContent = subtitulo;

  if (anime.bannerImage) {
    const fundo = document.getElementById("detalheFundo");
    fundo.style.backgroundImage = "url('" + anime.bannerImage + "')";
    fundo.classList.remove("hero-slide--vazio");
  }

  // pôster
  const poster = document.getElementById("detalhePoster");
  poster.src = anime.coverImage && anime.coverImage.extraLarge ? anime.coverImage.extraLarge : semImagem;
  poster.alt = "Pôster de " + titulo;

  // nota, ano, episódios e duração
  let meta = "";
  if (anime.averageScore) {
    meta += '<span class="nota"><i class="bi bi-star-fill"></i> ' + (anime.averageScore / 10).toFixed(1) + "</span> ";
    meta += '<span class="text-body-secondary">(' + anime.popularity.toLocaleString("pt-BR") + " usuários acompanham)</span>";
  }
  if (ano) meta += " · " + ano;
  if (anime.episodes) meta += " · " + anime.episodes + (anime.episodes === 1 ? " episódio" : " episódios");
  if (anime.duration) {
    meta += " · " + formatarDuracao(anime.duration) + (anime.format === "MOVIE" ? "" : " por episódio");
  }
  document.getElementById("detalheMeta").innerHTML = meta;

  // gêneros
  let generos = "";
  anime.genres.forEach(function (g) {
    generos += '<span class="badge text-bg-dark border me-1">' + limparTexto(generosPT[g] || g) + "</span>";
  });
  document.getElementById("detalheGeneros").innerHTML = generos;

  // sinopse (vem em inglês e é traduzida)
  montarSinopse(limparDescricao(anime.description));

  // ficha técnica
  const estudios = anime.studios.nodes.map(function (e) {
    return e.name;
  });

  let temporada = "";
  if (anime.season && anime.seasonYear) {
    temporada = (temporadasPT[anime.season] || anime.season) + " de " + anime.seasonYear;
  }

  let proximo = "";
  if (anime.nextAiringEpisode) {
    const data = new Date(anime.nextAiringEpisode.airingAt * 1000).toLocaleDateString("pt-BR");
    proximo = "Episódio " + anime.nextAiringEpisode.episode + " em " + data;
  }

  document.getElementById("detalheFicha").innerHTML =
    linhaFicha("Título original", anime.title.native) +
    linhaFicha("Formato", formatosPT[anime.format] || anime.format) +
    linhaFicha("Status", statusPT[anime.status] || anime.status) +
    linhaFicha("Temporada", temporada) +
    linhaFicha("Estreia", formatarData(anime.startDate)) +
    linhaFicha("Término", formatarData(anime.endDate)) +
    linhaFicha("Próximo episódio", proximo) +
    linhaFicha("Estúdio", estudios.join(", ")) +
    linhaFicha("Fonte", fontesPT[anime.source] || anime.source);

  // trailer (o botão só aparece se existir um)
  const trailer = linkTrailer(anime.trailer);
  if (trailer) {
    const botao = document.getElementById("btnTrailer");
    botao.classList.remove("d-none");
    botao.dataset.video = trailer;
  }

  montarPersonagens(anime.characters.edges);
  montarEpisodios(anime.streamingEpisodes || []);
  montarSemelhantes(anime.recommendations.nodes);

  document.getElementById("carregando").classList.add("d-none");
  document.getElementById("conteudo").classList.remove("d-none");
}


// ---------- trailer (modal) ----------

const modalTrailer = document.getElementById("modalTrailer");
const videoTrailer = document.getElementById("videoTrailer");

// coloca o vídeo quando o modal abre
modalTrailer.addEventListener("show.bs.modal", function () {
  videoTrailer.src = document.getElementById("btnTrailer").dataset.video;
});

// tira o vídeo quando fecha, senão o som continua tocando
modalTrailer.addEventListener("hidden.bs.modal", function () {
  videoTrailer.src = "";
});


// ---------- início ----------

async function carregarAnime() {
  const parametros = new URLSearchParams(window.location.search);
  const id = parametros.get("id");

  // o id tem que ser um número inteiro
  if (!id || !/^\d+$/.test(id)) {
    mostrarErro("Nenhum anime foi escolhido.");
    return;
  }

  // uma chamada só traz os detalhes, os personagens, os episódios e os animes parecidos
  const consulta = `
    query ($id: Int) {
      Media(id: $id, type: ANIME) {
        id
        isAdult
        title { romaji english native }
        description(asHtml: false)
        coverImage { extraLarge }
        bannerImage
        averageScore
        popularity
        format
        status
        episodes
        duration
        season
        seasonYear
        startDate { year month day }
        endDate { year month day }
        source
        genres
        studios(isMain: true) { nodes { name } }
        trailer { id site }
        nextAiringEpisode { episode airingAt }
        streamingEpisodes { title url site }
        characters(perPage: 12, sort: [ROLE, RELEVANCE]) {
          edges {
            role
            node { name { full } image { large } }
            voiceActors(language: JAPANESE) { name { full } }
          }
        }
        recommendations(perPage: 6, sort: RATING_DESC) {
          nodes {
            mediaRecommendation {
              id
              title { romaji english }
              coverImage { large }
              averageScore
              seasonYear
              startDate { year }
            }
          }
        }
      }
    }`;

  try {
    const dados = await consultarAniList(consulta, { id: Number(id) });

    // o site é para todos os públicos
    if (dados.Media.isAdult) {
      mostrarErro("Este anime não está disponível no LetterMoe.");
      return;
    }

    montarPagina(dados.Media);
  } catch (erro) {
    console.error(erro);
    if (erro.message.includes("404")) {
      mostrarErro("Anime não encontrado.");
    } else {
      mostrarErro("Não foi possível carregar o anime agora. Tente recarregar a página.");
    }
  }
}

carregarAnime();
