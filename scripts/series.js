let paginaBusca = 1;
let totalPaginas = 1;

// Elementos da página
const formBusca = document.getElementById("formBusca");
const buscaTexto = document.getElementById("buscaTexto");
const buscaGenero = document.getElementById("buscaGenero");

const resultados = document.getElementById("resultados");
const listasPadrao = document.getElementById("listasPadrao");
const msgBusca = document.getElementById("msgBusca");
const btnMais = document.getElementById("btnMais");

// Busca as séries em alta e cria o carrossel
async function carregarCarrossel() {
  try {
    const dados = await buscarDados(urlTMDB("/trending/tv/week"));

    const series = dados.results
      .slice(0, 5)
      .map(converterSerie);

    montarCarrossel(series, "Série em alta", "serie-detalhes.html");
  } catch (erro) {
    console.log(erro);
  }
}

// Carrega uma lista padrão com seis séries
async function carregarLista(url, idGrid) {
  mostrarCarregando(idGrid);

  try {
    const dados = await buscarDados(urlTMDB(url));

    const series = dados.results
      .slice(0, 6)
      .map(converterSerie);

    mostrarCards(idGrid, series, "serie-detalhes.html");
  } catch (erro) {
    console.log(erro);
    esvaziarGrid(idGrid);
    mostrarErro("Não foi possível carregar as séries.");
  }
}

// Carrega as três seções principais
async function carregarListasPadrao() {
  await Promise.all([
    carregarLista("/trending/tv/week", "gridAlta"),
    carregarLista("/tv/top_rated", "gridMelhores"),
    carregarLista("/tv/on_the_air", "gridNoAr"),
  ]);
}

// Cria a URL da busca conforme texto, gênero e página
function criarUrlBusca() {
  const texto = buscaTexto.value.trim();
  const genero = buscaGenero.value;

  // Busca somente pelo gênero
  if (texto === "" && genero !== "") {
    return (
      urlTMDB("/discover/tv") +
      `&with_genres=${genero}&sort_by=popularity.desc&page=${paginaBusca}`
    );
  }

  // Busca pelo nome
  return (
    urlTMDB("/search/tv") +
    `&query=${encodeURIComponent(texto)}&page=${paginaBusca}`
  );
}

// Filtra por gênero quando o usuário pesquisou por nome e gênero ao mesmo tempo
function filtrarPorGenero(series) {
  const genero = buscaGenero.value;

  // Se não houver gênero selecionado, não precisa filtrar
  if (genero === "") {
    return series;
  }

  return series.filter(function (serie) {
    return serie.genre_ids.includes(Number(genero));
  });
}

// Define o texto mostrado no título dos resultados
function atualizarMensagemBusca() {
  const texto = buscaTexto.value.trim();
  const genero = buscaGenero.value;

  if (texto !== "" && genero !== "") {
    const nomeGenero =
      buscaGenero.options[buscaGenero.selectedIndex].text;

    msgBusca.textContent = `Resultados para "${texto}" em ${nomeGenero}`;
    return;
  }

  if (texto !== "") {
    msgBusca.textContent = `Resultados para "${texto}"`;
    return;
  }

  const nomeGenero = buscaGenero.options[buscaGenero.selectedIndex].text;
  msgBusca.textContent = `Séries do gênero: ${nomeGenero}`;
}

// Busca as séries digitadas ou filtradas
async function executarBusca(novaBusca = true) {
  const texto = buscaTexto.value.trim();
  const genero = buscaGenero.value;

  // Se não houver texto nem gênero, limpa a busca
  if (texto === "" && genero === "") {
    limparBusca();
    btnMais.classList.add("d-none");
    return;
  }

  if (novaBusca) {
    paginaBusca = 1;
    esvaziarGrid("gridBusca");
  }

  try {
    const url = criarUrlBusca();
    const dados = await buscarDados(url);

    totalPaginas = dados.total_pages;

    let series = dados.results;

    // A API de search não possui filtro de gênero junto.
    // Por isso, quando houver texto e gênero, filtramos a lista recebida.
    if (texto !== "" && genero !== "") {
      series = filtrarPorGenero(series);
    }

    const seriesConvertidas = series.map(converterSerie);

    resultados.classList.remove("d-none");
    listasPadrao.classList.add("d-none");

    atualizarMensagemBusca();

    if (novaBusca) {
      mostrarCards("gridBusca", seriesConvertidas, "serie-detalhes.html");
    } else {
      const gridBusca = document.getElementById("gridBusca");

      gridBusca.innerHTML += montarCards(
        seriesConvertidas,
        "serie-detalhes.html"
      );
    }

    // Mostra o botão apenas quando existem mais páginas
    if (paginaBusca < totalPaginas) {
      btnMais.classList.remove("d-none");
    } else {
      btnMais.classList.add("d-none");
    }
  } catch (erro) {
    console.log(erro);
    mostrarErro("Não foi possível realizar a busca.");
  }
}

// Evento do formulário
formBusca.addEventListener("submit", function (evento) {
  evento.preventDefault();
  executarBusca(true);
});

// Executa a busca ao trocar o gênero
buscaGenero.addEventListener("change", function () {
  if (buscaGenero.value !== "") {
    executarBusca(true);
  }
});

// Carrega a próxima página da busca
btnMais.addEventListener("click", function () {
  paginaBusca++;
  executarBusca(false);
});

// Depois de limpar, esconde o botão de carregar mais
document.addEventListener("click", function (evento) {
  if (evento.target.closest('[onclick="limparBusca()"]')) {
    btnMais.classList.add("d-none");
    paginaBusca = 1;
    totalPaginas = 1;
  }
});

// Carrega a página
async function iniciarPagina() {
  try {
    await carregarGeneros("buscaGenero", "tv");

    const parametros = new URLSearchParams(window.location.search);
    const buscaUrl = parametros.get("busca");

    // Carrega o carrossel e as listas padrão
    carregarCarrossel();
    carregarListasPadrao();

    // Caso a home envie ?busca= na URL, já faz a pesquisa
    if (buscaUrl) {
      buscaTexto.value = buscaUrl;
      executarBusca(true);
    }
  } catch (erro) {
    console.log(erro);
    mostrarErro("Não foi possível carregar a página de séries.");
  }
}

iniciarPagina();
