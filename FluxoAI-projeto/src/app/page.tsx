"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BrainCircuit,
  CalendarDays,
  CheckCircle2,
  KeyRound,
  LogIn,
  LogOut,
  Plus,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  TrendingUp,
  UserPlus,
  Wallet
} from "lucide-react";
import {
  buildDailySeries,
  buildLocalInsight,
  calculateMetrics,
  categories,
  currency,
  initialTransactions,
  type Transaction,
  type TransactionType
} from "@/lib/finance";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase";

type AuthMode = "login" | "signup" | "reset";
type SupabaseClient = NonNullable<ReturnType<typeof createSupabaseBrowserClient>>;

type SupabaseTransactionRow = {
  id: string;
  title: string;
  amount: number | string;
  category: string;
  type: TransactionType;
  date: string;
  notes: string | null;
};

type TransactionForm = {
  title: string;
  amount: string;
  category: string;
  type: TransactionType;
  date: string;
  notes: string;
};

type AiState = {
  summary: string;
  actions: string[];
  source: "local" | "openai" | "loading";
};

const storageKey = "fluxoai.transactions";

const today = new Date().toISOString().slice(0, 10);

const emptyForm: TransactionForm = {
  title: "",
  amount: "",
  category: "Vendas",
  type: "income",
  date: today,
  notes: ""
};

const transactionFields = "id,title,amount,category,type,date,notes";

function mapSupabaseTransaction(row: SupabaseTransactionRow): Transaction {
  return {
    id: row.id,
    title: row.title,
    amount: Number(row.amount),
    category: row.category,
    type: row.type,
    date: row.date,
    notes: row.notes ?? ""
  };
}

function getStoredTransactions() {
  const saved = window.localStorage.getItem(storageKey);

  if (!saved) {
    return initialTransactions;
  }

  try {
    return JSON.parse(saved) as Transaction[];
  } catch {
    return initialTransactions;
  }
}

function parseMoneyInput(value: string) {
  const normalized = value
    .trim()
    .replace(/[R$\s]/g, "")
    .replace(/\./g, "")
    .replace(",", ".");

  return Number(normalized);
}

export default function Home() {
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState(isSupabaseConfigured ? "" : "dono@mercadinho.com");
  const [password, setPassword] = useState(isSupabaseConfigured ? "" : "fluxoai123");
  const [authMessage, setAuthMessage] = useState(
    isSupabaseConfigured
      ? "Conecte sua conta para sincronizar os dados."
      : "Modo demonstração ativo."
  );
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>(initialTransactions);
  const [form, setForm] = useState<TransactionForm>(emptyForm);
  const [hydrated, setHydrated] = useState(false);

  const metrics = useMemo(() => calculateMetrics(transactions), [transactions]);
  const series = useMemo(() => buildDailySeries(transactions), [transactions]);
  const [ai, setAi] = useState<AiState>({
    summary: buildLocalInsight(initialTransactions, calculateMetrics(initialTransactions)),
    actions: [
      "Registrar toda venda e despesa no mesmo dia.",
      "Separar os gastos fixos dos gastos variáveis.",
      "Reservar uma parte do lucro para compras de estoque."
    ],
    source: "local"
  });

  const loadRemoteTransactions = useCallback(async (supabase: SupabaseClient) => {
    setIsSyncing(true);

    const { data, error } = await supabase
      .from("transactions")
      .select(transactionFields)
      .order("date", { ascending: false });

    setIsSyncing(false);

    if (error) {
      setAuthMessage(`Supabase conectado, mas a tabela transactions retornou: ${error.message}`);
      return;
    }

    setTransactions((data as SupabaseTransactionRow[]).map(mapSupabaseTransaction));
    setAuthMessage("Dados sincronizados com o Supabase.");
  }, []);

  useEffect(() => {
    setTransactions(getStoredTransactions());
    setHydrated(true);

    const supabase = createSupabaseBrowserClient();

    if (!supabase) {
      return;
    }

    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active || !data.session?.user) {
        return;
      }

      setUserId(data.session.user.id);
      setUserEmail(data.session.user.email ?? null);
      setEmail(data.session.user.email ?? "");
      void loadRemoteTransactions(supabase);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) {
        return;
      }

      setUserId(session?.user.id ?? null);
      setUserEmail(session?.user.email ?? null);

      if (session?.user) {
        setEmail(session.user.email ?? "");
        void loadRemoteTransactions(supabase);
      } else {
        setTransactions(getStoredTransactions());
        setAuthMessage("Conecte sua conta para sincronizar os dados.");
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadRemoteTransactions]);

  useEffect(() => {
    if (hydrated && !userId) {
      window.localStorage.setItem(storageKey, JSON.stringify(transactions));
    }
  }, [hydrated, transactions, userId]);

  useEffect(() => {
    setAi((current) => ({
      ...current,
      summary: buildLocalInsight(transactions, metrics)
    }));
  }, [metrics, transactions]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const supabase = createSupabaseBrowserClient();

    if (!supabase) {
      setAuthMessage("Tudo pronto para testar. Adicione as chaves Supabase para autenticação real.");
      return;
    }

    if (authMode === "login") {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      setAuthMessage(error ? error.message : "Login realizado com sucesso.");

      if (data.user) {
        setUserId(data.user.id);
        setUserEmail(data.user.email ?? email);
        await loadRemoteTransactions(supabase);
      }

      return;
    }

    if (authMode === "signup") {
      const { data, error } = await supabase.auth.signUp({ email, password });
      setAuthMessage(error ? error.message : "Cadastro criado. Verifique seu e-mail.");

      if (data.user && data.session) {
        setUserId(data.user.id);
        setUserEmail(data.user.email ?? email);
        await loadRemoteTransactions(supabase);
      }

      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email);
    setAuthMessage(error ? error.message : "Enviamos o link de recuperação.");
  }

  async function handleSignOut() {
    const supabase = createSupabaseBrowserClient();
    await supabase?.auth.signOut();
    setUserId(null);
    setUserEmail(null);
    setTransactions(getStoredTransactions());
    setAuthMessage("Você saiu da conta. Os dados locais de demonstração continuam disponíveis.");
  }

  async function handleAddTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const amount = parseMoneyInput(form.amount);

    if (!form.title.trim()) {
      setAuthMessage("Informe um título para salvar a transação.");
      return;
    }

    if (Number.isNaN(amount) || amount <= 0) {
      setAuthMessage("Informe um valor válido. Use exemplos como 25,90 ou 120.");
      return;
    }

    const transaction: Transaction = {
      id: crypto.randomUUID(),
      title: form.title.trim(),
      amount,
      category: form.category,
      type: form.type,
      date: form.date,
      notes: form.notes.trim()
    };

    const supabase = createSupabaseBrowserClient();

    if (supabase && userId) {
      setIsSyncing(true);

      const { data, error } = await supabase
        .from("transactions")
        .insert({
          user_id: userId,
          title: transaction.title,
          amount: transaction.amount,
          category: transaction.category,
          type: transaction.type,
          date: transaction.date,
          notes: transaction.notes || null
        })
        .select(transactionFields)
        .single();

      setIsSyncing(false);

      if (error) {
        setAuthMessage(`Não foi possível salvar no Supabase: ${error.message}`);
        return;
      }

      setTransactions((current) => [mapSupabaseTransaction(data as SupabaseTransactionRow), ...current]);
      setAuthMessage("Transação salva no Supabase.");
      setForm({ ...emptyForm, type: form.type, date: today });
      return;
    }

    setTransactions((current) => [transaction, ...current]);
    setAuthMessage(
      isSupabaseConfigured
        ? "Transação salva apenas neste navegador. Entre na conta para sincronizar com o Supabase."
        : "Transação salva no modo demonstração."
    );
    setForm({ ...emptyForm, type: form.type, date: today });
  }

  async function handleDeleteTransaction(transaction: Transaction) {
    const supabase = createSupabaseBrowserClient();

    if (supabase && userId) {
      setIsSyncing(true);
      const { error } = await supabase.from("transactions").delete().eq("id", transaction.id);
      setIsSyncing(false);

      if (error) {
        setAuthMessage(`Não foi possível apagar no Supabase: ${error.message}`);
        return;
      }
    }

    setTransactions((current) => current.filter((item) => item.id !== transaction.id));
  }

  async function refreshInsight() {
    setAi((current) => ({ ...current, source: "loading" }));

    try {
      const response = await fetch("/api/ai-summary", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ transactions })
      });
      const data = (await response.json()) as Partial<AiState>;

      setAi({
        source: data.source === "openai" ? "openai" : "local",
        summary: data.summary ?? buildLocalInsight(transactions, metrics),
        actions:
          data.actions?.length
            ? data.actions
            : [
                "Conferir despesas acima do padrão.",
                "Comparar vendas por categoria.",
                "Guardar parte do lucro em reserva."
              ]
      });
    } catch {
      setAi({
        source: "local",
        summary: buildLocalInsight(transactions, metrics),
        actions: [
          "Registrar toda venda e despesa no mesmo dia.",
          "Separar os gastos fixos dos gastos variáveis.",
          "Reservar uma parte do lucro para compras de estoque."
        ]
      });
    }
  }

  return (
    <main className="min-h-screen px-4 py-4 text-ink sm:px-6 lg:px-8">
      <div className="mx-auto grid w-full max-w-7xl gap-4 lg:grid-cols-[280px_1fr]">
        <aside className="rounded-[8px] border border-white/70 bg-white/82 p-5 shadow-panel backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[8px] bg-ink text-white">
              <Store size={22} aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-mint">Micro SaaS</p>
              <h1 className="text-2xl font-black tracking-normal">FluxoAI</h1>
            </div>
          </div>

          <nav className="mt-8 grid gap-2" aria-label="Navegação principal">
            {[
              ["Dashboard", Wallet],
              ["Transações", ReceiptText],
              ["IA financeira", BrainCircuit],
              ["Segurança", ShieldCheck]
            ].map(([label, Icon]) => (
              <a
                key={String(label)}
                href={String(label) === "Dashboard" ? "#dashboard" : `#${String(label).toLowerCase().replace("ç", "c").replace("ã", "a").replace(" ", "-")}`}
                className="flex h-11 items-center gap-3 rounded-[8px] px-3 text-sm font-bold text-ink/76 transition hover:bg-leaf hover:text-ink"
              >
                <Icon size={18} aria-hidden="true" />
                {String(label)}
              </a>
            ))}
          </nav>

          <section id="seguranca" className="mt-8 rounded-[8px] border border-ink/10 bg-cream p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} className="text-mint" aria-hidden="true" />
              <h2 className="text-sm font-black">Acesso</h2>
            </div>

            <div className="mt-4 grid grid-cols-3 rounded-[8px] bg-white p-1 text-xs font-bold">
              {[
                ["login", "Login", LogIn],
                ["signup", "Cadastro", UserPlus],
                ["reset", "Senha", KeyRound]
              ].map(([mode, label, Icon]) => (
                <button
                  key={String(mode)}
                  type="button"
                  onClick={() => setAuthMode(mode as AuthMode)}
                  aria-label={String(label)}
                  className={clsx(
                    "flex h-9 items-center justify-center gap-1 rounded-[7px] transition",
                    authMode === mode ? "bg-ink text-white" : "text-ink/62 hover:bg-leaf"
                  )}
                  title={String(label)}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span className="hidden sm:inline lg:hidden xl:inline">{String(label)}</span>
                </button>
              ))}
            </div>

            {userId ? (
              <div className="mt-4 grid gap-3 rounded-[8px] bg-white p-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-mint">Conta conectada</p>
                  <p className="mt-1 truncate text-sm font-black text-ink">{userEmail}</p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex h-10 items-center justify-center gap-2 rounded-[8px] border border-ink/12 px-3 text-sm font-black text-ink transition hover:border-coral hover:bg-red-50 hover:text-coral"
                >
                  <LogOut size={16} aria-hidden="true" />
                  Sair
                </button>
              </div>
            ) : (
              <form className="mt-4 grid gap-3" onSubmit={handleAuth}>
                <label className="grid gap-1 text-xs font-bold text-ink/70">
                  E-mail
                  <input
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    type="email"
                    placeholder="seu@email.com"
                    className="h-11 rounded-[8px] border border-ink/12 bg-white px-3 text-sm font-semibold text-ink outline-none transition focus:border-mint focus:ring-4 focus:ring-leaf"
                  />
                </label>

                {authMode !== "reset" && (
                  <label className="grid gap-1 text-xs font-bold text-ink/70">
                    Senha
                    <input
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      type="password"
                      placeholder="mínimo 6 caracteres"
                      className="h-11 rounded-[8px] border border-ink/12 bg-white px-3 text-sm font-semibold text-ink outline-none transition focus:border-mint focus:ring-4 focus:ring-leaf"
                    />
                  </label>
                )}

                <button
                  type="submit"
                  className="flex h-11 items-center justify-center gap-2 rounded-[8px] bg-mint px-4 text-sm font-black text-white shadow-sm transition hover:bg-ink"
                >
                  {authMode === "login" && <LogIn size={17} aria-hidden="true" />}
                  {authMode === "signup" && <UserPlus size={17} aria-hidden="true" />}
                  {authMode === "reset" && <KeyRound size={17} aria-hidden="true" />}
                  {authMode === "login" ? "Entrar" : authMode === "signup" ? "Criar conta" : "Recuperar"}
                </button>
              </form>
            )}

            <p className="mt-3 text-xs font-semibold leading-relaxed text-ink/64">{authMessage}</p>
          </section>
        </aside>

        <section className="grid gap-4">
          <header className="rounded-[8px] border border-white/70 bg-white/82 p-5 shadow-panel backdrop-blur">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm font-bold text-mint">Painel de maio</p>
                <h2 className="mt-1 text-3xl font-black tracking-normal sm:text-4xl">
                  Caixa simples para comércio local
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-[8px] border border-ink/10 bg-leaf px-3 py-2 text-xs font-black text-ink">
                  {isSupabaseConfigured ? (userId ? "Supabase sincronizado" : "Supabase conectado") : "Demo local"}
                </span>
                <button
                  type="button"
                  onClick={refreshInsight}
                  className="flex h-10 items-center gap-2 rounded-[8px] bg-ink px-3 text-sm font-black text-white transition hover:bg-mint"
                  title="Atualizar análise"
                >
                  <RefreshCw size={16} aria-hidden="true" />
                  Atualizar IA
                </button>
              </div>
            </div>
          </header>

          <section id="dashboard" className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              icon={ArrowUpRight}
              label="Ganhos do mês"
              value={currency(metrics.monthlyIncome)}
              tone="mint"
              detail="+18% sobre a média"
            />
            <MetricCard
              icon={ArrowDownLeft}
              label="Despesas"
              value={currency(metrics.monthlyExpenses)}
              tone="coral"
              detail={`${Math.round(metrics.expenseRatio * 100)}% das entradas`}
            />
            <MetricCard
              icon={TrendingUp}
              label="Lucro líquido"
              value={currency(metrics.netProfit)}
              tone="blue"
              detail="Resultado operacional"
            />
            <MetricCard
              icon={CalendarDays}
              label="Caixa previsto"
              value={currency(metrics.projectedCashFlow)}
              tone="ink"
              detail="Projeção curta"
            />
          </section>

          <section className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
            <div className="rounded-[8px] border border-white/70 bg-white/88 p-5 shadow-panel backdrop-blur">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-mint">Entradas e saídas</p>
                  <h2 className="text-xl font-black">Fluxo de caixa diário</h2>
                </div>
                <div className="flex gap-3 text-xs font-bold text-ink/62">
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-mint" />
                    Ganhos
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-coral" />
                    Despesas
                  </span>
                </div>
              </div>

              <CashFlowChart series={series} />
            </div>

            <section
              id="ia-financeira"
              className="rounded-[8px] border border-white/70 bg-ink p-5 text-white shadow-panel"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-[8px] bg-white/12">
                    <BrainCircuit size={21} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-leaf">IA financeira</p>
                    <h2 className="text-xl font-black">Resumo inteligente</h2>
                  </div>
                </div>
                {ai.source === "loading" ? (
                  <RefreshCw className="animate-spin text-leaf" size={20} aria-hidden="true" />
                ) : (
                  <Sparkles className="text-leaf" size={20} aria-hidden="true" />
                )}
              </div>

              <p className="mt-5 text-sm font-semibold leading-7 text-white/84">{ai.summary}</p>

              <div className="mt-5 grid gap-3">
                {ai.actions.map((action) => (
                  <div key={action} className="flex gap-3 rounded-[8px] bg-white/8 p-3">
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-leaf" aria-hidden="true" />
                    <p className="text-sm font-semibold leading-6 text-white/82">{action}</p>
                  </div>
                ))}
              </div>
            </section>
          </section>

          <section id="transacoes" className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
            <div className="rounded-[8px] border border-white/70 bg-white/88 p-5 shadow-panel backdrop-blur">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-[8px] bg-leaf text-mint">
                  <Plus size={21} aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-bold text-mint">Novo lançamento</p>
                  <h2 className="text-xl font-black">Cadastrar transação</h2>
                </div>
              </div>

              <form className="mt-5 grid gap-4" onSubmit={handleAddTransaction}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-1 text-xs font-bold text-ink/70 sm:col-span-2">
                    Título
                    <input
                      value={form.title}
                      onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                      placeholder="Ex: venda no balcão"
                      className="h-11 rounded-[8px] border border-ink/12 bg-white px-3 text-sm font-semibold outline-none transition focus:border-mint focus:ring-4 focus:ring-leaf"
                    />
                  </label>

                  <label className="grid gap-1 text-xs font-bold text-ink/70">
                    Valor
                    <input
                      value={form.amount}
                      onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
                      inputMode="decimal"
                      placeholder="0,00"
                      className="h-11 rounded-[8px] border border-ink/12 bg-white px-3 text-sm font-semibold outline-none transition focus:border-mint focus:ring-4 focus:ring-leaf"
                    />
                  </label>

                  <label className="grid gap-1 text-xs font-bold text-ink/70">
                    Data
                    <input
                      value={form.date}
                      onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))}
                      type="date"
                      className="h-11 rounded-[8px] border border-ink/12 bg-white px-3 text-sm font-semibold outline-none transition focus:border-mint focus:ring-4 focus:ring-leaf"
                    />
                  </label>

                  <label className="grid gap-1 text-xs font-bold text-ink/70">
                    Categoria
                    <select
                      value={form.category}
                      onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
                      className="h-11 rounded-[8px] border border-ink/12 bg-white px-3 text-sm font-semibold outline-none transition focus:border-mint focus:ring-4 focus:ring-leaf"
                    >
                      {categories.map((category) => (
                        <option key={category}>{category}</option>
                      ))}
                    </select>
                  </label>

                  <div className="grid gap-1 text-xs font-bold text-ink/70">
                    Tipo
                    <div className="grid h-11 grid-cols-2 rounded-[8px] border border-ink/12 bg-white p-1">
                      {[
                        ["income", "Ganho", ArrowUpRight],
                        ["expense", "Despesa", ArrowDownLeft]
                      ].map(([type, label, Icon]) => (
                        <button
                          key={String(type)}
                          type="button"
                          onClick={() => setForm((current) => ({ ...current, type: type as TransactionType }))}
                          className={clsx(
                            "flex items-center justify-center gap-1 rounded-[7px] text-xs font-black transition",
                            form.type === type
                              ? type === "income"
                                ? "bg-mint text-white"
                                : "bg-coral text-white"
                              : "text-ink/64 hover:bg-leaf"
                          )}
                        >
                          <Icon size={14} aria-hidden="true" />
                          {String(label)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="grid gap-1 text-xs font-bold text-ink/70 sm:col-span-2">
                    Observações
                    <textarea
                      value={form.notes}
                      onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                      rows={3}
                      placeholder="Detalhes úteis para lembrar depois"
                      className="resize-none rounded-[8px] border border-ink/12 bg-white px-3 py-3 text-sm font-semibold outline-none transition focus:border-mint focus:ring-4 focus:ring-leaf"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  className="flex h-12 items-center justify-center gap-2 rounded-[8px] bg-mint px-4 text-sm font-black text-white shadow-sm transition hover:bg-ink"
                >
                  <Plus size={18} aria-hidden="true" />
                  {isSyncing && userId ? "Salvando..." : "Salvar transação"}
                </button>
              </form>
            </div>

            <div className="rounded-[8px] border border-white/70 bg-white/88 p-5 shadow-panel backdrop-blur">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-mint">Histórico</p>
                  <h2 className="text-xl font-black">Últimas transações</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="flex h-9 items-center gap-2 rounded-[8px] border border-ink/10 px-3 text-xs font-black text-ink/70">
                    <ReceiptText size={15} aria-hidden="true" />
                    {transactions.length} lançamentos
                  </span>
                  <span className="flex h-9 items-center rounded-[8px] border border-ink/10 px-3 text-xs font-black text-ink/70">
                    {isSyncing ? "Sincronizando..." : userId ? "Banco Supabase" : "Navegador local"}
                  </span>
                </div>
              </div>

              <div className="mt-5 grid gap-3">
                {transactions.length > 0 ? (
                  transactions.map((transaction) => (
                    <TransactionRow
                      key={transaction.id}
                      transaction={transaction}
                      onDelete={() => void handleDeleteTransaction(transaction)}
                    />
                  ))
                ) : (
                  <div className="rounded-[8px] border border-dashed border-ink/18 bg-white px-4 py-8 text-center">
                    <p className="text-sm font-black text-ink">Nenhum lançamento ainda</p>
                    <p className="mt-1 text-xs font-semibold text-ink/54">
                      Cadastre uma venda ou despesa para começar o fluxo de caixa.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  detail,
  tone
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
  detail: string;
  tone: "mint" | "coral" | "blue" | "ink";
}) {
  const tones = {
    mint: "bg-leaf text-mint",
    coral: "bg-red-50 text-coral",
    blue: "bg-blue-50 text-blue",
    ink: "bg-ink text-white"
  };

  return (
    <article className="rounded-[8px] border border-white/70 bg-white/88 p-5 shadow-panel backdrop-blur">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-ink/58">{label}</p>
          <strong className="mt-2 block text-2xl font-black tracking-normal text-ink">{value}</strong>
        </div>
        <div className={clsx("grid h-10 w-10 shrink-0 place-items-center rounded-[8px]", tones[tone])}>
          <Icon size={20} aria-hidden="true" />
        </div>
      </div>
      <p className="mt-4 text-xs font-black text-ink/56">{detail}</p>
    </article>
  );
}

function CashFlowChart({
  series
}: {
  series: Array<{ date: string; income: number; expense: number }>;
}) {
  const maxValue = Math.max(
    1,
    ...series.flatMap((entry) => [entry.income, entry.expense])
  );

  return (
    <div className="mt-6 grid min-h-[300px] gap-4">
      {series.map((entry) => (
        <div key={entry.date} className="grid grid-cols-[48px_1fr] items-center gap-3">
          <span className="text-xs font-black text-ink/56">{entry.date}</span>
          <div className="grid gap-2">
            <ChartBar value={entry.income} maxValue={maxValue} barClass="bg-mint" trackClass="bg-leaf" />
            <ChartBar value={entry.expense} maxValue={maxValue} barClass="bg-coral" trackClass="bg-red-50" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ChartBar({
  value,
  maxValue,
  barClass,
  trackClass
}: {
  value: number;
  maxValue: number;
  barClass: string;
  trackClass: string;
}) {
  const percentage = (value / maxValue) * 100;
  const width = value > 0 ? Math.max(8, percentage) : 0;
  const labelInside = percentage >= 28;

  return (
    <div className={clsx("relative h-7 rounded-[8px]", trackClass)}>
      <div
        className={clsx("absolute left-0 top-0 h-7 rounded-[8px]", barClass)}
        style={{ width: `${width}%` }}
      >
        {value > 0 && labelInside && (
          <span className="absolute right-2 top-1/2 max-w-[88px] -translate-y-1/2 truncate text-[11px] font-black text-white">
            {currency(value)}
          </span>
        )}
      </div>
      {value > 0 && !labelInside && (
        <span
          className="absolute top-1/2 max-w-[88px] -translate-y-1/2 translate-x-2 truncate text-[11px] font-black text-ink/72"
          style={{ left: `${width}%` }}
        >
          {currency(value)}
        </span>
      )}
    </div>
  );
}

function TransactionRow({
  transaction,
  onDelete
}: {
  transaction: Transaction;
  onDelete: () => void;
}) {
  const isIncome = transaction.type === "income";

  return (
    <article className="grid gap-3 rounded-[8px] border border-ink/8 bg-white px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="flex min-w-0 gap-3">
        <div
          className={clsx(
            "grid h-10 w-10 shrink-0 place-items-center rounded-[8px]",
            isIncome ? "bg-leaf text-mint" : "bg-red-50 text-coral"
          )}
        >
          {isIncome ? <ArrowUpRight size={19} aria-hidden="true" /> : <ArrowDownLeft size={19} aria-hidden="true" />}
        </div>
        <div className="min-w-0">
          <h3 className="truncate text-sm font-black text-ink">{transaction.title}</h3>
          <p className="mt-1 truncate text-xs font-bold text-ink/54">
            {transaction.category} · {new Date(`${transaction.date}T12:00:00`).toLocaleDateString("pt-BR")}
          </p>
          {transaction.notes && <p className="mt-1 line-clamp-1 text-xs font-semibold text-ink/48">{transaction.notes}</p>}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <strong className={clsx("text-sm font-black", isIncome ? "text-mint" : "text-coral")}>
          {isIncome ? "+" : "-"}
          {currency(transaction.amount)}
        </strong>
        <button
          type="button"
          onClick={onDelete}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-[8px] border border-ink/10 text-ink/56 transition hover:border-coral hover:bg-red-50 hover:text-coral"
          title="Excluir transação"
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
