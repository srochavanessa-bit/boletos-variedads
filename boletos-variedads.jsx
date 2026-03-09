import { useState, useEffect, useMemo } from "react";

const STORAGE_KEY = "variedads-boletos";
const FORNECEDORES_KEY = "variedads-fornecedores";

const STATUS = {
  pendente: { label: "Pendente", color: "#f59e0b", bg: "#fef3c7" },
  pago:     { label: "Pago",     color: "#10b981", bg: "#d1fae5" },
  vencido:  { label: "Vencido",  color: "#ef4444", bg: "#fee2e2" },
  proximo:  { label: "Vence em breve", color: "#f97316", bg: "#ffedd5" },
};

function isWeekend(date) { const d = date.getDay(); return d === 0 || d === 6; }

function proximoDiaUtil(data) {
  const d = new Date(data);
  d.setDate(d.getDate() + 1);
  while (isWeekend(d)) d.setDate(d.getDate() + 1);
  return d;
}

function toDateOnly(dateObj) { return dateObj.toISOString().split("T")[0]; }

function calcStatus(vencimento, pago) {
  if (pago) return "pago";
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const venc = new Date(vencimento + "T00:00:00");
  const diff = (venc - hoje) / (1000 * 60 * 60 * 24);
  if (diff < 0) return "vencido";
  if (diff <= 5) return "proximo";
  return "pendente";
}

function formatMoeda(val) {
  return Number(val).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatData(d) {
  if (!d) return "";
  const [y, m, dia] = d.split("-");
  return `${dia}/${m}/${y}`;
}

const FORNECEDORES_INICIAIS = ["Distribuidora Alpha", "Atacadão Central", "Fornecedor Beta", "Global Imports"];

// ─── Pop-up de Alerta ────────────────────────────────────────────────────────
function PopupAlerta({ boletos, vencidos, onClose, onMarcarPago }) {
  const total = boletos.reduce((s, b) => s + Number(b.valor), 0);
  const totalVencidos = vencidos.reduce((s, b) => s + Number(b.valor), 0);
  const dataAlvo = boletos[0]?.vencimento;
  const [saindo, setSaindo] = useState(false);

  function fechar() {
    setSaindo(true);
    setTimeout(onClose, 320);
  }

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 200,
      background: "rgba(0,0,0,0.92)",
      display: "flex", alignItems: "center", justifyContent: "center",
      backdropFilter: "blur(6px)",
      animation: saindo ? "fadeOut .3s ease forwards" : "fadeIn .35s ease",
    }}>
      <style>{`
        @keyframes fadeIn  { from { opacity:0; transform:scale(.96) } to { opacity:1; transform:scale(1) } }
        @keyframes fadeOut { from { opacity:1; transform:scale(1) } to { opacity:0; transform:scale(.96) } }
        @keyframes pulseRed { 0%,100% { box-shadow: 0 0 0 0 rgba(239,68,68,.4) } 50% { box-shadow: 0 0 0 12px rgba(239,68,68,0) } }
        @keyframes slideUp { from { opacity:0; transform:translateY(14px) } to { opacity:1; transform:translateY(0) } }
      `}</style>

      <div style={{
        background: "linear-gradient(160deg, #1a0f0f 0%, #141414 60%, #0f1a12 100%)",
        border: "1px solid #3a1a1a", borderRadius: 20,
        width: 520, maxWidth: "95vw", maxHeight: "88vh", overflowY: "auto",
        padding: "36px 36px 28px",
        boxShadow: "0 0 60px rgba(239,68,68,.15), 0 32px 64px rgba(0,0,0,.6)",
      }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 24 }}>
          <div style={{
            width: 64, height: 64, borderRadius: "50%",
            background: "radial-gradient(circle, #7f1d1d, #450a0a)",
            border: "2px solid #ef444455",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 28, animation: "pulseRed 2s ease infinite",
          }}>⚠️</div>
        </div>

        <div style={{ textAlign: "center", marginBottom: 6 }}>
          <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 24, fontWeight: 900, color: "#f87171", letterSpacing: .5 }}>
            Atenção, Lojinha Variedad's!
          </div>
          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 12, color: "#888", marginTop: 6 }}>
            {boletos.length > 0 && `${boletos.length} boleto(s) vencem em ${formatData(dataAlvo)}`}
            {boletos.length > 0 && vencidos.length > 0 && " · "}
            {vencidos.length > 0 && `${vencidos.length} boleto(s) em atraso`}
          </div>
        </div>

        {boletos.length > 0 && (
          <div style={{ marginTop: 28, animation: "slideUp .4s ease .1s both" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#f97316", letterSpacing: 1, textTransform: "uppercase" }}>
              <div style={{ flex: 1, height: 1, background: "#f9731622" }} />
              🕐 Vence no próximo dia útil · {formatData(dataAlvo)}
              <div style={{ flex: 1, height: 1, background: "#f9731622" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {boletos.map((b, i) => (
                <div key={b.id} style={{
                  background: "#1e1008", border: "1px solid #f9731625", borderRadius: 12, padding: "14px 16px",
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  animation: `slideUp .4s ease ${.1 + i * .07}s both`,
                }}>
                  <div>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 15, fontWeight: 700, color: "#fde68a" }}>{b.fornecedor}</div>
                    <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#888", marginTop: 3 }}>{b.descricao || "Sem descrição"}</div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700, color: "#f97316" }}>{formatMoeda(b.valor)}</div>
                    <button onClick={() => onMarcarPago(b.id)} title="Marcar como pago"
                      style={{ background: "#10b98122", border: "1px solid #10b98155", color: "#10b981", width: 32, height: 32, borderRadius: 8, cursor: "pointer", fontSize: 15, flexShrink: 0 }}>✓</button>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ textAlign: "right", marginTop: 10, fontFamily: "'DM Mono', monospace", fontSize: 12, color: "#f97316" }}>
              Total: <strong>{formatMoeda(total)}</strong>
            </div>
          </div>
        )}

        {vencidos.length > 0 && (
          <div style={{ marginTop: 24, animation: "slideUp .4s ease .25s both" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#ef4444", letterSpacing: 1, textTransform: "uppercase" }}>
              <div style={{ flex: 1, height: 1, background: "#ef444422" }} />
              🔴 Em atraso
              <div style={{ flex: 1, height: 1, background: "#ef444422" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {vencidos.map((b, i) => {
                const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
                const venc = new Date(b.vencimento + "T00:00:00");
                const diasAtraso = Math.round((hoje - venc) / (1000 * 60 * 60 * 24));
                return (
                  <div key={b.id} style={{
                    background: "#1a0808", border: "1px solid #ef444425", borderRadius: 12, padding: "14px 16px",
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    animation: `slideUp .4s ease ${.25 + i * .07}s both`,
                  }}>
                    <div>
                      <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 15, fontWeight: 700, color: "#fca5a5" }}>{b.fornecedor}</div>
                      <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#888", marginTop: 3 }}>
                        {b.descricao || "Sem descrição"} · <span style={{ color: "#ef4444" }}>{diasAtraso}d em atraso</span>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700, color: "#ef4444" }}>{formatMoeda(b.valor)}</div>
                      <button onClick={() => onMarcarPago(b.id)} title="Marcar como pago"
                        style={{ background: "#10b98122", border: "1px solid #10b98155", color: "#10b981", width: 32, height: 32, borderRadius: 8, cursor: "pointer", fontSize: 15, flexShrink: 0 }}>✓</button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ textAlign: "right", marginTop: 10, fontFamily: "'DM Mono', monospace", fontSize: 12, color: "#ef4444" }}>
              Total em atraso: <strong>{formatMoeda(totalVencidos)}</strong>
            </div>
          </div>
        )}

        <div style={{ marginTop: 28, display: "flex", justifyContent: "center" }}>
          <button onClick={fechar} style={{
            background: "linear-gradient(135deg, #c9a84c, #e0bf6a)",
            color: "#0f0f0f", border: "none", padding: "12px 40px", borderRadius: 10,
            fontFamily: "'DM Mono', monospace", fontSize: 13, fontWeight: 600,
            cursor: "pointer", letterSpacing: .5,
            boxShadow: "0 4px 20px rgba(201,168,76,.3)",
          }}>
            Entendido, vou verificar →
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── App Principal ────────────────────────────────────────────────────────────
export default function App() {
  const [boletos, setBoletos] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch { return []; }
  });
  const [fornecedores, setFornecedores] = useState(() => {
    try { return JSON.parse(localStorage.getItem(FORNECEDORES_KEY)) || FORNECEDORES_INICIAIS; } catch { return FORNECEDORES_INICIAIS; }
  });

  const [modal, setModal] = useState(null);
  const [editando, setEditando] = useState(null);
  const [filtro, setFiltro] = useState("todos");
  const [busca, setBusca] = useState("");
  const [novoFornecedor, setNovoFornecedor] = useState("");
  const [form, setForm] = useState({ fornecedor: "", descricao: "", valor: "", vencimento: "", pago: false, observacao: "" });
  const [confirmDel, setConfirmDel] = useState(null);
  const [popupAlerta, setPopupAlerta] = useState(false);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(boletos)); }, [boletos]);
  useEffect(() => { localStorage.setItem(FORNECEDORES_KEY, JSON.stringify(fornecedores)); }, [fornecedores]);

  // Pop-up automático ao abrir (uma vez por dia)
  useEffect(() => {
    const hoje = toDateOnly(new Date());
    const visto = localStorage.getItem("variedads-popup-visto");
    if (visto === hoje) return;
    const hojeDate = new Date(); hojeDate.setHours(0, 0, 0, 0);
    const alvo = toDateOnly(proximoDiaUtil(hojeDate));
    const proximosVenc = boletos.filter(b => !b.pago && b.vencimento === alvo);
    const vencidos = boletos.filter(b => !b.pago && calcStatus(b.vencimento, false) === "vencido");
    if (proximosVenc.length > 0 || vencidos.length > 0) {
      setTimeout(() => setPopupAlerta(true), 400);
    }
    localStorage.setItem("variedads-popup-visto", hoje);
  }, []);

  const boletosComStatus = useMemo(() =>
    boletos.map(b => ({ ...b, status: calcStatus(b.vencimento, b.pago) })), [boletos]);

  const filtrados = useMemo(() => {
    let lista = boletosComStatus;
    if (filtro !== "todos") lista = lista.filter(b => b.status === filtro);
    if (busca) lista = lista.filter(b =>
      b.fornecedor.toLowerCase().includes(busca.toLowerCase()) ||
      b.descricao.toLowerCase().includes(busca.toLowerCase())
    );
    return lista.sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  }, [boletosComStatus, filtro, busca]);

  const totais = useMemo(() => ({
    pendente: boletosComStatus.filter(b => b.status === "pendente").reduce((s, b) => s + Number(b.valor), 0),
    vencido:  boletosComStatus.filter(b => b.status === "vencido").reduce((s, b) => s + Number(b.valor), 0),
    proximo:  boletosComStatus.filter(b => b.status === "proximo").reduce((s, b) => s + Number(b.valor), 0),
    pago:     boletosComStatus.filter(b => b.status === "pago").reduce((s, b) => s + Number(b.valor), 0),
  }), [boletosComStatus]);

  const hojeDate = new Date(); hojeDate.setHours(0, 0, 0, 0);
  const alvoPopup = toDateOnly(proximoDiaUtil(hojeDate));
  const boletosPopup  = boletos.filter(b => !b.pago && b.vencimento === alvoPopup);
  const vencidosPopup = boletos.filter(b => !b.pago && calcStatus(b.vencimento, false) === "vencido");

  function abrirModal(boleto = null) {
    setEditando(boleto?.id || null);
    setForm(boleto ? { ...boleto } : { fornecedor: fornecedores[0] || "", descricao: "", valor: "", vencimento: "", pago: false, observacao: "" });
    setModal("boleto");
  }

  function salvar() {
    if (!form.fornecedor || !form.valor || !form.vencimento) return;
    if (editando) {
      setBoletos(prev => prev.map(b => b.id === editando ? { ...form, id: editando } : b));
    } else {
      setBoletos(prev => [...prev, { ...form, id: Date.now().toString() }]);
    }
    setModal(null);
  }

  function marcarPago(id) {
    setBoletos(prev => prev.map(b => b.id === id ? { ...b, pago: !b.pago } : b));
  }

  function deletar(id) {
    setBoletos(prev => prev.filter(b => b.id !== id));
    setConfirmDel(null);
  }

  function adicionarFornecedor() {
    const nome = novoFornecedor.trim();
    if (nome && !fornecedores.includes(nome)) {
      setFornecedores(prev => [...prev, nome]);
      setNovoFornecedor("");
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "#0f0f0f", fontFamily: "'Georgia', serif", color: "#f5f0e8" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700;900&family=DM+Mono:wght@300;400;500&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #1a1a1a; }
        ::-webkit-scrollbar-thumb { background: #8b7355; border-radius: 3px; }
        .card { background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 12px; }
        .btn-primary { background: #c9a84c; color: #0f0f0f; border: none; padding: 10px 20px; border-radius: 8px; font-family: 'DM Mono', monospace; font-size: 13px; font-weight: 500; cursor: pointer; transition: all 0.2s; }
        .btn-primary:hover { background: #e0bf6a; transform: translateY(-1px); }
        .btn-ghost { background: transparent; color: #8b8b8b; border: 1px solid #2a2a2a; padding: 8px 16px; border-radius: 8px; font-family: 'DM Mono', monospace; font-size: 12px; cursor: pointer; transition: all 0.2s; }
        .btn-ghost:hover { border-color: #c9a84c; color: #c9a84c; }
        .btn-ghost.active { border-color: #c9a84c; color: #c9a84c; background: rgba(201,168,76,0.1); }
        .input { background: #111; border: 1px solid #2a2a2a; color: #f5f0e8; padding: 10px 14px; border-radius: 8px; font-family: 'DM Mono', monospace; font-size: 13px; outline: none; width: 100%; transition: border 0.2s; }
        .input:focus { border-color: #c9a84c; }
        .input option { background: #111; }
        .boleto-row { display: grid; grid-template-columns: 2fr 1.5fr 1fr 1fr 1fr; gap: 12px; align-items: center; padding: 16px 20px; border-bottom: 1px solid #1e1e1e; transition: background 0.15s; }
        .boleto-row:hover { background: #1e1e1e; }
        .boleto-row:last-child { border-bottom: none; }
        .tag { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-family: 'DM Mono', monospace; font-weight: 500; }
        .overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.85); backdrop-filter: blur(4px); z-index: 100; display: flex; align-items: center; justify-content: center; }
        .modal { background: #141414; border: 1px solid #2a2a2a; border-radius: 16px; padding: 32px; width: 520px; max-width: 96vw; max-height: 92vh; overflow-y: auto; }
        @keyframes pulseAlert { 0%,100% { opacity:1 } 50% { opacity:.6 } }
        @media (max-width: 700px) {
          .boleto-row { grid-template-columns: 1fr 1fr; gap: 8px; padding: 12px 16px; }
        }
      `}</style>

      {/* Pop-up */}
      {popupAlerta && (boletosPopup.length > 0 || vencidosPopup.length > 0) && (
        <PopupAlerta
          boletos={boletosPopup}
          vencidos={vencidosPopup}
          onClose={() => setPopupAlerta(false)}
          onMarcarPago={marcarPago}
        />
      )}

      {/* Header */}
      <div style={{ borderBottom: "1px solid #1e1e1e", padding: "20px 32px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, fontWeight: 900, color: "#c9a84c", letterSpacing: 1 }}>Lojinha Variedad's</div>
          <div style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: "#555", marginTop: 2 }}>GESTÃO DE BOLETOS · FORNECEDORES</div>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {(boletosPopup.length > 0 || vencidosPopup.length > 0) && (
            <button className="btn-ghost" onClick={() => setPopupAlerta(true)}
              style={{ borderColor: "#ef444455", color: "#f87171", animation: "pulseAlert 2s infinite" }}>
              ⚠️ {boletosPopup.length + vencidosPopup.length} alerta(s)
            </button>
          )}
          <button className="btn-ghost" onClick={() => setModal("fornecedor")}>+ Fornecedor</button>
          <button className="btn-primary" onClick={() => abrirModal()}>+ Novo Boleto</button>
        </div>
      </div>

      <div style={{ padding: "28px 32px", maxWidth: 1100, margin: "0 auto" }}>

        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 28 }}>
          {[
            { key: "vencido",  label: "Vencidos",       icon: "⚠️" },
            { key: "proximo",  label: "Vence em breve",  icon: "🕐" },
            { key: "pendente", label: "A pagar",         icon: "📋" },
            { key: "pago",     label: "Pagos",           icon: "✅" },
          ].map(({ key, label, icon }) => (
            <div key={key} className="card" style={{ padding: "20px 24px", borderColor: key === "vencido" ? "#2a1212" : key === "proximo" ? "#2a1e0e" : "#2a2a2a" }}>
              <div style={{ fontSize: 18, marginBottom: 6 }}>{icon}</div>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#666", marginBottom: 4 }}>{label.toUpperCase()}</div>
              <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: STATUS[key].color }}>{formatMoeda(totais[key])}</div>
              <div style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: "#444", marginTop: 2 }}>{boletosComStatus.filter(b => b.status === key).length} boleto(s)</div>
            </div>
          ))}
        </div>

        {/* Filtros */}
        <div style={{ display: "flex", gap: 10, marginBottom: 18, flexWrap: "wrap", alignItems: "center" }}>
          {[{ key: "todos", label: "Todos" }, { key: "vencido", label: "Vencidos" }, { key: "proximo", label: "Próximos" }, { key: "pendente", label: "Pendentes" }, { key: "pago", label: "Pagos" }].map(f => (
            <button key={f.key} className={`btn-ghost ${filtro === f.key ? "active" : ""}`} onClick={() => setFiltro(f.key)}>{f.label}</button>
          ))}
          <input className="input" placeholder="Buscar fornecedor ou descrição..." value={busca} onChange={e => setBusca(e.target.value)} style={{ maxWidth: 260, marginLeft: "auto" }} />
        </div>

        {/* Tabela */}
        <div className="card">
          <div style={{ padding: "14px 20px", borderBottom: "1px solid #1e1e1e", display: "grid", gridTemplateColumns: "2fr 1.5fr 1fr 1fr 1fr", gap: 12 }}>
            {["Fornecedor / Descrição", "Vencimento", "Valor", "Status", "Ações"].map(h => (
              <div key={h} style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", color: "#555", letterSpacing: 1 }}>{h.toUpperCase()}</div>
            ))}
          </div>
          {filtrados.length === 0 ? (
            <div style={{ padding: 48, textAlign: "center", color: "#444", fontFamily: "'DM Mono', monospace", fontSize: 13 }}>Nenhum boleto encontrado.</div>
          ) : (
            filtrados.map(b => {
              const st = STATUS[b.status];
              const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
              const venc = new Date(b.vencimento + "T00:00:00");
              const diff = Math.round((venc - hoje) / (1000 * 60 * 60 * 24));
              return (
                <div key={b.id} className="boleto-row">
                  <div>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 15, fontWeight: 600, color: "#e8e0d0" }}>{b.fornecedor}</div>
                    <div style={{ fontSize: 12, fontFamily: "'DM Mono', monospace", color: "#666", marginTop: 2 }}>{b.descricao || "—"}</div>
                    {b.observacao && <div style={{ fontSize: 11, color: "#555", marginTop: 2, fontStyle: "italic" }}>{b.observacao}</div>}
                  </div>
                  <div>
                    <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 14, color: "#c9a84c" }}>{formatData(b.vencimento)}</div>
                    {!b.pago && (
                      <div style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: diff < 0 ? "#ef4444" : diff <= 5 ? "#f97316" : "#666", marginTop: 2 }}>
                        {diff < 0 ? `${Math.abs(diff)}d atraso` : diff === 0 ? "Hoje!" : `em ${diff}d`}
                      </div>
                    )}
                  </div>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 15, fontWeight: 500, color: "#f5f0e8" }}>{formatMoeda(b.valor)}</div>
                  <div><span className="tag" style={{ background: st.bg + "22", color: st.color, border: `1px solid ${st.color}44` }}>● {st.label}</span></div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={() => marcarPago(b.id)} title={b.pago ? "Desmarcar" : "Marcar pago"}
                      style={{ background: b.pago ? "#10b98122" : "#1a1a1a", border: `1px solid ${b.pago ? "#10b981" : "#333"}`, color: b.pago ? "#10b981" : "#666", width: 32, height: 32, borderRadius: 8, cursor: "pointer", fontSize: 14 }}>✓</button>
                    <button onClick={() => abrirModal(b)}
                      style={{ background: "#1a1a1a", border: "1px solid #333", color: "#c9a84c", width: 32, height: 32, borderRadius: 8, cursor: "pointer", fontSize: 14 }}>✎</button>
                    <button onClick={() => setConfirmDel(b.id)}
                      style={{ background: "#1a1a1a", border: "1px solid #333", color: "#666", width: 32, height: 32, borderRadius: 8, cursor: "pointer", fontSize: 14 }}>✕</button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Modal Boleto */}
      {modal === "boleto" && (
        <div className="overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: "#c9a84c", marginBottom: 24 }}>{editando ? "Editar Boleto" : "Novo Boleto"}</div>
            <div style={{ display: "grid", gap: 14 }}>
              <div>
                <label style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: "#666", display: "block", marginBottom: 6 }}>FORNECEDOR *</label>
                <select className="input" value={form.fornecedor} onChange={e => setForm(f => ({ ...f, fornecedor: e.target.value }))}>
                  {fornecedores.map(fn => <option key={fn}>{fn}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: "#666", display: "block", marginBottom: 6 }}>DESCRIÇÃO</label>
                <input className="input" value={form.descricao} onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))} placeholder="Ex: Pedido #123, NF 456..." />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: "#666", display: "block", marginBottom: 6 }}>VALOR (R$) *</label>
                  <input className="input" type="number" step="0.01" min="0" value={form.valor} onChange={e => setForm(f => ({ ...f, valor: e.target.value }))} placeholder="0,00" />
                </div>
                <div>
                  <label style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: "#666", display: "block", marginBottom: 6 }}>VENCIMENTO *</label>
                  <input className="input" type="date" value={form.vencimento} onChange={e => setForm(f => ({ ...f, vencimento: e.target.value }))} />
                </div>
              </div>
              <div>
                <label style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: "#666", display: "block", marginBottom: 6 }}>OBSERVAÇÃO</label>
                <input className="input" value={form.observacao} onChange={e => setForm(f => ({ ...f, observacao: e.target.value }))} placeholder="Notas adicionais..." />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <input type="checkbox" id="pago" checked={form.pago} onChange={e => setForm(f => ({ ...f, pago: e.target.checked }))} style={{ width: 16, height: 16, accentColor: "#c9a84c" }} />
                <label htmlFor="pago" style={{ fontSize: 13, fontFamily: "'DM Mono', monospace", color: "#888", cursor: "pointer" }}>Marcar como já pago</label>
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 24, justifyContent: "flex-end" }}>
              <button className="btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
              <button className="btn-primary" onClick={salvar}>{editando ? "Salvar alterações" : "Adicionar boleto"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Fornecedores */}
      {modal === "fornecedor" && (
        <div className="overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: "#c9a84c", marginBottom: 24 }}>Gerenciar Fornecedores</div>
            <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
              <input className="input" value={novoFornecedor} onChange={e => setNovoFornecedor(e.target.value)} placeholder="Nome do fornecedor..." onKeyDown={e => e.key === "Enter" && adicionarFornecedor()} />
              <button className="btn-primary" onClick={adicionarFornecedor}>Adicionar</button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 280, overflowY: "auto" }}>
              {fornecedores.map(fn => (
                <div key={fn} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: "#111", borderRadius: 8, border: "1px solid #222" }}>
                  <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 13 }}>{fn}</span>
                  <button onClick={() => setFornecedores(prev => prev.filter(f => f !== fn))} style={{ background: "none", border: "none", color: "#555", cursor: "pointer", fontSize: 16 }}>✕</button>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 20, display: "flex", justifyContent: "flex-end" }}>
              <button className="btn-primary" onClick={() => setModal(null)}>Fechar</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete */}
      {confirmDel && (
        <div className="overlay" onClick={() => setConfirmDel(null)}>
          <div className="modal" style={{ width: 360, textAlign: "center" }} onClick={e => e.stopPropagation()}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>🗑️</div>
            <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Excluir boleto?</div>
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 12, color: "#666", marginBottom: 24 }}>Esta ação não pode ser desfeita.</div>
            <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
              <button className="btn-ghost" onClick={() => setConfirmDel(null)}>Cancelar</button>
              <button style={{ background: "#ef4444", color: "white", border: "none", padding: "10px 20px", borderRadius: 8, fontFamily: "'DM Mono', monospace", fontSize: 13, cursor: "pointer" }} onClick={() => deletar(confirmDel)}>Excluir</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
