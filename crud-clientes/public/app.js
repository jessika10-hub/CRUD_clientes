const formulario = document.querySelector("#form-cliente");
const lista = document.querySelector("#lista-clientes");
const mensagem = document.querySelector("#mensagem");
const salvar = document.querySelector("#salvar");
const cancelar = document.querySelector("#cancelar");
const botaoEditar = document.querySelector("#editar-cliente");
const botaoExcluir = document.querySelector("#excluir-cliente");

let clientes = [];
let clienteSelecionado = null;
let idEmEdicao = null;
let operacaoEmAndamento = false;

function atualizarBotoes() {
  const semSelecao = clienteSelecionado === null;

  botaoEditar.disabled = semSelecao || operacaoEmAndamento;
  botaoExcluir.disabled = semSelecao || operacaoEmAndamento;
  salvar.disabled = operacaoEmAndamento;
  cancelar.disabled = operacaoEmAndamento;
}

function definirOperacaoEmAndamento(emAndamento) {
  operacaoEmAndamento = emAndamento;
  atualizarBotoes();
}

async function chamarApi(caminho = "", metodo = "GET", dados) {
  const opcoes = { method: metodo };

  if (metodo === "GET") {
    opcoes.cache = "no-store";
  }

  if (dados !== undefined) {
    opcoes.headers = { "Content-Type": "application/json" };
    opcoes.body = JSON.stringify(dados);
  }

  const resposta = await fetch(`/clientes${caminho}`, opcoes);

  if (!resposta.ok) {
    const erro = new Error(`Erro HTTP ${resposta.status}`);
    erro.status = resposta.status;
    throw erro;
  }

  if (metodo !== "DELETE") {
    return resposta.json();
  }
}

function mostrarEstadoLista(texto) {
  const item = document.createElement("li");
  item.className = "estado-lista";
  item.textContent = texto;
  lista.replaceChildren(item);
}

function criarLinhaCliente(cliente) {
  const item = document.createElement("li");
  const rotulo = document.createElement("label");
  rotulo.className = "opcao-cliente";

  const selecao = document.createElement("input");
  selecao.type = "radio";
  selecao.name = "cliente-selecionado";

  selecao.addEventListener("change", () => {
    clienteSelecionado = cliente;
    atualizarBotoes();
  });

  const dados = document.createElement("span");

  const nome = document.createElement("strong");
  nome.textContent = cliente.nome;
  dados.append(nome);

  const contato = [cliente.email, cliente.celular]
    .filter(Boolean)
    .join(" · ");

  if (contato) {
    const detalhes = document.createElement("small");
    detalhes.textContent = contato;
    dados.append(detalhes);
  }

  if (cliente.endereco) {
    const endereco = document.createElement("small");
    endereco.textContent = cliente.endereco;
    dados.append(endereco);
  }

  rotulo.append(selecao, dados);
  item.append(rotulo);
  return item;
}

function atualizarLista() {
  clienteSelecionado = null;
  atualizarBotoes();

  if (clientes.length === 0) {
    mostrarEstadoLista("Nenhum cliente cadastrado.");
    return;
  }

  lista.replaceChildren(...clientes.map(criarLinhaCliente));
}

async function carregarClientes() {
  mostrarEstadoLista("Carregando clientes…");

  try {
    clientes = await chamarApi();
    atualizarLista();
  } catch (erro) {
    console.error(erro);
    clienteSelecionado = null;
    atualizarBotoes();
    mostrarEstadoLista("Não foi possível carregar os clientes. Atualize a página.");
  }
}

function iniciarEdicao(cliente) {
  idEmEdicao = cliente.id;

  formulario.elements.nome.value = cliente.nome ?? "";
  formulario.elements.email.value = cliente.email ?? "";
  formulario.elements.celular.value = formatarTelefone(cliente.celular);
  formulario.elements.endereco.value = cliente.endereco ?? "";

  salvar.textContent = "Salvar alterações";
  cancelar.hidden = false;
  mensagem.textContent = "";
  formulario.elements.nome.focus();
}

function limparFormulario() {
  formulario.reset();
  idEmEdicao = null;
  salvar.textContent = "Cadastrar cliente";
  cancelar.hidden = true;
}

formulario.addEventListener("submit", async (evento) => {
  evento.preventDefault();

  if (operacaoEmAndamento) return;

  const dados = {
    nome: formulario.elements.nome.value.trim(),
    email: formulario.elements.email.value.trim(),
    celular: formulario.elements.celular.value.trim(),
    endereco: formulario.elements.endereco.value.trim()
  };

  if (!dados.nome) {
    mensagem.textContent = "Digite o nome do cliente.";
    formulario.elements.nome.focus();
    return;
  }

  const id = idEmEdicao;
  definirOperacaoEmAndamento(true);

  try {
    if (id === null) {
      const novoCliente = await chamarApi("", "POST", dados);
      clientes.push(novoCliente);
      mensagem.textContent = "Cliente cadastrado.";
    } else {
      const clienteAtualizado = await chamarApi(
        `/${encodeURIComponent(id)}`,
        "PATCH",
        dados
      );

      clientes = clientes.map((cliente) =>
        cliente.id === id ? clienteAtualizado : cliente
      );

      mensagem.textContent = "Cliente atualizado.";
    }

    limparFormulario();
    atualizarLista();
  } catch (erro) {
    if (id !== null && erro.status === 404) {
      limparFormulario();
      mensagem.textContent = "Esse cliente já foi excluído.";
      await carregarClientes();
    } else {
      console.error(erro);
      mensagem.textContent = "Não foi possível salvar o cliente.";
    }
  } finally {
    definirOperacaoEmAndamento(false);
  }
});

async function excluirCliente(cliente) {
  if (operacaoEmAndamento) return;
  if (!window.confirm(`Excluir o cadastro de ${cliente.nome}?`)) return;

  definirOperacaoEmAndamento(true);

  try {
    await chamarApi(`/${encodeURIComponent(cliente.id)}`, "DELETE");

    clientes = clientes.filter((item) => item.id !== cliente.id);

    if (idEmEdicao === cliente.id) {
      limparFormulario();
    }

    atualizarLista();
    mensagem.textContent = "Cliente excluído.";
  } catch (erro) {
    console.error(erro);
    mensagem.textContent = "Não foi possível excluir o cliente.";
  } finally {
    definirOperacaoEmAndamento(false);
  }
}

botaoEditar.addEventListener("click", () => {
  if (clienteSelecionado) iniciarEdicao(clienteSelecionado);
});

botaoExcluir.addEventListener("click", () => {
  if (clienteSelecionado) excluirCliente(clienteSelecionado);
});

cancelar.addEventListener("click", () => {
  limparFormulario();
  formulario.elements.nome.focus();
});

async function iniciar() {
  definirOperacaoEmAndamento(true);

  try {
    await carregarClientes();
  } finally {
    definirOperacaoEmAndamento(false);
  }
}

function formatarTelefone(valor) {
  const digitos = String(valor ?? "").replace(/\D/g, "").slice(0, 11);

  if (digitos.length === 0) return "";
  if (digitos.length <= 2) return `(${digitos}`;

  const ddd = digitos.slice(0, 2);
  const numero = digitos.slice(2);
  const tamanhoPrefixo = numero.length === 9 ? 5 : 4;

  if (numero.length <= tamanhoPrefixo) {
    return `(${ddd}) ${numero}`;
  }

  const prefixo = numero.slice(0, tamanhoPrefixo);
  const final = numero.slice(tamanhoPrefixo);

  return `(${ddd}) ${prefixo}-${final}`;
}

formulario.elements.celular.addEventListener("input", (evento) => {
  const campo = evento.target;
  campo.value = formatarTelefone(campo.value);
});
iniciar();