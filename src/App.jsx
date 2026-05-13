import { useState, useMemo, useEffect } from "react";

const IPI = 0.0325;
const PESO_MINIMO_KG = 300;
const META_MARGEM = 0.22;

const CHAPAS_ESTOQUE = [
  { id: 1, largura: 0.600, comprimento: 0.750, gramatura: 0.545, tipo: "Simples", custoFinal: 1.22 },
  { id: 2, largura: 0.800, comprimento: 0.830, gramatura: 0.545, tipo: "Duplo",   custoFinal: 1.80 },
  { id: 3, largura: 0.950, comprimento: 0.950, gramatura: 0.378, tipo: "Simples", custoFinal: 2.44 },
  { id: 4, largura: 1.070, comprimento: 1.070, gramatura: 0.654, tipo: "Duplo",   custoFinal: 3.10 },
  { id: 5, largura: 0.955, comprimento: 1.260, gramatura: 0.378, tipo: "Simples", custoFinal: 3.25 },
  { id: 6, largura: 1.200, comprimento: 0.950, gramatura: 0.378, tipo: "Simples", custoFinal: 3.08 },
  { id: 7, largura: 1.200, comprimento: 1.310, gramatura: 0.378, tipo: "Simples", custoFinal: 4.25 },
  { id: 8, largura: 1.100, comprimento: 1.130, gramatura: 0.378, tipo: "Simples", custoFinal: 3.36 },
  { id: 9, largura: 1.070, comprimento: 1.200, gramatura: 0.378, tipo: "Simples", custoFinal: 3.47 },
];

// ─── Fórmulas ─────────────────────────────────────────────────────────────────
function areaCaixa(C, L, A, S, B, colagem = "Inteira") {
  const largMm = A + L + S;
  const compMm = colagem === "Inteira" ? (C + L) * 2 + B : (C + L) + B;
  return { largMm, compMm, largM: largMm / 1000, compM: compMm / 1000 };
}

function custoChapaUn(largM, compM, gramatura, precoKg) {
  return largM * compM * gramatura * precoKg * (1 + IPI);
}

function precoVenda(custo, markup, colagem) {
  return colagem === "Meia" ? custo * (1 + markup) * 2 : custo * (1 + markup);
}

function custoReal(custo, colagem) {
  return colagem === "Meia" ? custo * 2 : custo;
}

function aproveitamento(chapaLarg, chapaComp, caixaLarg, caixaComp) {
  if (caixaLarg <= 0 || caixaComp <= 0) return 0;
  return Math.floor(chapaLarg / caixaLarg) * Math.floor(chapaComp / caixaComp);
}

function calcMargens(precoUn, custoUn, quantidade, imposto, freteValor, freteFixo, tinta, comissao) {
  const total      = precoUn * quantidade;
  const custoTotal = custoUn * quantidade;
  const mbRS       = total - custoTotal;
  const mbPct      = total > 0 ? mbRS / total : 0;
  const impostoRS  = total * imposto;
  const freteRS    = freteFixo ? freteValor : total * freteValor;
  const tintaRS    = total * tinta;
  const comissaoRS = total * comissao;
  const mcRS       = mbRS - impostoRS - tintaRS - comissaoRS - freteRS;
  const mcPct      = total > 0 ? mcRS / total : 0;
  return { total, custoTotal, mbRS, mbPct, impostoRS, freteRS, tintaRS, comissaoRS, mcRS, mcPct };
}

function calcEspecifica({ C, L, A, S, B, colagem, quantidade, precoKg, gramatura, markup, imposto, freteValor, freteFixo, tinta, comissao }) {
  const { largMm, compMm, largM, compM } = areaCaixa(C, L, A, S, B, colagem);
  const pesoUn    = largM * compM * gramatura;
  const pesoTotal = pesoUn * quantidade;
  const custo     = custoChapaUn(largM, compM, gramatura, precoKg);
  const custoUn   = custoReal(custo, colagem);
  const precUn    = precoVenda(custo, markup, colagem);
  const margens   = calcMargens(precUn, custoUn, quantidade, imposto, freteValor, freteFixo, tinta, comissao);
  const qtdMin    = pesoUn > 0 ? Math.ceil(PESO_MINIMO_KG / pesoUn) : Infinity;
  return { largMm, compMm, largM, compM, pesoUn, pesoTotal, custo, precUn, qtdMin, viavel: pesoTotal >= PESO_MINIMO_KG, ...margens };
}

function calcEstoque({ C, L, A, S, B, colagem, quantidade, chapa, markup, imposto, freteValor, freteFixo, tinta, comissao }) {
  const { largMm, compMm, largM, compM } = areaCaixa(C, L, A, S, B, colagem);
  const pesoUn    = largM * compM * chapa.gramatura;
  const pesoTotal = pesoUn * quantidade;
  const custoChp  = chapa.custoFinal;
  const apvCerta  = aproveitamento(chapa.largura, chapa.comprimento, largM, compM);
  const apvContra = aproveitamento(chapa.largura, chapa.comprimento, compM, largM);
  const melhorApv = Math.max(apvCerta, apvContra);
  const melhorOrient = apvCerta >= apvContra ? "Onda certa" : "Onda contrária";
  const viavelApv = melhorApv > 0;
  const custoUnBase = viavelApv ? custoChp / melhorApv : null;
  const custoUn     = custoUnBase != null ? custoReal(custoUnBase, colagem) : null;
  const precUn      = custoUnBase != null ? precoVenda(custoUnBase, markup, colagem) : null;
  const chapasNecessarias = viavelApv ? Math.ceil(quantidade / melhorApv) : null;
  const margens = precUn != null && custoUn != null
    ? calcMargens(precUn, custoUn, quantidade, imposto, freteValor, freteFixo, tinta, comissao)
    : { total: null, custoTotal: null, mbRS: null, mbPct: null, impostoRS: null, freteRS: null, tintaRS: null, comissaoRS: null, mcRS: null, mcPct: null };
  return { largMm, compMm, largM, compM, pesoUn, pesoTotal, custoChp, custoUnBase, custoUn, precUn, apvCerta, apvContra, melhorApv, melhorOrient, chapasNecessarias, viavelApv, ...margens };
}

// ─── Cores ────────────────────────────────────────────────────────────────────
const T = {
  bg: "#F4F6F9", white: "#FFFFFF", border: "#E2E6EA",
  text: "#1A1D23", textMd: "#495057", textSm: "#868E96",
  primary: "#1A56DB", primaryBg: "#EEF3FF", primaryBd: "#C7D7FB",
  green: "#087F5B", greenBg: "#EBFBEE", greenBd: "#8CE99A",
  red: "#C92A2A", redBg: "#FFF5F5", redBd: "#FFA8A8",
};

const fmt    = (v, d = 2) => v == null || isNaN(v) ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtRS  = v => v == null || isNaN(v) ? "—" : "R$ " + fmt(v);
const fmtPct = v => v == null || isNaN(v) ? "—" : (v * 100).toFixed(2) + "%";
const pf     = v => parseFloat(String(v).replace(",", ".")) || 0;

// Hook para detectar largura da tela
function useIsMobile() {
  const [mobile, setMobile] = useState(window.innerWidth < 768);
  useEffect(() => {
    const handler = () => setMobile(window.innerWidth < 768);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);
  return mobile;
}

// ─── Componentes ──────────────────────────────────────────────────────────────
const lbl = { fontSize: 11, fontWeight: 700, color: T.textSm, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 5, display: "block" };
const inp = (mobile) => ({
  width: "100%", background: T.white, border: `1.5px solid ${T.border}`,
  borderRadius: 8, color: T.text, fontSize: mobile ? 16 : 14,
  padding: mobile ? "11px 14px" : "8px 12px",
  fontFamily: "inherit", outline: "none", boxSizing: "border-box", transition: "border-color 0.15s",
});

function Input({ label, value, onChange, unit, step = "any", mobile }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label style={lbl}>{label}</label>
      <div style={{ position: "relative" }}>
        <input
          type="number"
          inputMode="decimal"
          value={value}
          step={step}
          onChange={e => onChange(e.target.value)}
          style={{ ...inp(mobile), paddingRight: unit ? 44 : (mobile ? 14 : 12) }}
          onFocus={e => (e.target.style.borderColor = T.primary)}
          onBlur={e => (e.target.style.borderColor = T.border)}
        />
        {unit && <span style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", color: T.textSm, fontSize: 12 }}>{unit}</span>}
      </div>
    </div>
  );
}

function Select({ label, value, onChange, options, mobile }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label style={lbl}>{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)}
        style={{ ...inp(mobile), appearance: "none", cursor: "pointer" }}>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

function Card({ title, children, fullWidth, accent }) {
  return (
    <div style={{ background: T.white, border: `1.5px solid ${accent || T.border}`, borderRadius: 12, overflow: "hidden", gridColumn: fullWidth ? "1 / -1" : undefined }}>
      {title && (
        <div style={{ padding: "9px 14px", background: T.bg, borderBottom: `1px solid ${T.border}` }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: T.textMd, textTransform: "uppercase", letterSpacing: "0.08em" }}>{title}</span>
        </div>
      )}
      <div style={{ padding: "14px" }}>{children}</div>
    </div>
  );
}

function Row({ label, value, bold, muted, color }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${T.border}` }}>
      <span style={{ fontSize: 12, color: muted ? T.textSm : T.textMd }}>{label}</span>
      <span style={{ fontSize: 13, fontWeight: bold ? 700 : 500, color: color || (muted ? T.textSm : T.text) }}>{value}</span>
    </div>
  );
}

function ApvBadge({ label, value, best }) {
  const ok = value > 0;
  return (
    <div style={{ border: `1.5px solid ${best ? T.greenBd : T.border}`, background: best ? T.greenBg : T.bg, borderRadius: 10, padding: "12px", textAlign: "center" }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: best ? T.green : T.textSm, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6 }}>{label}{best ? " ★" : ""}</div>
      <div style={{ fontSize: 26, fontWeight: 700, color: ok ? (best ? T.green : T.text) : T.red }}>{ok ? value : "—"}</div>
      <div style={{ fontSize: 10, color: ok ? T.textSm : T.red, marginTop: 3 }}>{ok ? "caixas / chapa" : "INVIÁVEL"}</div>
    </div>
  );
}

// Accordion fora do App para evitar re-render ao digitar
function Accordion({ id, titulo, aberto, onToggle, children }) {
  return (
    <div style={{ background: T.white, border: `1.5px solid ${T.border}`, borderRadius: 12, overflow: "hidden", marginBottom: 12 }}>
      <button onClick={() => onToggle(id)}
        style={{ width: "100%", padding: "14px 16px", background: aberto ? T.primaryBg : T.white, border: "none", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: aberto ? T.primary : T.textMd, textTransform: "uppercase", letterSpacing: "0.07em" }}>{titulo}</span>
        <span style={{ fontSize: 18, color: aberto ? T.primary : T.textSm }}>{aberto ? "▲" : "▼"}</span>
      </button>
      {aberto && <div style={{ padding: "14px 16px", borderTop: `1px solid ${T.border}` }}>{children}</div>}
    </div>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  const mobile = useIsMobile();

  const [Cv, setCv]       = useState("356");
  const [Lv, setLv]       = useState("195");
  const [Av, setAv]       = useState("180");
  const [Sv, setSv]       = useState("2");
  const [Bv, setBv]       = useState("35");
  const [colagem, setColagem] = useState("Inteira");
  const [qtd, setQtd]     = useState("5000");
  const [precoKg, setPrecoKg] = useState("6.93");
  const [gramatura, setGramatura] = useState("0.378");
  const [markup, setMarkup] = useState("0.30");
  const [imposto, setImposto] = useState("0.11");
  const [freteVal, setFreteVal] = useState("0.05");
  const [freteFixo, setFreteFixo] = useState(false);
  const [tinta, setTinta] = useState("0.008");
  const [comissao, setComissao] = useState("0");
  const [chapaId, setChapaId] = useState(5);
  const [secoesAbertas, setSecoesAbertas] = useState({ dimensoes: true, pedido: true, precificacao: true, chapa: true });
  const [tabelaAberta, setTabelaAberta] = useState(false);
  const [chapasEdit, setChapasEdit] = useState(CHAPAS_ESTOQUE.map(c => ({ ...c })));
  const [precoKgEdit, setPrecoKgEdit] = useState("6.93");

  const toggleSecao = (id) => setSecoesAbertas(s => ({ ...s, [id]: !s[id] }));
  const chapaEscolhida = chapasEdit.find(c => c.id === chapaId) || chapasEdit[0];

  const args = {
    C: pf(Cv), L: pf(Lv), A: pf(Av), S: pf(Sv), B: pf(Bv), colagem,
    quantidade: pf(qtd), markup: pf(markup), imposto: pf(imposto),
    freteValor: pf(freteVal), freteFixo, tinta: pf(tinta), comissao: pf(comissao),
  };

  const { largM: lM, compM: cM } = areaCaixa(pf(Cv), pf(Lv), pf(Av), pf(Sv), pf(Bv), colagem);
  const pesoUn    = lM * cM * pf(gramatura);
  const pesoTotal = pesoUn * pf(qtd);
  const modoAuto  = pesoTotal >= PESO_MINIMO_KG ? "especifica" : "estoque";
  const { largMm, compMm } = areaCaixa(pf(Cv), pf(Lv), pf(Av), pf(Sv), pf(Bv), colagem);

  const resEsp = useMemo(() => calcEspecifica({ ...args, precoKg: pf(precoKgEdit), gramatura: pf(gramatura) }),
    [Cv, Lv, Av, Sv, Bv, colagem, qtd, precoKgEdit, gramatura, markup, imposto, freteVal, freteFixo, tinta, comissao]);
  const resEst = useMemo(() => calcEstoque({ ...args, chapa: chapaEscolhida }),
    [Cv, Lv, Av, Sv, Bv, colagem, qtd, chapaId, chapasEdit, markup, imposto, freteVal, freteFixo, tinta, comissao]);

  const res      = modoAuto === "especifica" ? resEsp : resEst;
  const margemOk = res.mcPct != null && res.mcPct >= META_MARGEM;

  // Frete input compartilhado
  const freteInput = (
    <div style={{ marginBottom: 12 }}>
      <label style={lbl}>Frete</label>
      <div style={{ display: "flex", border: `1.5px solid ${T.border}`, borderRadius: 8, overflow: "hidden" }}>
        <button onClick={() => setFreteFixo(false)} style={{ padding: mobile ? "11px 14px" : "8px 12px", background: !freteFixo ? T.primary : T.white, color: !freteFixo ? "#fff" : T.textMd, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 700, borderRight: `1px solid ${T.border}` }}>%</button>
        <button onClick={() => setFreteFixo(true)}  style={{ padding: mobile ? "11px 14px" : "8px 12px", background: freteFixo ? T.primary : T.white, color: freteFixo ? "#fff" : T.textMd, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 700, borderRight: `1px solid ${T.border}` }}>R$</button>
        <div style={{ position: "relative", flex: 1 }}>
          <input type="number" inputMode="decimal" value={freteVal} step="any" onChange={e => setFreteVal(e.target.value)}
            style={{ ...inp(mobile), border: "none", borderRadius: 0, paddingRight: 36 }}
            onFocus={e => (e.target.style.background = T.primaryBg)}
            onBlur={e => (e.target.style.background = T.white)} />
          <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", color: T.textSm, fontSize: 12 }}>{freteFixo ? "R$" : "%"}</span>
        </div>
      </div>
    </div>
  );

  // ── MOBILE LAYOUT ──
  if (mobile) {
    return (
      <div style={{ minHeight: "100vh", background: T.bg, fontFamily: "system-ui, -apple-system, sans-serif", color: T.text }}>

        {/* Header */}
        <div style={{ background: T.primary, padding: "14px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: "#fff" }}>📦 Orçamento</div>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.65)" }}>Embalagens de papelão</div>
          </div>
          <div style={{ background: modoAuto === "especifica" ? "rgba(255,255,255,0.2)" : "rgba(255,220,100,0.3)", border: "1px solid rgba(255,255,255,0.3)", borderRadius: 16, padding: "4px 10px", fontSize: 11, color: "#fff", fontWeight: 600 }}>
            {modoAuto === "especifica" ? "📐 Específica" : "📦 Estoque"}
          </div>
        </div>

        {/* Resultado destaque mobile */}
        <div style={{ background: T.white, borderBottom: `1.5px solid ${T.border}`, padding: "16px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
            <div style={{ background: T.primaryBg, border: `1px solid ${T.primaryBd}`, borderRadius: 10, padding: "12px" }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: T.primary, textTransform: "uppercase", marginBottom: 4 }}>Preço unitário</div>
              <div style={{ fontSize: 28, fontWeight: 700, color: T.primary, lineHeight: 1 }}>{fmtRS(res.precUn)}</div>
              <div style={{ fontSize: 10, color: T.primary, opacity: 0.7, marginTop: 3 }}>{colagem.toLowerCase()}</div>
            </div>
            <div style={{ background: margemOk ? T.greenBg : T.redBg, border: `1px solid ${margemOk ? T.greenBd : T.redBd}`, borderRadius: 10, padding: "12px" }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: margemOk ? T.green : T.red, textTransform: "uppercase", marginBottom: 4 }}>Margem contrib.</div>
              <div style={{ fontSize: 28, fontWeight: 700, color: margemOk ? T.green : T.red, lineHeight: 1 }}>{fmtPct(res.mcPct)}</div>
              <div style={{ fontSize: 10, color: margemOk ? T.green : T.red, marginTop: 3 }}>{margemOk ? "✓ META 22%" : "✗ ABAIXO 22%"}</div>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div style={{ background: T.bg, borderRadius: 8, padding: "10px 12px" }}>
              <div style={{ fontSize: 10, color: T.textSm, marginBottom: 2 }}>TOTAL DO PEDIDO</div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{fmtRS(res.total)}</div>
            </div>
            <div style={{ background: T.bg, borderRadius: 8, padding: "10px 12px" }}>
              <div style={{ fontSize: 10, color: T.textSm, marginBottom: 2 }}>MARGEM BRUTA</div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{fmtPct(res.mbPct)}</div>
            </div>
          </div>
        </div>

        <div style={{ padding: "16px" }}>

          {/* Dimensões */}
          <Accordion id="dimensoes" titulo="📐 Dimensões da caixa" aberto={secoesAbertas.dimensoes} onToggle={toggleSecao}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0 10px" }}>
              <Input label="C" value={Cv} onChange={setCv} unit="mm" mobile />
              <Input label="L" value={Lv} onChange={setLv} unit="mm" mobile />
              <Input label="A" value={Av} onChange={setAv} unit="mm" mobile />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 10px" }}>
              <Input label="Acréscimo S" value={Sv} onChange={setSv} unit="mm" mobile />
              <Input label="Aba cola B" value={Bv} onChange={setBv} unit="mm" mobile />
            </div>
            <div style={{ background: T.primaryBg, border: `1px solid ${T.primaryBd}`, borderRadius: 8, padding: "10px", fontSize: 11, color: T.primary, lineHeight: 1.9 }}>
              Larg: {pf(Av)}+{pf(Lv)}+{pf(Sv)} = <strong>{largMm} mm</strong><br />
              Comp: {colagem === "Inteira" ? `(${pf(Cv)}+${pf(Lv)})×2+${pf(Bv)}` : `${pf(Cv)}+${pf(Lv)}+${pf(Bv)}`} = <strong>{compMm} mm</strong>
            </div>
          </Accordion>

          {/* Pedido */}
          <Accordion id="pedido" titulo="📋 Pedido" aberto={secoesAbertas.pedido} onToggle={toggleSecao}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 10px" }}>
              <Input label="Quantidade" value={qtd} onChange={setQtd} unit="un" mobile />
              <Select label="Colagem" value={colagem} onChange={setColagem} options={["Inteira", "Meia"]} mobile />
            </div>
          </Accordion>

          {/* Precificação */}
          <Accordion id="precificacao" titulo="💰 Precificação" aberto={secoesAbertas.precificacao} onToggle={toggleSecao}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 10px" }}>
              <Input label="Markup" value={markup} onChange={setMarkup} unit="%" mobile />
              <Input label="Imposto" value={imposto} onChange={setImposto} unit="%" mobile />
              <Input label="Tinta+Cola+Fita" value={tinta} onChange={setTinta} unit="%" mobile />
              <Input label="Comissão" value={comissao} onChange={setComissao} unit="%" mobile />
            </div>
            {freteInput}
          </Accordion>

          {/* Chapa */}
          <Accordion id="chapa" titulo={modoAuto === "especifica" ? "📄 Chapa específica" : "📦 Chapa de estoque"} aberto={secoesAbertas.chapa} onToggle={toggleSecao}>
            {modoAuto === "especifica" ? (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 10px" }}>
                <Input label="Preço/kg" value={precoKgEdit} onChange={setPrecoKgEdit} unit="R$" mobile />
                <Input label="Gramatura" value={gramatura} onChange={setGramatura} unit="kg/m²" mobile />
              </div>
            ) : (
              <>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                  {chapasEdit.map(ch => (
                    <button key={ch.id} onClick={() => setChapaId(ch.id)}
                      style={{ background: chapaId === ch.id ? T.primary : T.white, color: chapaId === ch.id ? "#fff" : T.textMd, border: `1.5px solid ${chapaId === ch.id ? T.primary : T.border}`, borderRadius: 8, padding: "8px 12px", fontSize: 13, cursor: "pointer", fontWeight: 700 }}>
                      #{ch.id}
                    </button>
                  ))}
                </div>
                <div style={{ background: T.bg, borderRadius: 8, padding: "10px 12px", fontSize: 12, color: T.textMd, lineHeight: 1.9, marginBottom: 12 }}>
                  {(chapaEscolhida.largura * 100).toFixed(0)} × {(chapaEscolhida.comprimento * 100).toFixed(0)} cm · {chapaEscolhida.tipo}<br />
                  Custo: <strong style={{ color: T.primary }}>R$ {fmt(chapaEscolhida.custoFinal)}</strong>
                </div>
                <Input label="Gramatura (peso)" value={gramatura} onChange={setGramatura} unit="kg/m²" mobile />
              </>
            )}
          </Accordion>

          {/* Aproveitamento (estoque) */}
          {modoAuto === "estoque" && (
            <Accordion id="aproveitamento" titulo="📊 Aproveitamento" aberto={secoesAbertas.aproveitamento} onToggle={toggleSecao}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                <ApvBadge label="Onda certa"     value={resEst.apvCerta}   best={resEst.apvCerta >= resEst.apvContra && resEst.apvCerta > 0} />
                <ApvBadge label="Onda contrária" value={resEst.apvContra}  best={resEst.apvContra > resEst.apvCerta && resEst.apvContra > 0} />
              </div>
              {resEst.melhorApv > 0
                ? <div style={{ background: T.greenBg, border: `1px solid ${T.greenBd}`, borderRadius: 8, padding: "10px", fontSize: 12, color: T.green }}>
                    ✓ <strong>{resEst.melhorOrient}</strong> · {resEst.chapasNecessarias} chapas · {fmtRS(resEst.custoChp)}/chapa
                  </div>
                : <div style={{ background: T.redBg, border: `1px solid ${T.redBd}`, borderRadius: 8, padding: "10px", fontSize: 12, color: T.red, textAlign: "center" }}>
                    ⚠ Caixa não cabe nesta chapa.
                  </div>
              }
            </Accordion>
          )}

          {/* Detalhes */}
          <Accordion id="detalhes" titulo="📈 Detalhes" aberto={secoesAbertas.detalhes} onToggle={toggleSecao}>
            <Row label="Largura da área"     value={`${res.largMm} mm`} />
            <Row label="Comprimento da área" value={`${res.compMm} mm`} />
            <Row label="Peso unitário"       value={`${fmt(res.pesoUn, 4)} kg`} />
            <Row label="Peso total"          value={`${fmt(res.pesoTotal, 1)} kg`} bold />
            <Row label="Custo por caixa"     value={fmtRS(modoAuto === "estoque" ? resEst.custoUnBase : resEsp.custo)} bold color={T.primary} />
            <Row label="Custo total"         value={fmtRS(res.custoTotal)} bold />
            <Row label="Margem bruta"        value={fmtPct(res.mbPct)} />
            <Row label={`Imposto (${fmtPct(pf(imposto))})`}       value={fmtRS(res.impostoRS)} />
            <Row label={`Tinta+Cola+Fita`}   value={fmtRS(res.tintaRS)} />
            <Row label={`Comissão`}          value={fmtRS(res.comissaoRS)} />
            <Row label={`Frete`}             value={fmtRS(res.freteRS)} />
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: `2px solid ${T.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: T.textMd }}>= MC</span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 13, color: T.textSm }}>{fmtRS(res.mcRS)}</span>
                <span style={{ fontSize: 16, fontWeight: 700, color: margemOk ? T.green : T.red }}>{fmtPct(res.mcPct)}</span>
              </div>
            </div>
          </Accordion>

        </div>
      </div>
    );
  }

  // ── DESKTOP LAYOUT ──
  return (
    <div style={{ minHeight: "100vh", background: T.bg, fontFamily: "system-ui, -apple-system, sans-serif", color: T.text }}>

      {/* Header */}
      <div style={{ background: T.primary, padding: "14px 28px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ background: "rgba(255,255,255,0.15)", borderRadius: 8, padding: "6px 10px", fontSize: 20 }}>📦</div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#fff" }}>Orçamento de Embalagens</div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.65)", marginTop: 1 }}>Precificação de caixas de papelão</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button onClick={() => setTabelaAberta(t => !t)}
            style={{ background: tabelaAberta ? "#fff" : "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.3)", borderRadius: 8, color: tabelaAberta ? T.primary : "#fff", padding: "7px 16px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
            💲 {tabelaAberta ? "Fechar Preços" : "Editar Preços"}
          </button>
          <div style={{ background: modoAuto === "especifica" ? "rgba(255,255,255,0.2)" : "rgba(255,220,100,0.25)", border: "1px solid rgba(255,255,255,0.3)", borderRadius: 20, padding: "5px 14px", fontSize: 12, color: "#fff", fontWeight: 600 }}>
            {modoAuto === "especifica" ? "📐 Chapa Específica" : "📦 Chapa de Estoque"}
          </div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.7)" }}>Peso: {fmt(pesoTotal, 1)} kg</div>
        </div>
      </div>

      {/* Tabela de Preços (oculta) */}
      {tabelaAberta && (
        <div style={{ background: "#FFFBEB", borderBottom: `1.5px solid #FCD34D`, padding: "16px 28px" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#B45309", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 14 }}>
            💲 Tabela de Preços — Paraíbuna
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "200px 1fr", gap: 28 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: T.textMd, marginBottom: 10 }}>CHAPA ESPECÍFICA</div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <label style={{ fontSize: 12, color: T.textMd, whiteSpace: "nowrap" }}>Preço/kg</label>
                <div style={{ position: "relative", flex: 1 }}>
                  <input type="number" inputMode="decimal" value={precoKgEdit} step="0.01"
                    onChange={e => setPrecoKgEdit(e.target.value)}
                    style={{ width: "100%", background: T.white, border: `1.5px solid #FCD34D`, borderRadius: 8, color: T.text, fontSize: 14, padding: "7px 36px 7px 12px", fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
                  <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", color: T.textSm, fontSize: 12 }}>R$</span>
                </div>
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: T.textMd, marginBottom: 10 }}>CHAPAS DE ESTOQUE</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px 20px" }}>
                {chapasEdit.map((ch, i) => (
                  <div key={ch.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 11, color: T.textSm, whiteSpace: "nowrap", minWidth: 90 }}>
                      #{ch.id} · {(ch.largura*100).toFixed(0)}×{(ch.comprimento*100).toFixed(0)} cm
                    </span>
                    <div style={{ position: "relative", flex: 1 }}>
                      <input type="number" inputMode="decimal" value={ch.custoFinal} step="0.01"
                        onChange={e => {
                          const novo = [...chapasEdit];
                          novo[i] = { ...novo[i], custoFinal: parseFloat(e.target.value) || 0 };
                          setChapasEdit(novo);
                        }}
                        style={{ width: "100%", background: T.white, border: `1.5px solid #FCD34D`, borderRadius: 8, color: T.text, fontSize: 13, padding: "6px 30px 6px 10px", fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
                      <span style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", color: T.textSm, fontSize: 11 }}>R$</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Precificação */}
      <div style={{ background: T.white, borderBottom: `1.5px solid ${T.border}`, padding: "14px 28px" }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: T.textSm, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 12 }}>Precificação</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 16, marginBottom: 12 }}>
          <Input label="Markup" value={markup} onChange={setMarkup} unit="%" />
          <Input label="Imposto" value={imposto} onChange={setImposto} unit="%" />
          <Input label="Tinta + Cola + Fita" value={tinta} onChange={setTinta} unit="%" />
          <Input label="Comissão" value={comissao} onChange={setComissao} unit="%" />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 16, alignItems: "end" }}>
          {freteInput}
          <Select label="Tipo de colagem" value={colagem} onChange={setColagem} options={["Inteira", "Meia"]} />
          <Input label="Quantidade" value={qtd} onChange={setQtd} unit="un" />
        </div>
      </div>

      {/* Resultado destaque */}
      <div style={{ background: T.white, borderBottom: `1.5px solid ${T.border}`, padding: "16px 28px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr" }}>
          <div style={{ padding: "8px 24px 8px 0", borderRight: `1.5px solid ${T.border}` }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: T.textSm, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 6 }}>Preço unitário</div>
            <div style={{ fontSize: 38, fontWeight: 700, color: T.primary, letterSpacing: "-0.02em", lineHeight: 1 }}>{fmtRS(res.precUn)}</div>
            <div style={{ fontSize: 11, color: T.textSm, marginTop: 5 }}>por caixa · colagem {colagem.toLowerCase()}</div>
          </div>
          <div style={{ padding: "8px 24px", borderRight: `1.5px solid ${T.border}` }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: T.textSm, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 6 }}>Total do pedido</div>
            <div style={{ fontSize: 30, fontWeight: 700, color: T.text, letterSpacing: "-0.02em", lineHeight: 1 }}>{fmtRS(res.total)}</div>
            <div style={{ fontSize: 11, color: T.textSm, marginTop: 5 }}>Custo chapa: {fmtRS(res.custoTotal)}</div>
          </div>
          <div style={{ padding: "8px 24px", borderRight: `1.5px solid ${T.border}` }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: T.textSm, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 6 }}>Margem bruta</div>
            <div style={{ fontSize: 30, fontWeight: 700, color: T.text, letterSpacing: "-0.02em", lineHeight: 1 }}>{fmtPct(res.mbPct)}</div>
            <div style={{ fontSize: 11, color: T.textSm, marginTop: 5 }}>{fmtRS(res.mbRS)}</div>
          </div>
          <div style={{ padding: "8px 0 8px 24px" }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: T.textSm, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 6 }}>Margem de contribuição</div>
            <div style={{ fontSize: 30, fontWeight: 700, color: margemOk ? T.green : T.red, letterSpacing: "-0.02em", lineHeight: 1 }}>{fmtPct(res.mcPct)}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 5 }}>
              <span style={{ fontSize: 11, color: T.textSm }}>{fmtRS(res.mcRS)}</span>
              <span style={{ fontSize: 10, fontWeight: 700, color: margemOk ? T.green : T.red, background: margemOk ? T.greenBg : T.redBg, border: `1px solid ${margemOk ? T.greenBd : T.redBd}`, borderRadius: 10, padding: "1px 8px" }}>
                {margemOk ? "✓ META" : "✗ ABAIXO"} 22%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Conteúdo */}
      <div style={{ display: "flex", padding: "20px 28px", gap: 20 }}>

        {/* Painel esquerdo */}
        <div style={{ width: 280, flexShrink: 0 }}>
          <div style={{ background: T.white, border: `1.5px solid ${T.border}`, borderRadius: 12, overflow: "hidden", marginBottom: 14 }}>
            <div style={{ padding: "9px 16px", background: T.bg, borderBottom: `1px solid ${T.border}` }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: T.textMd, textTransform: "uppercase", letterSpacing: "0.08em" }}>Dimensões da caixa</span>
            </div>
            <div style={{ padding: "14px 16px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 12px" }}>
                <Input label="Comprimento C" value={Cv} onChange={setCv} unit="mm" />
                <Input label="Largura L" value={Lv} onChange={setLv} unit="mm" />
                <Input label="Altura A" value={Av} onChange={setAv} unit="mm" />
                <Input label="Acréscimo S" value={Sv} onChange={setSv} unit="mm" />
                <Input label="Aba cola B" value={Bv} onChange={setBv} unit="mm" />
              </div>
              <div style={{ background: T.primaryBg, border: `1px solid ${T.primaryBd}`, borderRadius: 8, padding: "9px 12px", fontSize: 11, color: T.primary, lineHeight: 1.9, marginTop: 4 }}>
                <strong>Área planificada</strong><br />
                Larg: {pf(Av)}+{pf(Lv)}+{pf(Sv)} = <strong>{largMm} mm</strong><br />
                Comp: {colagem === "Inteira" ? `(${pf(Cv)}+${pf(Lv)})×2+${pf(Bv)}` : `${pf(Cv)}+${pf(Lv)}+${pf(Bv)}`} = <strong>{compMm} mm</strong>
              </div>
            </div>
          </div>

          {modoAuto === "especifica" ? (
            <div style={{ background: T.white, border: `1.5px solid ${T.border}`, borderRadius: 12, overflow: "hidden" }}>
              <div style={{ padding: "9px 16px", background: T.bg, borderBottom: `1px solid ${T.border}` }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: T.textMd, textTransform: "uppercase", letterSpacing: "0.08em" }}>Chapa específica</span>
              </div>
              <div style={{ padding: "14px 16px" }}>
                <Input label="Preço/kg" value={precoKgEdit} onChange={setPrecoKgEdit} unit="R$" />
                <Input label="Gramatura" value={gramatura} onChange={setGramatura} unit="kg/m²" />
              </div>
            </div>
          ) : (
            <div style={{ background: T.white, border: `1.5px solid ${T.border}`, borderRadius: 12, overflow: "hidden" }}>
              <div style={{ padding: "9px 16px", background: T.bg, borderBottom: `1px solid ${T.border}` }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: T.textMd, textTransform: "uppercase", letterSpacing: "0.08em" }}>Chapa de estoque</span>
              </div>
              <div style={{ padding: "14px 16px" }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 10 }}>
                  {chapasEdit.map(ch => (
                    <button key={ch.id} onClick={() => setChapaId(ch.id)}
                      style={{ background: chapaId === ch.id ? T.primary : T.white, color: chapaId === ch.id ? "#fff" : T.textMd, border: `1.5px solid ${chapaId === ch.id ? T.primary : T.border}`, borderRadius: 6, padding: "4px 10px", fontSize: 11, cursor: "pointer", fontWeight: 600 }}>
                      #{ch.id}
                    </button>
                  ))}
                </div>
                <div style={{ background: T.bg, border: `1px solid ${T.border}`, borderRadius: 8, padding: "10px 12px", fontSize: 12, color: T.textMd, lineHeight: 1.8, marginBottom: 10 }}>
                  {(chapaEscolhida.largura * 100).toFixed(1)} × {(chapaEscolhida.comprimento * 100).toFixed(1)} cm · {chapaEscolhida.tipo}<br />
                  Custo: <strong style={{ color: T.primary }}>R$ {fmt(chapaEscolhida.custoFinal)}</strong>
                </div>
                <Input label="Gramatura (peso caixa)" value={gramatura} onChange={setGramatura} unit="kg/m²" />
              </div>
            </div>
          )}
        </div>

        {/* Painel direito */}
        <div style={{ flex: 1 }}>
          {modoAuto === "estoque" && (
            <div style={{ background: T.white, border: `1.5px solid ${T.border}`, borderRadius: 12, overflow: "hidden", marginBottom: 14 }}>
              <div style={{ padding: "9px 16px", background: T.bg, borderBottom: `1px solid ${T.border}` }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: T.textMd, textTransform: "uppercase", letterSpacing: "0.08em" }}>Aproveitamento da chapa</span>
              </div>
              <div style={{ padding: "14px 16px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                  <ApvBadge label="Onda certa"     value={resEst.apvCerta}   best={resEst.apvCerta >= resEst.apvContra && resEst.apvCerta > 0} />
                  <ApvBadge label="Onda contrária" value={resEst.apvContra}  best={resEst.apvContra > resEst.apvCerta && resEst.apvContra > 0} />
                </div>
                {resEst.melhorApv > 0
                  ? <div style={{ background: T.greenBg, border: `1px solid ${T.greenBd}`, borderRadius: 8, padding: "9px 14px", fontSize: 12, color: T.green, display: "flex", justifyContent: "space-between" }}>
                      <span>✓ Melhor: <strong>{resEst.melhorOrient}</strong></span>
                      <span>Chapas necessárias: <strong>{resEst.chapasNecessarias}</strong></span>
                      <span>Custo/chapa: <strong>{fmtRS(resEst.custoChp)}</strong></span>
                    </div>
                  : <div style={{ background: T.redBg, border: `1px solid ${T.redBd}`, borderRadius: 8, padding: "9px 14px", fontSize: 12, color: T.red, textAlign: "center" }}>
                      ⚠ Caixa não cabe nesta chapa. Selecione outra.
                    </div>
                }
              </div>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <Card title="Área & Peso">
              <Row label="Largura da área"     value={`${res.largMm} mm`} />
              <Row label="Comprimento da área" value={`${res.compMm} mm`} />
              <Row label="Peso unitário"       value={`${fmt(res.pesoUn, 4)} kg`} />
              <Row label="Peso total"          value={`${fmt(res.pesoTotal, 1)} kg`} bold />
              {modoAuto === "especifica" && <Row label="Qtd mínima viável" value={`${res.qtdMin} un`} color={!res.viavel ? T.red : T.green} bold />}
            </Card>
            <Card title="Custos">
              {modoAuto === "estoque"
                ? <><Row label="Custo chapa (un)" value={fmtRS(resEst.custoChp)} /><Row label="Custo por caixa" value={fmtRS(resEst.custoUnBase)} bold color={T.primary} /></>
                : <Row label="Custo por caixa" value={fmtRS(resEsp.custo)} bold color={T.primary} />
              }
              <Row label="Custo total" value={fmtRS(res.custoTotal)} bold />
              <Row label="IPI" value={`${(IPI * 100).toFixed(2)}%`} muted />
            </Card>
            <Card title="Deduções" fullWidth>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "0 20px" }}>
                <Row label={`Imposto (${fmtPct(pf(imposto))})`}       value={fmtRS(res.impostoRS)} />
                <Row label={`Tinta+Cola+Fita (${fmtPct(pf(tinta))})`} value={fmtRS(res.tintaRS)} />
                <Row label={`Comissão (${fmtPct(pf(comissao))})`}     value={fmtRS(res.comissaoRS)} />
                <Row label={`Frete (${res.total > 0 ? fmtPct(res.freteRS / res.total) : "—"})`} value={fmtRS(res.freteRS)} />
              </div>
              <div style={{ marginTop: 10, paddingTop: 10, borderTop: `2px solid ${T.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: T.textMd }}>= Margem de Contribuição</span>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ fontSize: 13, color: T.textSm }}>{fmtRS(res.mcRS)}</span>
                  <span style={{ fontSize: 18, fontWeight: 700, color: margemOk ? T.green : T.red }}>{fmtPct(res.mcPct)}</span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: margemOk ? T.green : T.red, background: margemOk ? T.greenBg : T.redBg, border: `1px solid ${margemOk ? T.greenBd : T.redBd}`, borderRadius: 10, padding: "2px 10px" }}>
                    {margemOk ? "+" : ""}{fmtPct(res.mcPct - META_MARGEM)} vs meta
                  </span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
