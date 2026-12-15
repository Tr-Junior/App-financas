
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import {
    getFirestore, doc, setDoc, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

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

const mesAtual = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const dadosIniciais = [
    { id: 1, tipo: 'receita', nome: 'Salário Tarcísio', valor: 2500, status: 'pago' },
    { id: 2, tipo: 'receita', nome: 'Salário Lilianne', valor: 2400, status: 'pago' },
    { id: 3, tipo: 'receita', nome: 'Auxílio Lilianne', valor: 580, status: 'pago' },
    { id: 4, tipo: 'despesa', nome: 'Cartão', valor: 4500, status: 'pendente' },
    { id: 5, tipo: 'despesa', nome: 'Água', valor: 120, status: 'pendente' },
    { id: 6, tipo: 'despesa', nome: 'Luz', valor: 220, status: 'pendente' },
    { id: 7, tipo: 'despesa', nome: 'Apartamento', valor: 745, status: 'pendente' },
    { id: 8, tipo: 'despesa', nome: 'Internet', valor: 110, status: 'pendente' },
    { id: 9, tipo: 'despesa', nome: 'Telefone Júnior', valor: 51, status: 'pendente' },
    { id: 10, tipo: 'despesa', nome: 'Telefone Lili', valor: 55, status: 'pendente' },
    { id: 11, tipo: 'despesa', nome: 'Lidiane', valor: 180, status: 'pendente' },
    { id: 12, tipo: 'despesa', nome: 'Shopee Júnior', valor: 125, status: 'pendente' },
    { id: 13, tipo: 'despesa', nome: 'Cartão Riachuelo', valor: 98.65, status: 'pendente' },
    { id: 14, tipo: 'despesa', nome: 'Negociação Nubank Júnior', valor: 108, status: 'pendente' },
    { id: 15, tipo: 'despesa', nome: 'Plano de saúde', valor: 366, status: 'pago' },
    { id: 16, tipo: 'despesa', nome: 'Carol', valor: 300, status: 'pendente' }
];

let estado = null;
let mesSelecionado = mesAtual();
let abaAtiva = "despesas";
let carregado = false;

function novoEstado(itens = []) {
    return {
        versao: 2,
        mesAtual: mesAtual(),
        meses: {
            [mesAtual()]: { itens }
        },
        recorrentes: []
    };
}

function mesExibido(mes) {
    const [ano, numero] = mes.split("-");
    return new Date(Number(ano), Number(numero) - 1, 1)
        .toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

function itensDoMes() {
    return estado?.meses?.[mesSelecionado]?.itens || [];
}

function formatarMoeda(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

async function salvarNoFirebase() {
    if (!estado) return;

    try {
        await setDoc(docRef, estado);
    } catch (erro) {
        console.error("Erro ao salvar:", erro);
        alert("Não foi possível salvar. Verifique sua conexão.");
    }
}

// Migração automática dos dados antigos
async function migrarDados(antigos) {
    if (antigos.meses && antigos.recorrentes) {
        estado = antigos;
        return;
    }

    const mes = mesAtual();

    estado = {
        versao: 2,
        mesAtual: mes,
        meses: {
            [mes]: {
                itens: Array.isArray(antigos.itens)
                    ? antigos.itens
                    : dadosIniciais
            }
        },
        recorrentes: []
    };

    await salvarNoFirebase();
}

signInAnonymously(auth).then(() => {
    onSnapshot(docRef, async (snap) => {
        if (!snap.exists()) {
            if (!carregado) {
                estado = novoEstado(dadosIniciais);
                await salvarNoFirebase();
            }
            return;
        }

        const recebido = snap.data();

        if (!recebido.meses || !recebido.recorrentes) {
            if (!carregado) {
                await migrarDados(recebido);
                carregado = true;
            }
            return;
        }

        estado = recebido;
        carregado = true;

        if (!estado.meses) estado.meses = {};
        if (!estado.recorrentes) estado.recorrentes = [];

        atualizarUI();
    });
}).catch(erro => {
    console.error("Erro na autenticação:", erro);
    alert("Erro ao conectar ao Firebase.");
});

function atualizarUI() {
    if (!estado) return;

    document.getElementById("mesSelecionado").value = mesSelecionado;
    document.getElementById("nomeMes").innerText = mesExibido(mesSelecionado);

    const itens = itensDoMes();

    let totalRec = 0;
    let totalGas = 0;
    let gasPago = 0;
    let gasPendente = 0;

    itens.forEach(item => {
        const valor = Number(item.valor) || 0;

        if (item.tipo === "receita") {
            totalRec += valor;
        } else {
            totalGas += valor;
            if (item.status === "pago") gasPago += valor;
            else gasPendente += valor;
        }
    });

    const saldo = totalRec - totalGas;

    document.getElementById("totalReceitas").innerText = formatarMoeda(totalRec);
    document.getElementById("totalGastos").innerText = formatarMoeda(totalGas);
    document.getElementById("valPago").innerText = formatarMoeda(gasPago);
    document.getElementById("valPendente").innerText = formatarMoeda(gasPendente);
    document.getElementById("saldoTotal").innerText = formatarMoeda(saldo);

    const saldoEl = document.getElementById("saldoTotal");
    const statusEl = document.getElementById("saldoStatus");

    saldoEl.className = saldo >= 0
        ? "text-3xl font-extrabold mt-1 tracking-tight text-emerald-400"
        : "text-3xl font-extrabold mt-1 tracking-tight text-white";

    statusEl.innerText = saldo >= 0
        ? "Superávit no período"
        : "As despesas superam as receitas";

    statusEl.className = saldo >= 0
        ? "text-xs mt-1 text-emerald-200 font-medium"
        : "text-xs mt-1 text-red-300 font-medium";

    const percentual = totalGas > 0 ? gasPago / totalGas * 100 : 0;

    document.getElementById("barraPago").style.width = `${percentual}%`;
    document.getElementById("barraPendente").style.width = `${100 - percentual}%`;

    document.getElementById("prepararMes").classList.toggle(
        "hidden", !!estado.meses[mesSelecionado]
    );

    renderizarLista();
}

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

window.switchTab = function(aba) {
    abaAtiva = aba;

    document.getElementById("btnTabDespesas").className =
        aba === "despesas"
            ? "flex-1 py-2 text-xs font-bold rounded-lg bg-white text-slate-900 shadow-sm"
            : "flex-1 py-2 text-xs font-bold rounded-lg text-slate-500";

    document.getElementById("btnTabReceitas").className =
        aba === "receitas"
            ? "flex-1 py-2 text-xs font-bold rounded-lg bg-white text-slate-900 shadow-sm"
            : "flex-1 py-2 text-xs font-bold rounded-lg text-slate-500";

    renderizarLista();
};

function renderizarLista() {
    const lista = document.getElementById("listaTransacoes");
    lista.innerHTML = "";

    const filtrados = itensDoMes().filter(item =>
        abaAtiva === "despesas"
            ? item.tipo === "despesa"
            : item.tipo === "receita"
    );

    if (!filtrados.length) {
        lista.innerHTML =
            '<div class="text-center py-8 text-slate-400 text-xs">Nenhum registro encontrado.</div>';
        return;
    }

    filtrados.forEach(item => {
        const div = document.createElement("div");
        div.className =
            "bg-white p-3.5 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between";

        const pago = item.status === "pago";
        const status = item.tipo === "receita"
            ? (pago ? "Recebido" : "Pendente")
            : (pago ? "Pago" : "A Pagar");

        const esquerda = document.createElement("div");
        esquerda.className = "flex items-center space-x-3";

        const botao = document.createElement("button");
        botao.className = `w-6 h-6 rounded-lg border-2 ${pago ? "bg-emerald-600 border-emerald-600 text-white" : "border-slate-300"} flex items-center justify-center text-xs`;
        botao.textContent = pago ? "✓" : "";
        botao.onclick = () => window.alternarStatus(item.id);

        const info = document.createElement("div");
        const nome = document.createElement("h4");
        nome.className = "text-sm font-bold text-slate-800";
        nome.textContent = item.nome;

        const etiqueta = document.createElement("span");
        etiqueta.className = `inline-block px-2 py-0.5 mt-0.5 text-[10px] font-semibold rounded-full border ${pago ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"}`;
        etiqueta.textContent = status;

        info.append(nome, etiqueta);
        esquerda.append(botao, info);

        const direita = document.createElement("div");
        direita.className = "flex items-center space-x-3";

        const valor = document.createElement("span");
        valor.className = `text-sm font-extrabold ${item.tipo === "receita" ? "text-emerald-600" : "text-slate-900"}`;
        valor.textContent = formatarMoeda(item.valor);

        const excluir = document.createElement("button");
        excluir.className = "text-slate-300 hover:text-rose-500 text-xs font-bold";
        excluir.textContent = "×";
        excluir.onclick = () => window.removerItem(item.id);

        direita.append(valor, excluir);
        div.append(esquerda, direita);
        lista.appendChild(div);
    });
}

window.alternarStatus = async function(id) {
    const item = itensDoMes().find(i => i.id === id);
    if (!item) return;

    item.status = item.status === "pago" ? "pendente" : "pago";
    await salvarNoFirebase();
};

window.removerItem = async function(id) {
    if (!confirm("Deseja excluir este lançamento deste mês?")) return;

    const mes = estado.meses[mesSelecionado];
    if (!mes) return;

    mes.itens = mes.itens.filter(i => i.id !== id);
    await salvarNoFirebase();
};

window.openAddModal = function() {
    if (!estado.meses[mesSelecionado]) {
        alert("Prepare este mês antes de adicionar lançamentos.");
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

window.salvarTransacao = async function(e) {
    e.preventDefault();

    if (!estado.meses[mesSelecionado]) return;

    const nome = document.getElementById("descricao").value.trim();
    const valor = Number(document.getElementById("valor").value);
    const tipo = document.getElementById("tipo").value;
    const status = document.getElementById("status").value;
    const recorrente = document.getElementById("recorrente").checked;

    if (!nome || !Number.isFinite(valor) || valor <= 0) {
        alert("Informe uma descrição e um valor válido.");
        return;
    }

    const id = Date.now();

    const item = { id, tipo, nome, valor, status };

    if (recorrente) {
        const recorrenteId = `rec-${id}`;
        item.recorrenteId = recorrenteId;

        estado.recorrentes.push({
            id: recorrenteId,
            tipo,
            nome,
            valor,
            status,
            ativo: true,
            dia: new Date().getDate()
        });
    }

    estado.meses[mesSelecionado].itens.push(item);

    await salvarNoFirebase();
    closeModal();
    atualizarUI();
};

// Preparação manual do mês e confirmação das recorrências
window.abrirPreparacao = function() {
    if (estado.meses[mesSelecionado]) {
        alert("Este mês já foi preparado.");
        return;
    }

    const ativas = estado.recorrentes.filter(r => r.ativo !== false);

    const lista = document.getElementById("listaRecorrentes");
    lista.innerHTML = "";

    if (!ativas.length) {
        lista.innerHTML =
            '<p class="text-sm text-slate-500">Nenhuma recorrência ativa. Você poderá começar com o mês vazio.</p>';
    }

    ativas.forEach(r => {
        const linha = document.createElement("div");
        linha.className = "flex justify-between border-b border-slate-100 py-2 text-sm";

        const nome = document.createElement("span");
        nome.textContent = `${r.nome} (${r.tipo === "receita" ? "Receita" : "Despesa"})`;

        const valor = document.createElement("strong");
        valor.textContent = formatarMoeda(r.valor);

        linha.append(nome, valor);
        lista.appendChild(linha);
    });

    document.getElementById("tituloPreparacao").textContent =
        `Preparar ${mesExibido(mesSelecionado)}`;

    document.getElementById("modalPreparacao").classList.remove("hidden");
    document.getElementById("modalPreparacao").classList.add("flex");
};

window.fecharPreparacao = function() {
    document.getElementById("modalPreparacao").classList.remove("flex");
    document.getElementById("modalPreparacao").classList.add("hidden");
};

window.confirmarPreparacao = async function() {
    if (estado.meses[mesSelecionado]) {
        fecharPreparacao();
        return;
    }

    const recorrencias = estado.recorrentes.filter(r => r.ativo !== false);

    const novosItens = recorrencias.map(r => ({
        id: Date.now() + Math.floor(Math.random() * 1000000),
        recorrenteId: r.id,
        tipo: r.tipo,
        nome: r.nome,
        valor: Number(r.valor),
        status: "pendente"
    }));

    estado.meses[mesSelecionado] = {
        itens: novosItens
    };

    await salvarNoFirebase();
    fecharPreparacao();
    atualizarUI();
    alert("Mês preparado com sucesso!");
};

window.closeModalPreparacao = window.fecharPreparacao;
