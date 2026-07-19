"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { ChildSwitcher, useActiveChild } from "@/components/parent/ChildSwitcher";
import { FeeVoucherDocument } from "@/components/fees/FeeVoucherDocument";

type Voucher = {
  id: string;
  voucherNumber: number;
  amountDue: number;
  amountPaid: number;
  status: string;
  dueDate: string;
  period: string | null;
  feeStructure: { category: string };
};

type SchoolSettings = {
  schoolName: string; address: string | null; phone: string | null;
  bankName: string | null; bankAccountTitle: string | null; bankAccountNumber: string | null;
};

const STATUS_COLOR: Record<string, string> = {
  UNPAID: "bg-ink/10 text-ink/60",
  PARTIALLY_PAID: "bg-brass/15 text-brass",
  PAID: "bg-sage/15 text-sage",
  OVERDUE: "bg-red-100 text-red-700",
  CANCELLED: "bg-ink/5 text-ink/30",
};

export default function ParentFeesPage() {
  const { activeChild } = useActiveChild();
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [sessionLabel, setSessionLabel] = useState("");
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);
  const [printGroup, setPrintGroup] = useState<Voucher[] | null>(null);

  useEffect(() => {
    if (!activeChild) return;
    setLoading(true);
    fetch(`/api/parent/fees?studentId=${activeChild.id}`)
      .then((r) => r.json())
      .then((d) => setVouchers(d.vouchers ?? []))
      .finally(() => setLoading(false));
  }, [activeChild]);

  useEffect(() => {
    fetch("/api/sessions").then((r) => r.json()).then((d) => setSessionLabel(d.current?.label ?? ""));
    fetch("/api/settings/school").then((r) => r.json()).then((d) => setSchoolSettings(d.settings));
  }, []);

  function openPrintGroup(voucher: Voucher) {
    setPrintGroup(vouchers.filter((v) => (v.period ?? "one-time") === (voucher.period ?? "one-time")));
  }

  const [className, sectionName] = activeChild?.className.split(" · ") ?? ["", ""];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl text-ink">Fee Vouchers</h1>
        <p className="text-ink/50 text-sm mt-1">{loading ? "Loading…" : `${vouchers.length} vouchers`}</p>
      </div>
      <ChildSwitcher />
      <div className="surface-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule bg-ink/5 text-left">
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Category</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Period</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Due</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Paid</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Due date</th>
              <th className="px-5 py-3 font-mono text-xs uppercase tracking-widest text-ink/50">Status</th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {!loading && vouchers.length === 0 && (
              <tr><td colSpan={7} className="px-5 py-10 text-center text-ink/40">No vouchers issued yet.</td></tr>
            )}
            {vouchers.map((v) => (
              <tr key={v.id} className="border-b border-rule last:border-0">
                <td className="px-5 py-3 text-ink">{v.feeStructure.category}</td>
                <td className="px-5 py-3 text-ink/50 text-xs">{v.period ?? "—"}</td>
                <td className="px-5 py-3 font-mono text-ink/70">{v.amountDue}</td>
                <td className="px-5 py-3 font-mono text-ink/70">{v.amountPaid}</td>
                <td className="px-5 py-3 text-ink/70 text-xs">{new Date(v.dueDate).toLocaleDateString()}</td>
                <td className="px-5 py-3"><span className={`text-xs font-mono px-2 py-0.5 rounded-sm ${STATUS_COLOR[v.status]}`}>{v.status}</span></td>
                <td className="px-5 py-3">
                  <button onClick={() => openPrintGroup(v)} className="flex items-center gap-1 text-xs text-ink/50 hover:text-ink hover:underline">
                    <Printer size={12} /> View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {printGroup && activeChild && schoolSettings && (
        <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-center justify-center z-20 px-4 py-8 overflow-y-auto">
          <div className="max-w-6xl w-full">
            <div className="flex justify-end gap-2 mb-3 print:hidden">
              <button onClick={() => window.print()} className="flex items-center gap-2 rounded-md bg-ink px-4 py-2.5 text-paper text-sm font-medium hover:bg-ink/90">
                <Printer size={15} /> Print
              </button>
              <button onClick={() => setPrintGroup(null)} className="rounded-md border border-paper/40 px-4 py-2.5 text-paper text-sm hover:bg-paper/10">
                Close
              </button>
            </div>
            <FeeVoucherDocument
              school={schoolSettings}
              voucherNumber={printGroup[0].voucherNumber}
              sessionLabel={sessionLabel}
              studentName={activeChild.name}
              rollNumber={activeChild.rollNumber}
              className={className}
              sectionName={sectionName}
              period={printGroup[0].period ?? "One-time"}
              dueDate={printGroup[0].dueDate}
              lineItems={printGroup.map((v) => ({
                id: v.id,
                category: v.feeStructure.category,
                amountDue: v.amountDue,
                amountPaid: v.amountPaid,
                status: v.status,
              }))}
            />
          </div>
        </div>
      )}
    </div>
  );
}
