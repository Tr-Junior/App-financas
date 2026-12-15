
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import {
    getFirestore,
    doc,
    runTransaction,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// ==========================================
// FIREBASE
// ==========================================

const firebaseConfig = {
    apiKey: "AIzaSyB6Nnu6x0vF13CgBgiFMBoHogTessmtbEk",
    authDomain: "minhas-despesas-5d61f.firebaseapp.com",
    projectId: "minhas-despesas-5d61f",
    storageBucket: "minhas-despesas-5d61f.firebasestorage.app",
    messagingSenderId: "943467909687",
    appId: "1:943467909687:web:901cf0997ba5ed636a65b2",
    measurementId: "G-TL6JB2FMDT"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const SALA_ID = "orcamento-familia-sunna";
const docRef = doc(db, "orcamentos_compartilhados", SALA_ID);

// ==========================================
// DADOS INICIAIS
// ==========================================

const dadosIniciais = [
    { id: 1, tipo: "receita", nome: "Salário Tarcísio", valor: 2500, status: "pago" },
    { id: 2, tipo: "receita", nome: "Salário Lilianne", valor: 2400, status: "pago" },
    { id: 3, tipo: "receita", nome: "Auxílio Lilianne", valor: 580, status: "pago" },
    { id: 4, tipo: "despesa", nome: "Cartão", valor: 4500, status: "pendente" },
    { id: 5, tipo: "despesa", nome: "Água", valor: 120, status: "pendente" },
    { id: 6, tipo: "despesa", nome: "Luz", valor: 220, status: "pendente" },
    { id: 7, tipo: "despesa", nome: "Apartamento", valor: 745, status: "pendente" },
    { id: 8, tipo: "despesa", nome: "Internet", valor: 110, status: "pendente" },
    { id: 9, tipo: "despesa", nome: "Telefone Júnior", valor: 51, status: "pendente" },
    { id: 10, tipo: "despesa", nome: "Telefone Lili", valor: 55, status: "pendente" },
    { id: 11, tipo: "despesa", nome: "Lidiane", valor: 180, status: "pendente" },
    { id: 12, tipo: "despesa", nome: "Shopee Júnior", valor: 125, status: "pendente" },
    { id: 13, tipo: "despesa", nome: "Cartão Riachuelo", valor: 98.65, status: "pendente" },
    { id: 14, tipo: "despesa", nome: "Negociação Nubank Júnior", valor: 108, status: "pendente" },
    { id: 15, tipo: "despesa", nome: "Plano de saúde", valor: 366, status: "pago" },
    { id: 16, tipo: "despesa", nome: "Carol", valor: 300, status: "pendente" }
];

// ==========================================
// ESTADO DO SISTEMA
// ==========================================

let estado = null;
let mesSelecionado = obterMesAtual();
let abaAtiva = "despesas";
let carregado = false;
let inicializando = false;

function obterMesAtual() {
    const data = new Date();

    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
}

function gerarId() {
    return crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function criarEstado(itens = []) {
    const mes = obterMesAtual();

    return {
        versao: 2,
        mesAtual: mes,
        meses: {
            [mes]: {
                itens: itens
            }
        },
        recorrentes: []
    };
}

function possuiEstruturaValida(dados) {
    return dados &&
        dados.versao === 2 &&
        dados.meses &&
        typeof dados.meses === "object" &&
        Array.isArray(dados.recorrentes);
}

function normalizarEstado(dados) {
    const copia = JSON.parse(JSON.stringify(dados));

    if (!copia.meses || typeof copia.meses !== "object") {
        copia.meses = {};
    }

    if (!Array.isArray(copia.recorrentes)) {
        copia.recorrentes = [];
    }

    Object.keys(copia.meses).forEach(mes => {
        if (!Array.isArray(copia.meses[mes].itens)) {
            copia.meses[mes].itens = [];
        }
    });

    return copia;
}

// ==========================================
// TRANSAÇÕES SEGURAS NO FIREBASE
// ==========================================

// Toda alteração lê a versão mais recente do banco.
// Isso evita que dois celulares sobrescrevam
// alterações simultâneas.

async function atualizarBanco(alteracao = () => {}) {
    return await runTransaction(db, async (transaction) => {

        const snapshot = await transaction.get(docRef);

        let base;

        if (!snapshot.exists()) {
            base = criarEstado(dadosIniciais);

        } else {
            const antigo = snapshot.data();

            if (possuiEstruturaValida(antigo)) {
                base = normalizarEstado(antigo);

            } else {
                // Migração dos dados antigos.
                // Os lançamentos existentes são preservados.

                base = criarEstado(
                    Array.isArray(antigo.itens)
                        ? antigo.itens
                        : dadosIniciais
                );
            }
        }

        const resultado = alteracao(base);

        transaction.set(docRef, base);

        return resultado;
    });
}

// ==========================================
// CONEXÃO E SINCRONIZAÇÃO
// ==========================================

signInAnonymously(auth).then(() => {

    onSnapshot(docRef, async (snapshot) => {

        if (!snapshot.exists() ||
            !possuiEstruturaValida(snapshot.data())) {

            if (!inicializando) {
                inicializando = true;

                try {
                    await atualizarBanco();
                } catch (erro) {
                    console.error("Erro ao inicializar banco:", erro);
                    mostrarErro("Não foi possível inicializar o banco.");
                } finally {
                    inicializando = false;
                }
            }

            return;
        }

        estado = normalizarEstado(snapshot.data());
        carregado = true;

        atualizarUI();

    }, (erro) => {
        console.error("Erro na sincronização:", erro);
        mostrarErro("Erro ao sincronizar com o Firebase.");
    });

}).catch(erro => {
    console.error("Erro na autenticação:", erro);
    mostrarErro("Não foi possível conectar ao Firebase.");
});

function mostrarErro(mensagem) {
    const status = document.getElementById("saldoStatus");

    if (status) {
        status.innerText = mensagem;
        status.className = "text-xs mt-1 text-red-300 font-medium";
    }
}

// ==========================================
// FUNÇÕES DE EXIBIÇÃO
// ==========================================

function formatarMoeda(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function nomeMes(mes) {
    const [ano, numero] = mes.split("-").map(Number);

    return new Date(ano, numero - 1, 1)
        .toLocaleDateString("pt-BR", {
            month: "long",
            year: "numeric"
        });
}

function mesExiste(mes) {
    return !!estado?.meses?.[mes];
}

function itensDoMes() {
    return estado?.meses?.[mesSelecionado]?.itens || [];
}

// ==========================================
// ATUALIZAR PAINEL
// ==========================================

function atualizarUI() {
    if (!estado) return;

    const itens = itensDoMes();

    document.getElementById("nomeMes").innerText =
        nomeMes(mesSelecionado);

    document.getElementById("mesSelecionado").value =
        mesSelecionado;

    const totalReceitas = itens
        .filter(i => i.tipo === "receita")
        .reduce((s, i) => s + Number(i.valor || 0), 0);

    const totalDespesas = itens
        .filter(i => i.tipo === "despesa")
        .reduce((s, i) => s + Number(i.valor || 0), 0);

    const totalPago = itens
        .filter(i => i.tipo === "despesa" && i.status === "pago")
        .reduce((s, i) => s + Number(i.valor || 0), 0);

    const totalPendente = itens
        .filter(i => i.tipo === "despesa" && i.status !== "pago")
        .reduce((s, i) => s + Number(i.valor || 0), 0);

    const saldo = totalReceitas - totalDespesas;

    document.getElementById("totalReceitas").innerText =
        formatarMoeda(totalReceitas);

    document.getElementById("totalGastos").innerText =
        formatarMoeda(totalDespesas);

    document.getElementById("valPago").innerText =
        formatarMoeda(totalPago);

    document.getElementById("valPendente").innerText =
        formatarMoeda(totalPendente);

    const saldoEl = document.getElementById("saldoTotal");
    const statusEl = document.getElementById("saldoStatus");

    saldoEl.innerText = formatarMoeda(saldo);

    if (saldo >= 0) {
        saldoEl.className =
            "text-3xl font-extrabold mt-1 tracking-tight text-emerald-400";

        statusEl.innerText = "Superávit no período";
        statusEl.className = "text-xs mt-1 text-emerald-200 font-medium";

    } else {
        saldoEl.className =
            "text-3xl font-extrabold mt-1 tracking-tight text-white";

        statusEl.innerText = "As despesas superam as receitas";
        statusEl.className = "text-xs mt-1 text-red-300 font-medium";
    }

    const percentual = totalDespesas > 0
        ? (totalPago / totalDespesas) * 100
        : 0;

    document.getElementById("barraPago").style.width =
        `${percentual}%`;

    document.getElementById("barraPendente").style.width =
        `${100 - percentual}%`;

    // Só permite preparar um mês ainda não criado.

    document.getElementById("prepararMes").classList.toggle(
        "hidden",
        mesExiste(mesSelecionado)
    );

    renderizarLista();
}

// ==========================================
// NAVEGAÇÃO ENTRE MESES
// ==========================================

window.alterarMes = function(valor) {
    if (!valor) return;

    mesSelecionado = valor;
    atualizarUI();
};

window.mudarMes = function(direcao) {
    const [ano, mes] = mesSelecionado.split("-").map(Number);

    const data = new Date(ano, mes - 1 + direcao, 1);

    mesSelecionado =
        `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;

    atualizarUI();
};

// ==========================================
// ABAS DE RECEITAS E DESPESAS
// ==========================================

window.switchTab = function(aba) {
    abaAtiva = aba;

    const btnD = document.getElementById("btnTabDespesas");
    const btnR = document.getElementById("btnTabReceitas");

    btnD.className = aba === "despesas"
        ? "flex-1 py-2 text-xs font-bold rounded-lg bg-white text-slate-900 shadow-sm transition"
        : "flex-1 py-2 text-xs font-bold rounded-lg text-slate-500 transition";

    btnR.className = aba === "receitas"
        ? "flex-1 py-2 text-xs font-bold rounded-lg bg-white text-slate-900 shadow-sm transition"
        : "flex-1 py-2 text-xs font-bold rounded-lg text-slate-500 transition";

    renderizarLista();
};

// ==========================================
// LISTAGEM DE LANÇAMENTOS
// ==========================================

function renderizarLista() {
    const lista = document.getElementById("listaTransacoes");

    lista.innerHTML = "";

    if (!mesExiste(mesSelecionado)) {
        lista.innerHTML =
            '<div class="text-center py-8 text-slate-400 text-xs">Este mês ainda não foi preparado.</div>';
        return;
    }

    const filtrados = itensDoMes().filter(item =>
        abaAtiva === "despesas"
            ? item.tipo === "despesa"
            : item.tipo === "receita"
    );

    if (filtrados.length === 0) {
        lista.innerHTML =
            '<div class="text-center py-8 text-slate-400 text-xs">Nenhum registro encontrado.</div>';
        return;
    }

    filtrados.forEach(item => {

        const pago = item.status === "pago";

        const div = document.createElement("div");

        div.className =
            "bg-white p-3.5 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between";

        const esquerda = document.createElement("div");
        esquerda.className = "flex items-center space-x-3";

        const botaoStatus = document.createElement("button");

        botaoStatus.className =
            `w-6 h-6 rounded-lg border-2 ${
                pago
                    ? "bg-emerald-600 border-emerald-600 text-white"
                    : "border-slate-300"
            } flex items-center justify-center text-xs font-bold`;

        botaoStatus.textContent = pago ? "✓" : "";

        botaoStatus.onclick = () => alternarStatus(item.id);

        const info = document.createElement("div");

        const titulo = document.createElement("h4");
        titulo.className = "text-sm font-bold text-slate-800";
        titulo.textContent = item.nome;

        const etiqueta = document.createElement("span");

        etiqueta.className =
            `inline-block px-2 py-0.5 mt-0.5 text-[10px] font-semibold rounded-full border ${
                pago
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-rose-50 text-rose-700 border-rose-200"
            }`;

        etiqueta.textContent = item.tipo === "receita"
            ? (pago ? "Recebido" : "Pendente")
            : (pago ? "Pago" : "A Pagar");

        info.append(titulo, etiqueta);
        esquerda.append(botaoStatus, info);

        const direita = document.createElement("div");
        direita.className = "flex items-center space-x-3";

        const valor = document.createElement("span");

        valor.className =
            `text-sm font-extrabold ${
                item.tipo === "receita"
                    ? "text-emerald-600"
                    : "text-slate-900"
            }`;

        valor.textContent = formatarMoeda(item.valor);

        const excluir = document.createElement("button");
        excluir.className =
            "text-slate-300 hover:text-rose-500 text-xs font-bold";

        excluir.textContent = "×";
        excluir.onclick = () => removerItem(item.id);

        direita.append(valor, excluir);

        div.append(esquerda, direita);

        lista.appendChild(div);
    });
}

// ==========================================
// ALTERAR STATUS
// ==========================================

window.alternarStatus = async function(id) {
    try {
        await atualizarBanco(base => {

            const itens = base.meses[mesSelecionado]?.itens;

            if (!itens) return;

            const item = itens.find(i => String(i.id) === String(id));

            if (!item) return;

            item.status = item.status === "pago"
                ? "pendente"
                : "pago";
        });

    } catch (erro) {
        console.error(erro);
        alert("Não foi possível alterar o status.");
    }
};

// ==========================================
// EXCLUIR LANÇAMENTO
// ==========================================

window.removerItem = async function(id) {
    if (!confirm("Deseja excluir este lançamento deste mês?")) return;

    try {
        await atualizarBanco(base => {

            const mes = base.meses[mesSelecionado];

            if (!mes) return;

            mes.itens = mes.itens.filter(
                item => String(item.id) !== String(id)
            );
        });

    } catch (erro) {
        console.error(erro);
        alert("Não foi possível excluir o lançamento.");
    }
};

// ==========================================
// MODAL DE NOVO LANÇAMENTO
// ==========================================

window.openAddModal = function() {

    if (!carregado || !mesExiste(mesSelecionado)) {
        alert("Primeiro prepare este mês.");
        return;
    }

    document.getElementById("formTransacao").reset();

    document.getElementById("modal").classList.remove("hidden");
    document.getElementById("modal").classList.add("flex");
};

window.closeModal = function() {
    document.getElementById("modal").classList.remove("flex");
    document.getElementById("modal").classList.add("hidden");
};

// ==========================================
// SALVAR LANÇAMENTO E RECORRÊNCIA
// ==========================================

window.salvarTransacao = async function(e) {
    e.preventDefault();

    if (!carregado) return;

    const tipo = document.getElementById("tipo").value;
    const nome = document.getElementById("descricao").value.trim();
    const valor = Number(document.getElementById("valor").value);
    const status = document.getElementById("status").value;
    const recorrente = document.getElementById("recorrente").checked;

    if (!nome || !Number.isFinite(valor) || valor <= 0) {
        alert("Informe uma descrição e um valor válido.");
        return;
    }

    const id = gerarId();
    const recorrenteId = gerarId();

    try {
        const resultado = await atualizarBanco(base => {

            if (!base.meses[mesSelecionado]) return false;

            const item = {
                id,
                tipo,
                nome,
                valor,
                status
            };

            if (recorrente) {
                item.recorrenteId = recorrenteId;

                base.recorrentes.push({
                    id: recorrenteId,
                    tipo,
                    nome,
                    valor,
                    dia: new Date().getDate(),
                    ativo: true
                });
            }

            base.meses[mesSelecionado].itens.push(item);

            return true;
        });

        if (!resultado) {
            alert("Este mês ainda não foi preparado.");
            return;
        }

        closeModal();

    } catch (erro) {
        console.error(erro);
        alert("Erro ao salvar o lançamento.");
    }
};

// ==========================================
// PREPARAR NOVO MÊS
// ==========================================

window.abrirPreparacao = function() {

    if (!carregado) return;

    if (mesExiste(mesSelecionado)) {
        alert("Este mês já foi preparado.");
        return;
    }

    const lista = document.getElementById("listaRecorrentes");
    lista.innerHTML = "";

    const ativas = estado.recorrentes.filter(
        r => r.ativo !== false
    );

    document.getElementById("tituloPreparacao").textContent =
        `Preparar ${nomeMes(mesSelecionado)}`;

    if (ativas.length === 0) {

        const aviso = document.createElement("p");
        aviso.className = "text-sm text-slate-500";
        aviso.textContent =
            "Nenhuma recorrência cadastrada. Você poderá criar o mês vazio e adicionar lançamentos manualmente.";

        lista.appendChild(aviso);

    } else {

        ativas.forEach(r => {

            const linha = document.createElement("div");

            linha.className =
                "flex justify-between items-center border-b border-slate-100 py-3 gap-2";

            const info = document.createElement("div");

            const titulo = document.createElement("p");
            titulo.className = "text-sm font-bold text-slate-800";
            titulo.textContent = r.nome;

            const subtitulo = document.createElement("p");
            subtitulo.className = "text-xs text-slate-500";

            subtitulo.textContent =
                r.tipo === "receita" ? "Receita recorrente" : "Despesa recorrente";

            info.append(titulo, subtitulo);

            const valor = document.createElement("strong");
            valor.className = "text-sm text-slate-900 whitespace-nowrap";
            valor.textContent = formatarMoeda(r.valor);

            linha.append(info, valor);
            lista.appendChild(linha);
        });
    }

    document.getElementById("modalPreparacao").classList.remove("hidden");
    document.getElementById("modalPreparacao").classList.add("flex");
};

// ==========================================
// FECHAR MODAL DE PREPARAÇÃO
// ==========================================

window.fecharPreparacao = function() {
    document.getElementById("modalPreparacao").classList.remove("flex");
    document.getElementById("modalPreparacao").classList.add("hidden");
};

// ==========================================
// CONFIRMAR CRIAÇÃO DO NOVO MÊS
// ==========================================

window.confirmarPreparacao = async function() {

    if (!carregado) return;

    const mes = mesSelecionado;

    // IDs são gerados antes da transação para que
    // novas tentativas não criem IDs diferentes.

    try {

        const resultado = await atualizarBanco(base => {

            // Proteção contra confirmação simultânea.
            // Se outro celular já criou o mês,
            // não duplica os lançamentos.

            if (base.meses[mes]) {
                return false;
            }

            const recorrencias = base.recorrentes.filter(
                r => r.ativo !== false
            );

            const novosItens = recorrencias.map(r => ({
                id: gerarId(),
                recorrenteId: r.id,
                tipo: r.tipo,
                nome: r.nome,
                valor: Number(r.valor),
                status: "pendente"
            }));

            base.meses[mes] = {
                itens: novosItens
            };

            base.mesAtual = mes;

            return true;
        });

        fecharPreparacao();

        if (resultado) {
            alert("Mês preparado com sucesso!");
        } else {
            alert("Este mês já foi criado em outro dispositivo. Os lançamentos não foram duplicados.");
        }

    } catch (erro) {
        console.error("Erro ao preparar mês:", erro);
        alert("Não foi possível preparar o mês. Tente novamente.");
    }
};
