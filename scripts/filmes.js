// filmes.js - catálogo e busca de filmes (usa a API da TMDB)

// controle da busca (para o botão "carregar mais")
let paginaBusca = 1;
let totalPaginas = 1;


// ---------- listas padrão (em alta, melhores, em cartaz) ----------

async function carregarListas() {
  try {
    const respostas = await Promise.all([
      buscarDados(urlTMDB("/trending/movie/week")),
      buscarDados(urlTMDB("/movie/top_rated")),
      buscarDados(urlTMDB("/movie/now_playing"))
    ]);

    const [alta, melhores, cartaz] = respostas;
    const filmesAlta = alta.results.map(converterFilme);

    mostrarCards("gridAlta", filmesAlta.slice(0, 6), paginas.filmeDetalhe);
    mostrarCards("gridMelhores", melhores.results.map(converterFilme).slice(0, 6), paginas.filmeDetalhe);
    mostrarCards("gridCartaz", cartaz.results.map(converterFilme).slice(0, 6), paginas.filmeDetalhe);
    montarCarrossel(filmesAlta.slice(0, 5), "Filme em alta", paginas.filmeDetalhe);
  } catch (erro) {
    console.error(erro);
    esvaziarGrid("gridAlta");
    esvaziarGrid("gridMelhores");
    esvaziarGrid("gridCartaz");
    mostrarErro("Não foi possível carregar os filmes agora. Tente recarregar a página.");
  }
}

async function carregarGenerosFilmes() {
  try {
    await carregarGeneros("buscaGenero", "movie");
  } catch (erro) {
    console.error(erro);
  }
}


// ---------- busca ----------

// reiniciar = true quando é uma busca nova, false quando é "carregar mais"
async function buscarFilmes(reiniciar) {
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
  msg.classList.add("d-none");
  botaoMais.classList.add("d-none");

  // com texto usa a busca, só com gênero usa o discover
  let url;
  if (texto !== "") {
    url = urlTMDB("/search/movie") + "&query=" + encodeURIComponent(texto) + "&page=" + paginaBusca;
  } else {
    url = urlTMDB("/discover/movie") + "&with_genres=" + genero + "&sort_by=popularity.desc&page=" + paginaBusca;
  }

  try {
    const resposta = await buscarDados(url);
    totalPaginas = resposta.total_pages;

    let filmes = resposta.results.map(converterFilme);

    // a busca por texto não filtra gênero, então filtramos aqui
    if (texto !== "" && genero !== "") {
      filmes = filmes.filter(function (filme) {
        return filme.generos.includes(Number(genero));
      });
    }

    const grid = document.getElementById("gridBusca");
    if (reiniciar) {
      grid.innerHTML = montarCards(filmes, paginas.filmeDetalhe);
    } else {
      grid.insertAdjacentHTML("beforeend", montarCards(filmes, paginas.filmeDetalhe));
    }

    if (reiniciar && filmes.length === 0) {
      msg.textContent = "Nenhum filme encontrado. Tente outro nome ou outro gênero.";
      msg.classList.remove("d-none");
    }

    if (paginaBusca < totalPaginas) {
      botaoMais.classList.remove("d-none");
    }
  } catch (erro) {
    console.error(erro);
    esvaziarGrid("gridBusca");
    msg.textContent = "Não foi possível fazer a busca agora. Tente de novo em instantes.";
    msg.classList.remove("d-none");
  }
}

document.getElementById("formBusca").addEventListener("submit", function (e) {
  e.preventDefault();
  buscarFilmes(true);
});

document.getElementById("btnMais").addEventListener("click", function () {
  buscarFilmes(false);
});


// ---------- início ----------

mostrarCarregando("gridAlta");
mostrarCarregando("gridMelhores");
mostrarCarregando("gridCartaz");

carregarListas();
carregarGenerosFilmes();

// se veio da home com ?busca=texto, já faz a busca
const parametros = new URLSearchParams(window.location.search);
const buscaInicial = parametros.get("busca");
if (buscaInicial) {
  document.getElementById("buscaTexto").value = buscaInicial;
  buscarFilmes(true);
}
