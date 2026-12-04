const parametros = new URLSearchParams(window.location.search);
const idSerie = parametros.get("id");

const carregando = document.getElementById("carregando");
const conteudo = document.getElementById("conteudo");

const detalheFundo = document.getElementById("detalheFundo");
const detalhePoster = document.getElementById("detalhePoster");
const detalheTitulo = document.getElementById("detalheTitulo");
const detalheSlogan = document.getElementById("detalheSlogan");
const detalheMeta = document.getElementById("detalheMeta");
const detalheGeneros = document.getElementById("detalheGeneros");
const detalheSinopse = document.getElementById("detalheSinopse");
const detalheFicha = document.getElementById("detalheFicha");

const accordionTemporadas = document.getElementById("accordionTemporadas");
const btnTrailer = document.getElementById("btnTrailer");
const botaoFavorito = document.getElementById("botaoFavorito");


// Retorna a imagem da temporada ou uma imagem padrão
function imagemTemporada(caminho) {
  if (!caminho) {
    return semImagem;
  }

  return TMDB_IMG + "/w342" + caminho;
}


// Cria o accordion com as temporadas da série
function montarTemporadas(temporadas) {
  accordionTemporadas.innerHTML = "";

  if (!temporadas || temporadas.length === 0) {
    accordionTemporadas.innerHTML = `
      <p class="text-secondary">
        Não foram encontradas informações sobre as temporadas.
      </p>
    `;
    return;
  }

  temporadas.forEach(function (temporada, indice) {
    const estaAberta = indice === 0;
    const classeAberta = estaAberta ? "show" : "";
    const botaoFechado = estaAberta ? "" : "collapsed";
    const nomeTemporada = limparTexto(temporada.name);
    const sinopseTemporada = temporada.overview
      ? limparTexto(temporada.overview)
      : "Sinopse não disponível para esta temporada.";

    accordionTemporadas.innerHTML += `
      <div class="accordion-item">
        <h2 class="accordion-header" id="tituloTemporada${indice}">
          <button
            class="accordion-button ${botaoFechado}"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#temporada${indice}"
            aria-expanded="${estaAberta}"
            aria-controls="temporada${indice}"
            onclick="carregarEpisodios(${temporada.season_number}, ${indice})"
          >
            ${nomeTemporada}
          </button>
        </h2>

        <div
          id="temporada${indice}"
          class="accordion-collapse collapse ${classeAberta}"
          aria-labelledby="tituloTemporada${indice}"
          data-bs-parent="#accordionTemporadas"
        >
          <div class="accordion-body">
            <div class="row g-3">
              <div class="col-4 col-md-3">
                <img
                  src="${imagemTemporada(temporada.poster_path)}"
                  class="img-fluid rounded"
                  alt="Poster de ${nomeTemporada}"
                />
              </div>

              <div class="col-8 col-md-9">
                <p class="mb-2">
                  <strong>Episódios:</strong>
                  ${temporada.episode_count || "Não informado"}
                </p>

                <p class="mb-2">
                  <strong>Estreia:</strong>
                  ${formatarData(temporada.air_date) || "Não informado"}
                </p>

                <p class="text-secondary mb-3">
                  ${sinopseTemporada}
                </p>

                <div id="lista-episodios-${indice}">
                  <p class="text-secondary small">Carregando episódios...</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  });

  // Já carrega automaticamente os episódios da primeira temporada (que já abre aberta)
  if (temporadas.length > 0) {
    carregarEpisodios(temporadas[0].season_number, 0);
  }
}


// Busca e exibe a lista de episódios de uma temporada específica
async function carregarEpisodios(numeroTemporada, indice) {
  const container = document.getElementById(`lista-episodios-${indice}`);

  // Se já carregou antes, não busca de novo na API
  if (!container || container.dataset.carregado === "true") return;

  try {
    const dados = await buscarDados(
      urlTMDB(`/tv/${idSerie}/season/${numeroTemporada}`)
    );

    if (!dados.episodes || dados.episodes.length === 0) {
      container.innerHTML = `<p class="text-secondary small">Nenhum episódio detalhado disponível.</p>`;
      return;
    }

    let html = `<ul class="list-group list-group-flush mt-2">`;
    dados.episodes.forEach(function (ep) {
      const nota = ep.vote_average ? `<span class="nota ms-2"><i class="bi bi-star-fill"></i> ${ep.vote_average.toFixed(1)}</span>` : "";
      html += `
        <li class="list-group-item bg-transparent text-light border-secondary px-0 py-2">
          <strong>${ep.episode_number}. ${limparTexto(ep.name)}</strong> ${nota}
          <p class="text-secondary small mb-0">${limparTexto(ep.overview || "Sem sinopse.")}</p>
        </li>
      `;
    });
    html += `</ul>`;

    container.innerHTML = html;
    container.dataset.carregado = "true";
  } catch (erro) {
    console.log(erro);
    container.innerHTML = `<p class="text-warning small">Não foi possível carregar os episódios.</p>`;
  }
}



// Configura o botão de favorito
function configurarFavorito(serie) {
  let favoritas =
    JSON.parse(localStorage.getItem("seriesFavoritas")) || [];

  const jaFavoritada = favoritas.some(function (item) {
    return item.id === serie.id;
  });

  if (jaFavoritada) {
    botaoFavorito.innerHTML = `
      <i class="bi bi-heart-fill me-1"></i>
      Favoritada
    `;
  }

  botaoFavorito.addEventListener("click", function () {
    favoritas =
      JSON.parse(localStorage.getItem("seriesFavoritas")) || [];

    const existe = favoritas.some(function (item) {
      return item.id === serie.id;
    });

    if (existe) {
      favoritas = favoritas.filter(function (item) {
        return item.id !== serie.id;
      });

      botaoFavorito.innerHTML = `
        <i class="bi bi-heart me-1"></i>
        Favoritar
      `;
    } else {
      favoritas.push({
        id: serie.id,
        titulo: serie.name,
        poster: serie.poster_path,
      });

      botaoFavorito.innerHTML = `
        <i class="bi bi-heart-fill me-1"></i>
        Favoritada
      `;
    }

    localStorage.setItem("seriesFavoritas", JSON.stringify(favoritas));
  });
}


// Mostra os detalhes da série na página
function mostrarDetalhes(serie) {
  const serieConvertida = converterSerie(serie);

  document.title = `${serieConvertida.titulo} — LetterMoe`;

  // Poster
  detalhePoster.src = serieConvertida.poster;
  detalhePoster.alt = `Poster da série ${serieConvertida.titulo}`;

  // Título e título original
  detalheTitulo.textContent = serieConvertida.titulo;

  detalheSlogan.textContent = serie.original_name
    ? serie.original_name
    : "";

  // Sinopse
  detalheSinopse.textContent =
    serieConvertida.sinopse ||
    "Esta série ainda não possui uma sinopse em português.";

  // Imagem de fundo
  if (serieConvertida.fundo) {
    detalheFundo.style.backgroundImage = `
      linear-gradient(
        to top,
        rgba(23, 20, 31, 1),
        rgba(23, 20, 31, 0.45)
      ),
      url("${serieConvertida.fundo}")
    `;
  }

  // Nota, votos, ano, temporadas e status
  detalheMeta.innerHTML = `
    <span class="nota">
      <i class="bi bi-star-fill"></i>
      ${Number(serieConvertida.nota || 0).toFixed(1)}
    </span>

    <span>(${serie.vote_count || 0} votos)</span>

    <span>•</span>

    <span>${serieConvertida.ano || "Não informado"}</span>

    <span>•</span>

    <span>${serie.number_of_seasons || 0} temporada(s)</span>

    <span>•</span>

    <span>${limparTexto(serie.status) || "Não informado"}</span>
  `;

  // Gêneros
  detalheGeneros.innerHTML = "";

  if (serie.genres && serie.genres.length > 0) {
    serie.genres.forEach(function (genero) {
      detalheGeneros.innerHTML += `
        <span class="badge rounded-pill">
          ${limparTexto(genero.name)}
        </span>
      `;
    });
  }

  // Criadores
  const criadores = (serie.created_by || [])
    .map(function (criador) {
      return criador.name;
    })
    .join(", ");

  // Emissoras ou plataformas
  const emissoras = (serie.networks || [])
    .map(function (emissora) {
      return emissora.name;
    })
    .join(", ");

  // Último episódio
  let ultimoEpisodio = "Não informado";

  if (serie.last_episode_to_air) {
    ultimoEpisodio =
      serie.last_episode_to_air.name +
      " (" +
      formatarData(serie.last_episode_to_air.air_date) +
      ")";
  }

  // Ficha técnica
  detalheFicha.innerHTML =
    linhaFicha("Criadores", criadores || "Não informado") +
    linhaFicha("Emissora / Plataforma", emissoras || "Não informado") +
    linhaFicha(
      "Estreia",
      formatarData(serie.first_air_date) || "Não informado"
    ) +
    linhaFicha("Último episódio", ultimoEpisodio);

  // Temporadas
  montarTemporadas(serie.seasons);

  // Elenco
  const elenco = serie.credits?.cast || [];
  const secaoElenco = document.getElementById("secaoElenco");

  if (elenco.length > 0) {
    secaoElenco.classList.remove("d-none");
    montarElenco(elenco);
  } else {
    secaoElenco.classList.add("d-none");
  }

  // Séries semelhantes
  const semelhantes = (serie.similar?.results || []).map(converterSerie);

  const secaoSemelhantes = document.getElementById("secaoSemelhantes");
  const gridSemelhantes = document.getElementById("gridSemelhantes");

  secaoSemelhantes.classList.remove("d-none");

  if (semelhantes.length > 0) {
    montarSemelhantes(semelhantes, "serie-detalhes.html");
  } else {
    gridSemelhantes.innerHTML = `
      <p class="text-secondary">
        Nenhuma série semelhante foi encontrada.
      </p>
    `;
  }

  // Trailer
  const trailer = acharTrailer(serie.videos?.results || []);

  if (trailer) {
    btnTrailer.dataset.video = trailer;
    btnTrailer.classList.remove("d-none");

    configurarTrailer();
  }

  // Favorito
  configurarFavorito(serie);

  // Mostra o conteúdo
  carregando.classList.add("d-none");
  conteudo.classList.remove("d-none");
}


// Busca a série na API
async function carregarSerie() {
  if (!idSerie) {
    mostrarErroDetalhe(
      "Nenhuma série foi selecionada.",
      "series.html",
      "Voltar para séries"
    );

    return;
  }

  try {
    const url =
      urlTMDB(`/tv/${idSerie}`) +
      "&append_to_response=credits,videos,similar&include_video_language=pt,en";

    const serie = await buscarDados(url);

    mostrarDetalhes(serie);
  } catch (erro) {
    console.log(erro);

    mostrarErroDetalhe(
      "Não foi possível carregar os detalhes desta série.",
      "series.html",
      "Voltar para séries"
    );
  }
}


// Inicia a página
carregarSerie();
