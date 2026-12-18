import { useCallback, useEffect, useState } from "react";
import {
  Coins,
  Eye,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Dialog from "../ui/Dialog";
import { Input } from "../ui/Input";
import { EmptyState, ErrorState, Skeleton } from "../shared/States";
import {
  adjustAdminCredits,
  getAdminUserHistory,
  getAdminUsers,
  suspendOrRestoreUser,
} from "../../services/admin.service";
import { normalizeApiError } from "../../utils/errorNormalizer";
import { useAuth } from "../../context/authStore";

const AdminUsersPanel = ({ onDataChanged }) => {
  const { user: currentAdmin, checkAuth } = useAuth();

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [verifiedFilter, setVerifiedFilter] = useState("all");
  const [page, setPage] = useState(1);

  // Selected user inspection drawer/modal
  const [historyTarget, setHistoryTarget] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Credit adjustment modal (mandatory reason + balance preview + confirmation)
  const [creditTarget, setCreditTarget] = useState(null);
  const [creditOp, setCreditOp] = useState("add");
  const [creditAmount, setCreditAmount] = useState("10");
  const [creditReason, setCreditReason] = useState("");
  const [creditSaving, setCreditSaving] = useState(false);

  // Suspend / Restore confirmation modal
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [suspendSaving, setSuspendSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getAdminUsers({
        search: search.trim(),
        plan: planFilter !== "all" ? planFilter : undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        verified: verifiedFilter !== "all" ? verifiedFilter : undefined,
        page,
        limit: 20,
      });
      setUsers(res?.data || []);
      setPagination(res?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(normalizeApiError(err, "Unable to fetch users."));
    } finally {
      setLoading(false);
    }
  }, [search, planFilter, statusFilter, verifiedFilter, page]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await getAdminUsers({
          search: search.trim(),
          plan: planFilter !== "all" ? planFilter : undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
          verified: verifiedFilter !== "all" ? verifiedFilter : undefined,
          page,
          limit: 20,
        });
        if (!active) return;
        setUsers(res?.data || []);
        setPagination(res?.pagination || { page: 1, totalPages: 1, total: 0 });
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(normalizeApiError(err, "Unable to fetch users."));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [search, planFilter, statusFilter, verifiedFilter, page]);

  const handleCloseHistory = useCallback(() => setHistoryTarget(null), []);
  const handleCloseCreditModal = useCallback(() => setCreditTarget(null), []);
  const handleCloseSuspendModal = useCallback(() => setSuspendTarget(null), []);

  const openUserHistory = async (target) => {
    setHistoryTarget(target);
    setHistoryData(null);
    setHistoryLoading(true);
    try {
      const res = await getAdminUserHistory(target._id);
      setHistoryData(res?.data || null);
    } catch (err) {
      toast.error(normalizeApiError(err, "Could not load user history.").message);
      setHistoryTarget(null);
    } finally {
      setHistoryLoading(false);
    }
  };

  const openCreditModal = (target) => {
    setCreditTarget(target);
    setCreditOp("add");
    setCreditAmount("10");
    setCreditReason("");
  };

  const openSuspendModal = (target) => {
    setSuspendTarget(target);
    setSuspendReason("");
  };

  const currentBal = Number(creditTarget?.credits || 0);
  const parsedAmount = Math.max(0, Number.parseInt(creditAmount, 10) || 0);
  const signedDelta = creditOp === "add" ? parsedAmount : -parsedAmount;
  const resultingBal = currentBal + signedDelta;

  const handleSubmitCreditAdjustment = async (e) => {
    e.preventDefault();
    if (!creditTarget || creditSaving) return;
    if (parsedAmount < 1) {
      toast.error("Enter a positive credit amount.");
      return;
    }
    if (resultingBal < 0) {
      toast.error("Resulting balance cannot be negative.");
      return;
    }
    if (creditReason.trim().length < 3) {
      toast.error("Provide a clear reason (min 3 characters).");
      return;
    }

    try {
      setCreditSaving(true);
      const res = await adjustAdminCredits({
        userId: creditTarget._id,
        operation: creditOp,
        amount: parsedAmount,
        reason: creditReason.trim(),
      });
      toast.success(res.message || "Credits adjusted.");
      setCreditTarget(null);
      await Promise.all([fetchUsers(), checkAuth()]);
      onDataChanged?.();
    } catch (err) {
      toast.error(normalizeApiError(err, "Credit adjustment failed.").message);
    } finally {
      setCreditSaving(false);
    }
  };

  const handleSubmitSuspend = async (e) => {
    e.preventDefault();
    if (!suspendTarget || suspendSaving) return;
    const willSuspend = suspendTarget.accountStatus !== "suspended";
    if (suspendReason.trim().length < 3) {
      toast.error("Provide a brief reason for the audit log.");
      return;
    }

    try {
      setSuspendSaving(true);
      const res = await suspendOrRestoreUser(suspendTarget._id, {
        suspended: willSuspend,
        reason: suspendReason.trim(),
      });
      toast.success(res.message || "Account updated.");
      setSuspendTarget(null);
      await fetchUsers();
      onDataChanged?.();
    } catch (err) {
      toast.error(normalizeApiError(err, "Account status update failed.").message);
    } finally {
      setSuspendSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name or email..."
              leftIcon={<Search size={15} aria-hidden="true" />}
              aria-label="Search users"
            />
          </div>

          <select
            value={planFilter}
            onChange={(e) => {
              setPlanFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by plan"
            className="h-10 rounded-[var(--radius-md)] border border-control-border bg-surface px-3 text-xs text-foreground cursor-pointer"
          >
            <option value="all">All plans</option>
            <option value="free">Free</option>
            <option value="creator">Creator</option>
            <option value="pro">Pro</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by account status"
            className="h-10 rounded-[var(--radius-md)] border border-control-border bg-surface px-3 text-xs text-foreground cursor-pointer"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>

          <select
            value={verifiedFilter}
            onChange={(e) => {
              setVerifiedFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by verification"
            className="h-10 rounded-[var(--radius-md)] border border-control-border bg-surface px-3 text-xs text-foreground cursor-pointer"
          >
            <option value="all">All verification</option>
            <option value="true">Verified only</option>
            <option value="false">Unverified only</option>
          </select>
        </div>
      </Card>

      {loading && users.length === 0 ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : error && users.length === 0 ? (
        <ErrorState
          title={error.title || "Could not load users"}
          description={error.message}
          onRetry={fetchUsers}
        />
      ) : users.length === 0 ? (
        <EmptyState
          title="No matching users"
          description="Try clearing search or filter criteria."
        />
      ) : (
        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>Showing {users.length} of {pagination.total} user(s)</span>
            <span>Page {pagination.page} of {pagination.totalPages}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-wider text-subtle-foreground">
                  <th className="py-2 pr-3">Account</th>
                  <th className="py-2 px-3">Plan &amp; Role</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Credits</th>
                  <th className="py-2 px-3">Joined</th>
                  <th className="py-2 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((u) => {
                  const isSelf = String(u._id) === String(currentAdmin?._id || currentAdmin?.id);
                  const isSuspended = u.accountStatus === "suspended";
                  return (
                    <tr key={u._id}>
                      <td className="py-2.5 pr-3">
                        <p className="font-medium text-foreground">{u.name}</p>
                        <p className="text-[11px] text-subtle-foreground">{u.email}</p>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap items-center gap-1">
                          <Badge variant="neutral" className="capitalize">
                            {u.plan || "free"}
                          </Badge>
                          {u.role === "admin" && <Badge variant="info">admin</Badge>}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap items-center gap-1">
                          <Badge variant={isSuspended ? "danger" : "success"}>
                            {isSuspended ? "Suspended" : "Active"}
                          </Badge>
                          <Badge variant={u.isEmailVerified ? "neutral" : "warning"}>
                            {u.isEmailVerified ? "Verified" : "Unverified"}
                          </Badge>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-foreground">
                        {u.credits}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums text-muted-foreground">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="py-2.5 pl-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openUserHistory(u)}
                            title="Inspect user history"
                          >
                            <Eye size={13} aria-hidden="true" />
                            <span>History</span>
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openCreditModal(u)}
                          >
                            <Coins size={13} aria-hidden="true" />
                            <span>Credits</span>
                          </Button>
                          {!isSelf && (
                            <Button
                              variant={isSuspended ? "secondary" : "ghost"}
                              size="sm"
                              onClick={() => openSuspendModal(u)}
                            >
                              {isSuspended ? (
                                <>
                                  <ShieldCheck size={13} aria-hidden="true" />
                                  <span>Restore</span>
                                </>
                              ) : (
                                <>
                                  <ShieldAlert size={13} aria-hidden="true" />
                                  <span>Suspend</span>
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-end gap-2 border-t border-border pt-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* User History Modal */}
      <Dialog
        open={Boolean(historyTarget)}
        onClose={handleCloseHistory}
        titleId="admin-user-history-title"
        maxWidthClass="max-w-2xl"
        className="p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <div>
            <h3 id="admin-user-history-title" className="text-base font-semibold text-foreground">
              {historyTarget?.name} · Account History
            </h3>
            <p className="text-xs text-muted-foreground">{historyTarget?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleCloseHistory}
            aria-label="Close user history"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {historyLoading ? (
          <div className="mt-4 space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : historyData ? (
          <div className="mt-4 space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-surface-subtle p-3">
              <div>
                <p className="text-subtle-foreground">Credits</p>
                <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                  {historyData.user?.credits}
                </p>
              </div>
              <div>
                <p className="text-subtle-foreground">Plan</p>
                <p className="mt-0.5 font-semibold capitalize text-foreground">
                  {historyData.user?.plan || "free"}
                </p>
              </div>
              <div>
                <p className="text-subtle-foreground">Generations</p>
                <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                  {historyData.generations?.length ?? 0} recent
                </p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 font-semibold text-foreground">Recent Credit Ledger</h4>
              {(historyData.transactions || []).length === 0 ? (
                <p className="text-muted-foreground">No credit ledger entries yet.</p>
              ) : (
                <div className="max-h-44 overflow-y-auto divide-y divide-border rounded-lg border border-border">
                  {historyData.transactions.map((tx) => (
                    <div key={tx._id} className="flex items-center justify-between gap-2 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{tx.description}</p>
                        <p className="text-[11px] text-subtle-foreground">
                          {new Date(tx.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums text-foreground">
                        {tx.amount > 0 ? `+${tx.amount}` : tx.amount} (bal {tx.balanceAfter})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 font-semibold text-foreground">Recent Generations</h4>
              {(historyData.generations || []).length === 0 ? (
                <p className="text-muted-foreground">No generation jobs found.</p>
              ) : (
                <div className="max-h-40 overflow-y-auto divide-y divide-border rounded-lg border border-border">
                  {historyData.generations.map((g) => (
                    <div key={g._id} className="flex items-center justify-between gap-2 px-3 py-2">
                      <span className="truncate text-muted-foreground">{g.prompt}</span>
                      <Badge variant={g.status === "completed" ? "success" : g.status === "failed" ? "danger" : "neutral"}>
                        {g.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Dialog>

      {/* Manual Credit Adjustment Confirmation Dialog */}
      <Dialog
        open={Boolean(creditTarget)}
        onClose={handleCloseCreditModal}
        titleId="admin-credit-adjust-title"
        maxWidthClass="max-w-md"
        className="p-5 sm:p-6"
      >
        <h3 id="admin-credit-adjust-title" className="text-base font-semibold text-foreground">
          Adjust Credits · {creditTarget?.name}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Creates an immutable credit ledger transaction and admin audit record.
        </p>

        <form onSubmit={handleSubmitCreditAdjustment} className="mt-4 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-2">
            {["add", "deduct"].map((op) => (
              <button
                key={op}
                type="button"
                onClick={() => setCreditOp(op)}
                className={`h-9 rounded-[var(--radius-md)] border text-xs font-medium capitalize cursor-pointer ${
                  creditOp === op
                    ? "border-foreground bg-primary text-primary-foreground"
                    : "border-border bg-surface text-muted-foreground"
                }`}
              >
                {op === "add" ? "+ Add credits" : "- Deduct credits"}
              </button>
            ))}
          </div>

          <Input
            label="Credit amount"
            type="number"
            min="1"
            max="100000"
            value={creditAmount}
            onChange={(e) => setCreditAmount(e.target.value)}
          />

          <Input
            label="Mandatory audit reason"
            value={creditReason}
            onChange={(e) => setCreditReason(e.target.value)}
            placeholder="e.g. Support compensation for provider outage"
            maxLength={250}
          />

          <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-surface-subtle p-3 text-center">
            <div>
              <p className="text-[11px] text-subtle-foreground">Current</p>
              <p className="mt-0.5 font-semibold tabular-nums text-foreground">{currentBal}</p>
            </div>
            <div>
              <p className="text-[11px] text-subtle-foreground">Adjustment</p>
              <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                {signedDelta >= 0 ? `+${signedDelta}` : signedDelta}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-subtle-foreground">Resulting</p>
              <p
                className={`mt-0.5 font-semibold tabular-nums ${
                  resultingBal < 0 ? "text-danger" : "text-foreground"
                }`}
              >
                {resultingBal}
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" size="sm" onClick={handleCloseCreditModal}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              loading={creditSaving}
              disabled={creditSaving || parsedAmount < 1 || resultingBal < 0}
            >
              Confirm adjustment
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Suspend / Restore Dialog */}
      <Dialog
        open={Boolean(suspendTarget)}
        onClose={handleCloseSuspendModal}
        titleId="admin-suspend-title"
        maxWidthClass="max-w-md"
        className="p-5 sm:p-6"
      >
        <h3 id="admin-suspend-title" className="text-base font-semibold text-foreground">
          {suspendTarget?.accountStatus === "suspended"
            ? `Restore ${suspendTarget?.name}?`
            : `Suspend ${suspendTarget?.name}?`}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {suspendTarget?.accountStatus === "suspended"
            ? "Restoring reactivates workspace and API access."
            : "Suspended accounts immediately lose access to API endpoints and checkouts."}
        </p>

        <form onSubmit={handleSubmitSuspend} className="mt-4 space-y-4">
          <Input
            label="Audit reason (required)"
            value={suspendReason}
            onChange={(e) => setSuspendReason(e.target.value)}
            placeholder="Reason recorded in admin audit log..."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={handleCloseSuspendModal}>
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={suspendSaving} disabled={suspendSaving}>
              {suspendTarget?.accountStatus === "suspended"
                ? "Confirm restore"
                : "Confirm suspension"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};

export default AdminUsersPanel;
