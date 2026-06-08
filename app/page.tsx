"use client";

import {
  ArrowDownUp,
  Banknote,
  CalendarDays,
  Check,
  ChevronLeft,
  CreditCard,
  Database,
  Download,
  Droplets,
  FileSpreadsheet,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  UsersRound
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type Customer = {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  rate: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

type MonthlyRecord = {
  id: string;
  customer_id: string;
  month: string;
  litres: number;
  rate: number;
  created_at: string;
  updated_at: string;
};

type Payment = {
  id: string;
  customer_id: string;
  payment_date: string;
  amount: number;
  note: string | null;
  created_at: string;
};

type Ledger = {
  customers: Customer[];
  records: MonthlyRecord[];
  payments: Payment[];
  ready_customer_ids?: string[];
  ready_month_filter?: string;
};

type Notice = {
  tone: "success" | "error" | "info";
  text: string;
};

type SetupStatus = {
  databaseConfigured: boolean;
  passwordConfigured: boolean;
};

type CustomerSummary = {
  customer: Customer;
  monthLitres: number;
  monthBill: number;
  monthPaid: number;
  totalLitres: number;
  totalBill: number;
  totalPaid: number;
  monthDue: number;
  due: number;
};

type ReportRow = {
  customer: Customer;
  monthlyQuantity: string;
  paidWithDates: string;
  totalPaid: number;
  totalDue: number;
};

type CustomerFilter = "all" | "unpaid" | "paid";
type CustomerSort = "name" | "due-desc" | "due-asc";
type MonthFilter = "all" | string;

const passwordKey = "milk-ledger-password";
const readyCustomerIdsKey = "milk-ledger-ready-customer-ids";
const readyMonthFilterKey = "milk-ledger-ready-month-filter";
const activeTabKey = "milk-ledger-active-tab";

const currency = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  maximumFractionDigits: 0
});

const numberFormat = new Intl.NumberFormat("en-BD", {
  maximumFractionDigits: 2
});

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function monthDate(month: string) {
  return `${month}-01`;
}

function monthLabel(month: MonthFilter) {
  if (month === "all") {
    return "All months";
  }

  const [year, monthIndex] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(new Date(year, monthIndex - 1, 1));
}

function money(value: number) {
  return currency.format(Math.round(value || 0));
}

function toNumber(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

async function apiRequest<T>(path: string, password: string, init?: RequestInit) {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      "x-milk-password": password,
      ...(init?.headers ?? {})
    }
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data as T;
}

export default function Home() {
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [password, setPassword] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [records, setRecords] = useState<MonthlyRecord[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<MonthFilter>("all");
  const [customerMonthFilter, setCustomerMonthFilter] = useState<MonthFilter>("all");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [readyCustomerIds, setReadyCustomerIds] = useState<string[]>([]);
  const [readyMonthFilter, setReadyMonthFilter] = useState<MonthFilter>("all");
  const [activeTab, setActiveTab] = useState<"dashboard" | "ready">("dashboard");
  const [query, setQuery] = useState("");
  const [customerFilter, setCustomerFilter] = useState<CustomerFilter>("all");
  const [customerSort, setCustomerSort] = useState<CustomerSort>("name");
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    async function start() {
      const statusResponse = await fetch("/api/status");
      const setupStatus = (await statusResponse.json()) as SetupStatus;
      setStatus(setupStatus);

      const savedPassword = window.localStorage.getItem(passwordKey) ?? "";
      const savedReadyCustomerIds = window.localStorage.getItem(readyCustomerIdsKey);
      const savedReadyMonthFilter = window.localStorage.getItem(readyMonthFilterKey);
      const savedActiveTab = window.localStorage.getItem(activeTabKey);
      let localReadyCustomerIds: string[] = [];
      let localReadyMonthFilter = savedReadyMonthFilter || "all";

      if (savedReadyCustomerIds) {
        try {
          const parsed = JSON.parse(savedReadyCustomerIds) as unknown;
          if (Array.isArray(parsed) && parsed.every((item) => typeof item === "string")) {
            localReadyCustomerIds = parsed;
            setReadyCustomerIds(parsed);
            setSelectedCustomerIds(parsed);
          }
        } catch {
          window.localStorage.removeItem(readyCustomerIdsKey);
        }
      }

      if (savedReadyMonthFilter) {
        setReadyMonthFilter(savedReadyMonthFilter);
      }

      if (savedActiveTab === "ready" || savedActiveTab === "dashboard") {
        setActiveTab(savedActiveTab);
      }

      if (setupStatus.databaseConfigured && setupStatus.passwordConfigured && savedPassword) {
        setPassword(savedPassword);
        await loadLedger(savedPassword, localReadyCustomerIds, localReadyMonthFilter);
      } else {
        setLoading(false);
      }
    }

    void start();
  }, []);

  useEffect(() => {
    window.localStorage.setItem(readyCustomerIdsKey, JSON.stringify(readyCustomerIds));
  }, [readyCustomerIds]);

  useEffect(() => {
    window.localStorage.setItem(readyMonthFilterKey, readyMonthFilter);
  }, [readyMonthFilter]);

  useEffect(() => {
    window.localStorage.setItem(activeTabKey, activeTab);
  }, [activeTab]);

  const summaries = useMemo(
    () => buildSummaries(customers, records, payments, selectedMonth),
    [customers, records, payments, selectedMonth]
  );

  const customerSummaries = useMemo(
    () => buildSummaries(customers, records, payments, customerMonthFilter),
    [customers, records, payments, customerMonthFilter]
  );

  const monthOptions = useMemo(() => {
    const months = new Set<string>();
    records.forEach((record) => months.add(record.month.slice(0, 7)));
    payments.forEach((payment) => months.add(payment.payment_date.slice(0, 7)));
    return Array.from(months).sort((a, b) => b.localeCompare(a));
  }, [records, payments]);

  const filteredSummaries = useMemo(() => {
    const filtered = customerSummaries
      .filter(({ customer }) => {
        const text = `${customer.name} ${customer.phone ?? ""} ${customer.address ?? ""}`.toLowerCase();
        return text.includes(query.toLowerCase());
      })
      .filter((row) => {
        if (customerFilter === "unpaid") {
          return row.monthDue > 0;
        }

        if (customerFilter === "paid") {
          return row.monthBill > 0 && row.monthDue <= 0;
        }

        return true;
      });

    return sortCustomerSummaries(filtered, customerSort);
  }, [customerSummaries, customerFilter, customerSort, query]);

  const reportRows = useMemo(
    () => buildReportRows(readyCustomerIds, customers, records, payments, readyMonthFilter),
    [readyCustomerIds, customers, records, payments, readyMonthFilter]
  );

  const totals = useMemo(() => {
    return summaries.reduce(
      (acc, item) => {
        acc.monthLitres += item.monthLitres;
        acc.monthBill += item.monthBill;
        acc.monthPaid += item.monthPaid;
        acc.monthDue += item.monthDue;
        acc.totalDue += item.due;
        return acc;
      },
      { monthLitres: 0, monthBill: 0, monthPaid: 0, monthDue: 0, totalDue: 0 }
    );
  }, [summaries]);

  const selectedCustomer = customers.find((customer) => customer.id === selectedCustomerId) ?? null;
  const visibleCustomerIds = filteredSummaries.map((row) => row.customer.id);
  const allVisibleSelected = visibleCustomerIds.length > 0 && visibleCustomerIds.every((id) => selectedCustomerIds.includes(id));

  async function loadLedger(activePassword = password, localReadyCustomerIds: string[] = [], localReadyMonthFilter: MonthFilter = "all") {
    try {
      setLoading(true);
      const ledger = await apiRequest<Ledger>("/api/ledger", activePassword);
      let readyCustomerIds = ledger.ready_customer_ids ?? [];
      let readyMonthFilter = ledger.ready_month_filter ?? "all";

      if (readyCustomerIds.length === 0 && localReadyCustomerIds.length > 0) {
        const migratedReady = await apiRequest<{
          ready_customer_ids: string[];
          ready_month_filter: string;
        }>("/api/ready", activePassword, {
          method: "POST",
          body: JSON.stringify({
            customerIds: localReadyCustomerIds,
            monthFilter: localReadyMonthFilter
          })
        });
        readyCustomerIds = migratedReady.ready_customer_ids;
        readyMonthFilter = migratedReady.ready_month_filter;
      }

      setCustomers(ledger.customers);
      setRecords(ledger.records);
      setPayments(ledger.payments);
      setReadyCustomerIds(readyCustomerIds);
      setSelectedCustomerIds(readyCustomerIds);
      setReadyMonthFilter(readyMonthFilter);
      setUnlocked(true);
      setLoading(false);
    } catch (error) {
      setLoading(false);
      setUnlocked(false);
      window.localStorage.removeItem(passwordKey);
      showNotice("error", error instanceof Error ? error.message : "Could not load ledger.");
    }
  }

  async function unlock(nextPassword: string) {
    setPassword(nextPassword);
    window.localStorage.setItem(passwordKey, nextPassword);
    await loadLedger(nextPassword);
  }

  function lock() {
    setUnlocked(false);
    setPassword("");
    window.localStorage.removeItem(passwordKey);
  }

  function showNotice(tone: Notice["tone"], text: string) {
    setNotice({ tone, text });
    window.setTimeout(() => setNotice(null), 3800);
  }

  function toggleCustomerSelection(customerId: string) {
    setSelectedCustomerIds((current) =>
      current.includes(customerId) ? current.filter((id) => id !== customerId) : [...current, customerId]
    );
  }

  function toggleVisibleSelection() {
    setSelectedCustomerIds((current) => {
      if (allVisibleSelected) {
        return current.filter((id) => !visibleCustomerIds.includes(id));
      }

      return Array.from(new Set([...current, ...visibleCustomerIds]));
    });
  }

  async function sendSelectedToReady() {
    if (selectedCustomerIds.length === 0) {
      showNotice("error", "Select at least one customer for the Ready report.");
      return;
    }

    try {
      const ready = await apiRequest<{
        added: number;
        ready_customer_ids: string[];
        ready_month_filter: string;
      }>("/api/ready", password, {
        method: "POST",
        body: JSON.stringify({
          customerIds: selectedCustomerIds,
          monthFilter: customerMonthFilter
        })
      });

      setReadyCustomerIds(ready.ready_customer_ids);
      setReadyMonthFilter(ready.ready_month_filter);
      setActiveTab("ready");
      showNotice(
        "success",
        ready.added > 0
          ? `${ready.added} new customer${ready.added === 1 ? "" : "s"} added to Ready.`
          : "Selected customers are already in Ready."
      );
    } catch (error) {
      showNotice("error", error instanceof Error ? error.message : "Could not update Ready report.");
    }
  }

  if (loading && !unlocked) {
    return <Splash />;
  }

  if (!status?.databaseConfigured || !status?.passwordConfigured) {
    return <SetupScreen status={status} />;
  }

  if (!unlocked) {
    return <AuthScreen onUnlock={unlock} notice={notice} />;
  }

  return (
    <main className="appShell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brandMark">
            <Droplets size={22} />
          </span>
          <div>
            <strong>Milk Ledger</strong>
            <small>Online milk dashboard</small>
          </div>
        </div>

        <nav className="navList">
          <button className={activeTab === "dashboard" ? "navItem active" : "navItem"} onClick={() => setActiveTab("dashboard")}>
            <Database size={18} />
            Dashboard
          </button>
          <button className={activeTab === "ready" ? "navItem active" : "navItem"} onClick={() => setActiveTab("ready")}>
            <FileSpreadsheet size={18} />
            Ready
          </button>
          <button className="navItem" onClick={() => document.getElementById("quick-entry")?.scrollIntoView({ behavior: "smooth" })}>
            <Plus size={18} />
            Entry
          </button>
        </nav>

        <button className="ghostButton sidebarLogout" onClick={lock}>
          <LogOut size={18} />
          Lock
        </button>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Business control room</p>
            <h1>Milk delivery dashboard</h1>
          </div>
          <div className="topbarActions">
            <label className="monthPicker">
              <CalendarDays size={18} />
              <select value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)}>
                <option value="all">All months</option>
                {monthOptions.map((month) => (
                  <option key={month} value={month}>
                    {monthLabel(month)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>

        {notice && <div className={`notice ${notice.tone}`}>{notice.text}</div>}

        {activeTab === "dashboard" ? (
          <>
            <StatsGrid totals={totals} customers={customers.length} selectedMonth={selectedMonth} />
            <QuickEntryTools
              password={password}
              customers={customers}
              selectedMonth={selectedMonth}
              onRefresh={() => loadLedger(password)}
              onNotice={showNotice}
            />
            <section className="panel dashboardPanel">
              <div className="panelHeader customerPanelHeader">
                <div>
                  <h2>All customers</h2>
                  <p>Select customers for Ready, filter by month and paid status, or click a name to open details.</p>
                </div>
                <div className="customerFilters">
                  <label className="monthPicker">
                    <CalendarDays size={18} />
                    <select value={customerMonthFilter} onChange={(event) => setCustomerMonthFilter(event.target.value)}>
                      <option value="all">All months</option>
                      {monthOptions.map((month) => (
                        <option key={month} value={month}>
                          {monthLabel(month)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="statusSwitch" aria-label="Customer payment filter">
                    <button className={customerFilter === "all" ? "active" : ""} onClick={() => setCustomerFilter("all")}>
                      All
                    </button>
                    <button className={customerFilter === "unpaid" ? "active" : ""} onClick={() => setCustomerFilter("unpaid")}>
                      Unpaid
                    </button>
                    <button className={customerFilter === "paid" ? "active" : ""} onClick={() => setCustomerFilter("paid")}>
                      Paid
                    </button>
                  </div>
                  <label className="monthPicker">
                    <ArrowDownUp size={18} />
                    <select value={customerSort} onChange={(event) => setCustomerSort(event.target.value as CustomerSort)}>
                      <option value="name">Name A-Z</option>
                      <option value="due-desc">Total due max</option>
                      <option value="due-asc">Total due min</option>
                    </select>
                  </label>
                  <label className="searchBox">
                    <Search size={18} />
                    <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search customer" />
                  </label>
                  <button className="secondaryButton" onClick={sendSelectedToReady}>
                    <Check size={18} />
                    Send selected to Ready
                  </button>
                </div>
              </div>
              <CustomerTable
                rows={filteredSummaries}
                selectedIds={selectedCustomerIds}
                allVisibleSelected={allVisibleSelected}
                onToggleAll={toggleVisibleSelection}
                onToggleSelect={toggleCustomerSelection}
                onSelect={(id) => setSelectedCustomerId(id)}
              />
            </section>
          </>
        ) : (
          <ReadyReport
            rows={reportRows}
            selectedMonth={readyMonthFilter}
            onBack={() => setActiveTab("dashboard")}
            onDownload={() => downloadReadyReport(reportRows, readyMonthFilter)}
          />
        )}

        {selectedCustomer && (
          <CustomerModal
            password={password}
            customer={selectedCustomer}
            records={records.filter((record) => record.customer_id === selectedCustomer.id)}
            payments={payments.filter((payment) => payment.customer_id === selectedCustomer.id)}
            onClose={() => setSelectedCustomerId(null)}
            onDeleted={() => {
              setSelectedCustomerId(null);
              setSelectedCustomerIds((current) => current.filter((id) => id !== selectedCustomer.id));
              setReadyCustomerIds((current) => current.filter((id) => id !== selectedCustomer.id));
              void loadLedger(password);
            }}
            onRefresh={() => loadLedger(password)}
            onNotice={showNotice}
          />
        )}
      </section>
    </main>
  );
}

function buildSummaries(customers: Customer[], records: MonthlyRecord[], payments: Payment[], selectedMonth: MonthFilter) {
  return customers
    .map((customer): CustomerSummary => {
      const customerRecords = records.filter((record) => record.customer_id === customer.id);
      const customerPayments = payments.filter((payment) => payment.customer_id === customer.id);
      const monthRecords =
        selectedMonth === "all" ? customerRecords : customerRecords.filter((record) => record.month.startsWith(selectedMonth));
      const monthPayments =
        selectedMonth === "all" ? customerPayments : customerPayments.filter((payment) => payment.payment_date.startsWith(selectedMonth));
      const totalBill = customerRecords.reduce((sum, record) => sum + Number(record.litres) * Number(record.rate), 0);
      const totalPaid = customerPayments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      const monthBill = monthRecords.reduce((sum, record) => sum + Number(record.litres) * Number(record.rate), 0);
      const monthPaid = monthPayments.reduce((sum, payment) => sum + Number(payment.amount), 0);

      return {
        customer,
        monthLitres: monthRecords.reduce((sum, record) => sum + Number(record.litres), 0),
        monthBill,
        monthPaid,
        totalLitres: customerRecords.reduce((sum, record) => sum + Number(record.litres), 0),
        totalBill,
        totalPaid,
        monthDue: monthBill - monthPaid,
        due: totalBill - totalPaid
      };
    })
    .sort((a, b) => b.monthDue - a.monthDue || b.due - a.due);
}

function sortCustomerSummaries(rows: CustomerSummary[], sort: CustomerSort) {
  return rows.slice().sort((a, b) => {
    const nameOrder = a.customer.name.localeCompare(b.customer.name, undefined, { sensitivity: "base" });

    if (sort === "due-desc") {
      return b.due - a.due || nameOrder;
    }

    if (sort === "due-asc") {
      return a.due - b.due || nameOrder;
    }

    return nameOrder;
  });
}

function buildReportRows(
  customerIds: string[],
  customers: Customer[],
  records: MonthlyRecord[],
  payments: Payment[],
  selectedMonth: MonthFilter
): ReportRow[] {
  return customerIds
    .map((customerId) => {
      const customer = customers.find((item) => item.id === customerId);
      if (!customer) {
        return null;
      }

      const customerRecords = records.filter((record) => record.customer_id === customer.id);
      const customerPayments = payments.filter((payment) => payment.customer_id === customer.id);
      const filteredRecords =
        selectedMonth === "all" ? customerRecords : customerRecords.filter((record) => record.month.startsWith(selectedMonth));
      const filteredPayments =
        selectedMonth === "all" ? customerPayments : customerPayments.filter((payment) => payment.payment_date.startsWith(selectedMonth));

      const monthlyQuantity = filteredRecords.length
        ? filteredRecords
            .slice()
            .sort((a, b) => a.month.localeCompare(b.month))
            .map((record) => `${monthLabel(record.month.slice(0, 7))}: ${numberFormat.format(record.litres)} L`)
            .join("; ")
        : "No milk recorded";

      const paidWithDates = filteredPayments.length
        ? filteredPayments
            .slice()
            .sort((a, b) => a.payment_date.localeCompare(b.payment_date))
            .map((payment) => `${payment.payment_date}: ${money(payment.amount)}`)
            .join("; ")
        : "No payment";

      const totalBill = filteredRecords.reduce((sum, record) => sum + Number(record.litres) * Number(record.rate), 0);
      const totalPaid = filteredPayments.reduce((sum, payment) => sum + Number(payment.amount), 0);

      return {
        customer,
        monthlyQuantity,
        paidWithDates,
        totalPaid,
        totalDue: totalBill - totalPaid
      };
    })
    .filter((row): row is ReportRow => Boolean(row));
}

function Splash() {
  return (
    <main className="centerScreen">
      <div className="loader" />
      <p>Opening your milk ledger...</p>
    </main>
  );
}

function SetupScreen({ status }: { status: SetupStatus | null }) {
  return (
    <main className="setupScreen">
      <section className="setupCard">
        <span className="brandMark large">
          <Database size={28} />
        </span>
        <h1>Connect Supabase before using the dashboard</h1>
        <p>
          Add your Supabase pooled connection string as <code>DATABASE_URL</code> and set <code>MILK_APP_PASSWORD</code> in{" "}
          <code>.env.local</code>. Then run <code>npx prisma db push</code> to create the tables.
        </p>
        {status && (
          <p>
            Database: <strong>{status.databaseConfigured ? "connected" : "missing"}</strong>. Password:{" "}
            <strong>{status.passwordConfigured ? "set" : "missing"}</strong>.
          </p>
        )}
      </section>
    </main>
  );
}

function AuthScreen({
  onUnlock,
  notice
}: {
  onUnlock: (password: string) => void;
  notice: Notice | null;
}) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    await onUnlock(password);
    setBusy(false);
  }

  return (
    <main className="authScreen">
      <section className="authHero">
        <span className="brandMark large">
          <Droplets size={30} />
        </span>
        <h1>Milk Ledger</h1>
        <p>Track milk quantity, customer rates, payments, and dues from any device with online storage.</p>
      </section>
      <section className="authPanel">
        {notice && <div className={`notice ${notice.tone}`}>{notice.text}</div>}
        <div className="modeSwitch">
          <button className="active">Dashboard password</button>
        </div>
        <label>
          Password
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && password) {
                void submit();
              }
            }}
            type="password"
            placeholder="Enter your private dashboard password"
          />
        </label>
        <button className="primaryButton" disabled={busy || !password} onClick={submit}>
          <Check size={18} />
          {busy ? "Checking" : "Open dashboard"}
        </button>
      </section>
    </main>
  );
}

function StatsGrid({
  totals,
  customers,
  selectedMonth
}: {
  totals: { monthLitres: number; monthBill: number; monthPaid: number; monthDue: number; totalDue: number };
  customers: number;
  selectedMonth: MonthFilter;
}) {
  const labelPrefix = selectedMonth === "all" ? "All months" : monthLabel(selectedMonth);

  return (
    <section className="statsGrid">
      <StatCard icon={<UsersRound size={22} />} label="Customers" value={String(customers)} />
      <StatCard icon={<Droplets size={22} />} label={`${labelPrefix} milk`} value={`${numberFormat.format(totals.monthLitres)} L`} />
      <StatCard icon={<Banknote size={22} />} label={`${labelPrefix} bill`} value={money(totals.monthBill)} />
      <StatCard icon={<CreditCard size={22} />} label={`${labelPrefix} due`} value={money(totals.monthDue)} warning />
    </section>
  );
}

function StatCard({
  icon,
  label,
  value,
  warning
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  warning?: boolean;
}) {
  return (
    <div className={warning ? "statCard warning" : "statCard"}>
      <span>{icon}</span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

function CustomerTable({
  rows,
  selectedIds,
  allVisibleSelected,
  onToggleAll,
  onToggleSelect,
  onSelect
}: {
  rows: CustomerSummary[];
  selectedIds: string[];
  allVisibleSelected: boolean;
  onToggleAll: () => void;
  onToggleSelect: (id: string) => void;
  onSelect: (id: string) => void;
}) {
  if (rows.length === 0) {
    return (
      <div className="emptyState">
        <FileSpreadsheet size={34} />
        <h3>No customers yet</h3>
        <p>Add a monthly milk entry above to create the first customer.</p>
      </div>
    );
  }

  return (
    <div className="tableWrap">
      <table>
        <thead>
          <tr>
            <th className="selectCell">
              <input aria-label="Select visible customers" checked={allVisibleSelected} onChange={onToggleAll} type="checkbox" />
            </th>
            <th>Customer</th>
            <th>Rate</th>
            <th>Milk</th>
            <th>Bill</th>
            <th>Paid</th>
            <th>Due</th>
            <th>Total due</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.customer.id} onClick={() => onSelect(row.customer.id)}>
              <td className="selectCell" data-label="Select" onClick={(event) => event.stopPropagation()}>
                <input
                  aria-label={`Select ${row.customer.name}`}
                  checked={selectedIds.includes(row.customer.id)}
                  onChange={() => onToggleSelect(row.customer.id)}
                  type="checkbox"
                />
              </td>
              <td data-label="Customer">
                <strong>{row.customer.name}</strong>
                <small>{row.customer.phone || row.customer.address || "No contact saved"}</small>
              </td>
              <td data-label="Rate">{money(row.customer.rate)}/L</td>
              <td data-label="Milk">{numberFormat.format(row.monthLitres)} L</td>
              <td data-label="Bill">{money(row.monthBill)}</td>
              <td data-label="Paid">{money(row.monthPaid)}</td>
              <td data-label="Due" className={row.monthDue > 0 ? "dueCell" : "paidCell"}>{money(row.monthDue)}</td>
              <td data-label="Total due" className={row.due > 0 ? "dueCell" : "paidCell"}>{money(row.due)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReadyReport({
  rows,
  selectedMonth,
  onBack,
  onDownload
}: {
  rows: ReportRow[];
  selectedMonth: MonthFilter;
  onBack: () => void;
  onDownload: () => void;
}) {
  const totalPaid = rows.reduce((sum, row) => sum + row.totalPaid, 0);
  const totalDue = rows.reduce((sum, row) => sum + row.totalDue, 0);

  return (
    <section className="panel dashboardPanel readyPanel">
      <div className="panelHeader customerPanelHeader">
        <div>
          <h2>Ready report</h2>
          <p>Report period: {monthLabel(selectedMonth)}. Download is available only from this tab.</p>
        </div>
        <div className="customerFilters">
          <button className="secondaryButton" onClick={onBack}>
            <ChevronLeft size={18} />
            Dashboard
          </button>
          <button className="primaryButton" disabled={rows.length === 0} onClick={onDownload}>
            <Download size={18} />
            Download report
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="emptyState">
          <FileSpreadsheet size={34} />
          <h3>No report data ready</h3>
          <p>Select customers from the dashboard and send them to Ready.</p>
        </div>
      ) : (
        <>
          <div className="readySummary">
            <StatCard icon={<UsersRound size={22} />} label="Selected customers" value={String(rows.length)} />
            <StatCard icon={<CreditCard size={22} />} label="Total paid" value={money(totalPaid)} />
            <StatCard icon={<Banknote size={22} />} label="Total due" value={money(totalDue)} warning />
          </div>
          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Monthly quantity</th>
                  <th>Total paid with dates</th>
                  <th>Total paid</th>
                  <th>Total due</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.customer.id}>
                    <td data-label="Name">
                      <strong>{row.customer.name}</strong>
                      <small>{row.customer.phone || row.customer.address || "No contact saved"}</small>
                    </td>
                    <td data-label="Monthly quantity" className="wrapCell">{row.monthlyQuantity}</td>
                    <td data-label="Paid with dates" className="wrapCell">{row.paidWithDates}</td>
                    <td data-label="Total paid">{money(row.totalPaid)}</td>
                    <td data-label="Total due" className={row.totalDue > 0 ? "dueCell" : "paidCell"}>{money(row.totalDue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function QuickEntryTools({
  password,
  customers,
  selectedMonth,
  onRefresh,
  onNotice
}: {
  password: string;
  customers: Customer[];
  selectedMonth: MonthFilter;
  onRefresh: () => void;
  onNotice: (tone: Notice["tone"], text: string) => void;
}) {
  const entryMonth = selectedMonth === "all" ? currentMonth() : selectedMonth;
  const [entry, setEntry] = useState({ name: "", month: entryMonth, litres: "", rate: "100" });
  const [payment, setPayment] = useState({ name: "", amount: "", date: today(), note: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setEntry((current) => ({ ...current, month: entryMonth }));
  }, [entryMonth]);

  async function saveMilkEntry() {
    const name = entry.name.trim();

    if (!name || !entry.litres) {
      onNotice("error", "Enter customer name and milk quantity.");
      return;
    }

    setBusy(true);
    try {
      await apiRequest("/api/records", password, {
        method: "POST",
        body: JSON.stringify({
              records: [
            {
              name,
              month: monthDate(entry.month),
              litres: toNumber(entry.litres),
              rate: toNumber(entry.rate, 100)
            }
          ]
        })
      });
      setEntry({ name: "", month: entryMonth, litres: "", rate: "100" });
      onRefresh();
      onNotice("success", "Milk entry saved.");
    } catch (error) {
      onNotice("error", error instanceof Error ? error.message : "Could not save milk entry.");
    } finally {
      setBusy(false);
    }
  }

  async function addPayment() {
    const name = payment.name.trim();

    if (!name || !payment.amount) {
      onNotice("error", "Enter customer name and payment amount.");
      return;
    }

    setBusy(true);
    try {
      await apiRequest("/api/payments", password, {
        method: "POST",
        body: JSON.stringify({
          name,
          paymentDate: payment.date,
          amount: toNumber(payment.amount),
          note: payment.note || null
        })
      });
      setPayment({ name: "", amount: "", date: today(), note: "" });
      onRefresh();
      onNotice("success", "Payment added and due reduced.");
    } catch (error) {
      onNotice("error", error instanceof Error ? error.message : "Could not add payment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bulkGrid dashboardPanel" id="quick-entry">
      <datalist id="customer-names">
        {customers.map((customer) => (
          <option key={customer.id} value={customer.name} />
        ))}
      </datalist>
      <div className="panel">
        <div className="panelHeader compact">
          <div>
            <h2>Add monthly milk</h2>
            <p>Enter one customer, selected month quantity, and their rate.</p>
          </div>
        </div>
        <div className="formGrid">
          <label className="full">
            Customer name
            <input
              value={entry.name}
              onChange={(event) => {
                const name = event.target.value;
                const customer = customers.find((item) => item.name.toLowerCase() === name.trim().toLowerCase());
                setEntry({ ...entry, name, rate: customer ? String(customer.rate) : entry.rate });
              }}
              list="customer-names"
              placeholder="Rahim"
            />
          </label>
          <label>
            Month and year
            <input value={entry.month} onChange={(event) => setEntry({ ...entry, month: event.target.value })} type="month" />
          </label>
          <label>
            Quantity in litres
            <input value={entry.litres} onChange={(event) => setEntry({ ...entry, litres: event.target.value })} inputMode="decimal" />
          </label>
          <label>
            Rate per litre
            <input value={entry.rate} onChange={(event) => setEntry({ ...entry, rate: event.target.value })} inputMode="decimal" />
          </label>
        </div>
        <button className="primaryButton" disabled={busy} onClick={saveMilkEntry}>
          <Plus size={18} />
          Save milk entry
        </button>
      </div>

      <div className="panel">
        <div className="panelHeader compact">
          <div>
            <h2>Add payment</h2>
            <p>Partial payments reduce that customer's due balance.</p>
          </div>
        </div>
        <div className="formGrid">
          <label className="full">
            Customer name
            <input
              value={payment.name}
              onChange={(event) => setPayment({ ...payment, name: event.target.value })}
              list="customer-names"
              placeholder="Rahim"
            />
          </label>
          <label>
            Payment date
            <input value={payment.date} onChange={(event) => setPayment({ ...payment, date: event.target.value })} type="date" />
          </label>
          <label>
            Amount
            <input value={payment.amount} onChange={(event) => setPayment({ ...payment, amount: event.target.value })} inputMode="decimal" />
          </label>
          <label className="full">
            Note
            <input value={payment.note} onChange={(event) => setPayment({ ...payment, note: event.target.value })} placeholder="Optional" />
          </label>
        </div>
        <button className="primaryButton" disabled={busy} onClick={addPayment}>
          <CreditCard size={18} />
          Add payment
        </button>
      </div>
    </section>
  );
}

function CustomerModal({
  password,
  customer,
  records,
  payments,
  onClose,
  onDeleted,
  onRefresh,
  onNotice
}: {
  password: string;
  customer: Customer;
  records: MonthlyRecord[];
  payments: Payment[];
  onClose: () => void;
  onDeleted: () => void;
  onRefresh: () => void;
  onNotice: (tone: Notice["tone"], text: string) => void;
}) {
  return (
    <div className="modalOverlay" role="dialog" aria-modal="true" aria-label={`${customer.name} details`}>
      <div className="modalPanel">
        <CustomerDetail
          password={password}
          customer={customer}
          records={records}
          payments={payments}
          onClose={onClose}
          onDeleted={onDeleted}
          onRefresh={onRefresh}
          onNotice={onNotice}
        />
      </div>
    </div>
  );
}

function CustomerDetail({
  password,
  customer,
  records,
  payments,
  onClose,
  onDeleted,
  onRefresh,
  onNotice
}: {
  password: string;
  customer: Customer;
  records: MonthlyRecord[];
  payments: Payment[];
  onClose: () => void;
  onDeleted: () => void;
  onRefresh: () => void;
  onNotice: (tone: Notice["tone"], text: string) => void;
}) {
  const [form, setForm] = useState({
    name: customer.name,
    phone: customer.phone ?? "",
    address: customer.address ?? "",
    rate: String(customer.rate),
    notes: customer.notes ?? ""
  });
  const [recordForm, setRecordForm] = useState({ month: currentMonth(), litres: "", rate: String(customer.rate) });
  const [paymentForm, setPaymentForm] = useState({ date: today(), amount: "", note: "" });
  const [editingRecord, setEditingRecord] = useState<{ id: string; month: string; litres: string; rate: string } | null>(null);
  const [editingPayment, setEditingPayment] = useState<{ id: string; date: string; amount: string; note: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm({
      name: customer.name,
      phone: customer.phone ?? "",
      address: customer.address ?? "",
      rate: String(customer.rate),
      notes: customer.notes ?? ""
    });
    setRecordForm((current) => ({ ...current, rate: String(customer.rate) }));
  }, [customer]);

  const totalBill = records.reduce((sum, record) => sum + Number(record.litres) * Number(record.rate), 0);
  const totalPaid = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
  const due = totalBill - totalPaid;

  async function updateCustomer() {
    setBusy(true);
    try {
      await apiRequest("/api/customers", password, {
        method: "PATCH",
        body: JSON.stringify({
          id: customer.id,
          name: form.name,
          phone: form.phone || null,
          address: form.address || null,
          rate: toNumber(form.rate, 100),
          notes: form.notes || null
        })
      });
      onRefresh();
      onNotice("success", "Customer updated.");
    } catch (error) {
      onNotice("error", error instanceof Error ? error.message : "Could not update customer.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteCustomer() {
    const confirmed = window.confirm(
      `Delete ${customer.name}? This will also delete this customer's monthly records and payments.`
    );

    if (!confirmed) {
      return;
    }

    setBusy(true);
    try {
      await apiRequest("/api/customers", password, {
        method: "DELETE",
        body: JSON.stringify({ id: customer.id })
      });
      onNotice("success", "Customer deleted.");
      onDeleted();
    } catch (error) {
      onNotice("error", error instanceof Error ? error.message : "Could not delete customer.");
      setBusy(false);
    }
  }

  async function saveRecord() {
    if (!recordForm.litres) {
      onNotice("error", "Enter milk litres.");
      return;
    }

    setBusy(true);
    try {
      await apiRequest("/api/records", password, {
        method: "POST",
        body: JSON.stringify({
          records: [
            {
              customerId: customer.id,
              month: monthDate(recordForm.month),
              litres: toNumber(recordForm.litres),
              rate: toNumber(recordForm.rate, customer.rate)
            }
          ]
        })
      });
      setRecordForm((current) => ({ ...current, litres: "" }));
      onRefresh();
      onNotice("success", "Milk record saved.");
    } catch (error) {
      onNotice("error", error instanceof Error ? error.message : "Could not save milk record.");
    } finally {
      setBusy(false);
    }
  }

  async function updateRecord() {
    if (!editingRecord) {
      return;
    }

    setBusy(true);
    try {
      await apiRequest("/api/records", password, {
        method: "PATCH",
        body: JSON.stringify({
          id: editingRecord.id,
          month: monthDate(editingRecord.month),
          litres: toNumber(editingRecord.litres),
          rate: toNumber(editingRecord.rate, customer.rate)
        })
      });
      setEditingRecord(null);
      onRefresh();
      onNotice("success", "Monthly record updated.");
    } catch (error) {
      onNotice("error", error instanceof Error ? error.message : "Could not update monthly record.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteRecord(recordId: string) {
    if (!window.confirm("Delete this monthly record?")) {
      return;
    }

    setBusy(true);
    try {
      await apiRequest("/api/records", password, {
        method: "DELETE",
        body: JSON.stringify({ id: recordId })
      });
      setEditingRecord(null);
      onRefresh();
      onNotice("success", "Monthly record deleted.");
    } catch (error) {
      onNotice("error", error instanceof Error ? error.message : "Could not delete monthly record.");
    } finally {
      setBusy(false);
    }
  }

  async function addPayment() {
    if (!paymentForm.amount) {
      onNotice("error", "Enter payment amount.");
      return;
    }

    setBusy(true);
    try {
      await apiRequest("/api/payments", password, {
        method: "POST",
        body: JSON.stringify({
          customerId: customer.id,
          paymentDate: paymentForm.date,
          amount: toNumber(paymentForm.amount),
          note: paymentForm.note || null
        })
      });
      setPaymentForm({ date: today(), amount: "", note: "" });
      onRefresh();
      onNotice("success", "Payment added.");
    } catch (error) {
      onNotice("error", error instanceof Error ? error.message : "Could not add payment.");
    } finally {
      setBusy(false);
    }
  }

  async function updatePayment() {
    if (!editingPayment) {
      return;
    }

    setBusy(true);
    try {
      await apiRequest("/api/payments", password, {
        method: "PATCH",
        body: JSON.stringify({
          id: editingPayment.id,
          paymentDate: editingPayment.date,
          amount: toNumber(editingPayment.amount),
          note: editingPayment.note || null
        })
      });
      setEditingPayment(null);
      onRefresh();
      onNotice("success", "Payment updated.");
    } catch (error) {
      onNotice("error", error instanceof Error ? error.message : "Could not update payment.");
    } finally {
      setBusy(false);
    }
  }

  async function deletePayment(paymentId: string) {
    if (!window.confirm("Delete this payment?")) {
      return;
    }

    setBusy(true);
    try {
      await apiRequest("/api/payments", password, {
        method: "DELETE",
        body: JSON.stringify({ id: paymentId })
      });
      setEditingPayment(null);
      onRefresh();
      onNotice("success", "Payment deleted.");
    } catch (error) {
      onNotice("error", error instanceof Error ? error.message : "Could not delete payment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="detailStack">
      <button className="ghostButton backButton" onClick={onClose}>
        <ChevronLeft size={18} />
        Close details
      </button>

      <section className="statsGrid">
        <StatCard
          icon={<Droplets size={22} />}
          label="All milk"
          value={`${numberFormat.format(records.reduce((sum, record) => sum + Number(record.litres), 0))} L`}
        />
        <StatCard icon={<Banknote size={22} />} label="Total bill" value={money(totalBill)} />
        <StatCard icon={<CreditCard size={22} />} label="Paid" value={money(totalPaid)} />
        <StatCard icon={<Banknote size={22} />} label="Left due" value={money(due)} warning />
      </section>

      <section className="detailGrid">
        <div className="panel">
          <div className="panelHeader compact">
            <div>
              <h2>Customer information</h2>
              <p>Edit rate for this customer anytime.</p>
            </div>
          </div>
          <div className="formGrid">
            <label>
              Name
              <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </label>
            <label>
              Rate per litre
              <input value={form.rate} onChange={(event) => setForm({ ...form, rate: event.target.value })} inputMode="decimal" />
            </label>
            <label>
              Phone
              <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
            </label>
            <label>
              Address
              <input value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
            </label>
            <label className="full">
              Notes
              <textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
            </label>
          </div>
          <button className="primaryButton" disabled={busy} onClick={updateCustomer}>
            <Pencil size={18} />
            Update customer
          </button>
          <button className="dangerButton" disabled={busy} onClick={deleteCustomer}>
            <Trash2 size={18} />
            Delete customer
          </button>
        </div>

        <div className="panel">
          <div className="panelHeader compact">
            <div>
              <h2>Add record</h2>
              <p>Update any month for this customer.</p>
            </div>
          </div>
          <div className="formGrid">
            <label>
              Month
              <input value={recordForm.month} onChange={(event) => setRecordForm({ ...recordForm, month: event.target.value })} type="month" />
            </label>
            <label>
              Litres
              <input value={recordForm.litres} onChange={(event) => setRecordForm({ ...recordForm, litres: event.target.value })} inputMode="decimal" />
            </label>
            <label>
              Rate
              <input value={recordForm.rate} onChange={(event) => setRecordForm({ ...recordForm, rate: event.target.value })} inputMode="decimal" />
            </label>
          </div>
          <button className="primaryButton" disabled={busy} onClick={saveRecord}>
            <Plus size={18} />
            Save record
          </button>

          <div className="paymentBox">
            <h3>Add payment</h3>
            <div className="formGrid">
              <label>
                Date
                <input value={paymentForm.date} onChange={(event) => setPaymentForm({ ...paymentForm, date: event.target.value })} type="date" />
              </label>
              <label>
                Amount
                <input value={paymentForm.amount} onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })} inputMode="decimal" />
              </label>
              <label className="full">
                Note
                <input value={paymentForm.note} onChange={(event) => setPaymentForm({ ...paymentForm, note: event.target.value })} />
              </label>
            </div>
            <button className="secondaryButton" disabled={busy} onClick={addPayment}>
              <CreditCard size={18} />
              Add payment
            </button>
          </div>
        </div>
      </section>

      <section className="detailGrid">
        <LedgerPanel title="Monthly records" empty="No milk records yet.">
          {records
            .slice()
            .sort((a, b) => b.month.localeCompare(a.month))
            .map((record) =>
              editingRecord?.id === record.id ? (
                <div className="ledgerRow editable" key={record.id}>
                  <label>
                    Month
                    <input
                      value={editingRecord.month}
                      onChange={(event) => setEditingRecord({ ...editingRecord, month: event.target.value })}
                      type="month"
                    />
                  </label>
                  <label>
                    Litres
                    <input
                      value={editingRecord.litres}
                      onChange={(event) => setEditingRecord({ ...editingRecord, litres: event.target.value })}
                      inputMode="decimal"
                    />
                  </label>
                  <label>
                    Rate
                    <input
                      value={editingRecord.rate}
                      onChange={(event) => setEditingRecord({ ...editingRecord, rate: event.target.value })}
                      inputMode="decimal"
                    />
                  </label>
                  <div className="rowActions">
                    <button className="miniButton" disabled={busy} onClick={updateRecord}>
                      <Check size={15} />
                      Save
                    </button>
                    <button className="miniButton" disabled={busy} onClick={() => setEditingRecord(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="ledgerRow" key={record.id}>
                  <span>{record.month.slice(0, 7)}</span>
                  <strong>{numberFormat.format(record.litres)} L</strong>
                  <small>{money(Number(record.rate))}/L</small>
                  <b>{money(Number(record.litres) * Number(record.rate))}</b>
                  <div className="rowActions">
                    <button
                      className="iconButton"
                      disabled={busy}
                      onClick={() =>
                        setEditingRecord({
                          id: record.id,
                          month: record.month.slice(0, 7),
                          litres: String(record.litres),
                          rate: String(record.rate)
                        })
                      }
                      title="Edit monthly record"
                    >
                      <Pencil size={16} />
                    </button>
                    <button className="iconButton danger" disabled={busy} onClick={() => deleteRecord(record.id)} title="Delete monthly record">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              )
            )}
        </LedgerPanel>

        <LedgerPanel title="Payments" empty="No payments recorded.">
          {payments
            .slice()
            .sort((a, b) => b.payment_date.localeCompare(a.payment_date))
            .map((payment) =>
              editingPayment?.id === payment.id ? (
                <div className="ledgerRow editable" key={payment.id}>
                  <label>
                    Date
                    <input
                      value={editingPayment.date}
                      onChange={(event) => setEditingPayment({ ...editingPayment, date: event.target.value })}
                      type="date"
                    />
                  </label>
                  <label>
                    Amount
                    <input
                      value={editingPayment.amount}
                      onChange={(event) => setEditingPayment({ ...editingPayment, amount: event.target.value })}
                      inputMode="decimal"
                    />
                  </label>
                  <label>
                    Note
                    <input value={editingPayment.note} onChange={(event) => setEditingPayment({ ...editingPayment, note: event.target.value })} />
                  </label>
                  <div className="rowActions">
                    <button className="miniButton" disabled={busy} onClick={updatePayment}>
                      <Check size={15} />
                      Save
                    </button>
                    <button className="miniButton" disabled={busy} onClick={() => setEditingPayment(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="ledgerRow" key={payment.id}>
                  <span>{payment.payment_date}</span>
                  <strong>{money(payment.amount)}</strong>
                  <small>{payment.note || "Payment"}</small>
                  <div className="rowActions">
                    <button
                      className="iconButton"
                      disabled={busy}
                      onClick={() =>
                        setEditingPayment({
                          id: payment.id,
                          date: payment.payment_date,
                          amount: String(payment.amount),
                          note: payment.note ?? ""
                        })
                      }
                      title="Edit payment"
                    >
                      <Pencil size={16} />
                    </button>
                    <button className="iconButton danger" disabled={busy} onClick={() => deletePayment(payment.id)} title="Delete payment">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              )
            )}
        </LedgerPanel>
      </section>
    </div>
  );
}

function LedgerPanel({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <div className="panel">
      <div className="panelHeader compact">
        <h2>{title}</h2>
      </div>
      {children.length > 0 ? <div className="ledgerList">{children}</div> : <div className="emptyMini">{empty}</div>}
    </div>
  );
}

function downloadReadyReport(rows: ReportRow[], selectedMonth: MonthFilter) {
  const header = ["Name", "Monthly quantity", "Total paid with dates", "Total paid", "Total due"];
  const body = rows.map((row) => [
    row.customer.name,
    row.monthlyQuantity,
    row.paidWithDates,
    row.totalPaid,
    row.totalDue
  ]);
  const csv = [header, ...body]
    .map((line) => line.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `milk-ready-report-${selectedMonth === "all" ? "all-months" : selectedMonth}-${today()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
