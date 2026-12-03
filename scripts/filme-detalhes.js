// a página recebe o id pela url: filme-detalhes.html?id=603


// ---------- montagem da página ----------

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
  (filme.genres || []).forEach(function (g) {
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
  montarSemelhantes(filme.similar.results.map(converterFilme), paginas.filmeDetalhe);

  document.getElementById("carregando").classList.add("d-none");
  document.getElementById("conteudo").classList.remove("d-none");
}


// ---------- início ----------

async function carregarFilme() {
  const parametros = new URLSearchParams(window.location.search);
  const id = parametros.get("id");

  if (!id || isNaN(id)) {
    mostrarErroDetalhe("Nenhum filme foi escolhido.", paginas.filmes, "Voltar para os filmes");
    return;
  }

  // uma chamada só traz os detalhes, o elenco, os vídeos e os filmes parecidos
  const url = urlTMDB("/movie/" + id) +
    "&append_to_response=credits,videos,similar" +
    "&include_video_language=pt,en";

  try {
    const filme = await buscarDados(url);
    montarPagina(filme);
  } catch (erro) {
    console.error(erro);
    if (erro.message.includes("404")) {
      mostrarErroDetalhe("Filme não encontrado.", paginas.filmes, "Voltar para os filmes");
    } else {
      mostrarErroDetalhe("Não foi possível carregar o filme agora. Tente recarregar a página.", paginas.filmes, "Voltar para os filmes");
    }
  }
}

function iniciar() {
  configurarTrailer();
  carregarFilme();
}

// esta página carrega o script antes do utils.js; espera os dois terminarem
document.addEventListener("DOMContentLoaded", iniciar);
