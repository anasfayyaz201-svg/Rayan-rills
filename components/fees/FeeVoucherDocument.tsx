"use client";

type LineItem = {
  id: string;
  category: string;
  amountDue: number;
  amountPaid: number;
  status: string;
};

function formatDate(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

export function FeeVoucherDocument({
  schoolName = "Ledger School",
  sessionLabel,
  studentName,
  rollNumber,
  className,
  sectionName,
  period,
  dueDate,
  issueDate,
  lineItems,
}: {
  schoolName?: string;
  sessionLabel: string;
  studentName: string;
  rollNumber: string;
  className: string;
  sectionName: string;
  period: string;
  dueDate: string;
  issueDate: string;
  lineItems: LineItem[];
}) {
  const totalDue = lineItems.reduce((sum, l) => sum + l.amountDue, 0);
  const totalPaid = lineItems.reduce((sum, l) => sum + l.amountPaid, 0);
  const balance = totalDue - totalPaid;
  const fullyPaid = balance <= 0 && totalDue > 0;

  return (
    <div className="bg-paper border border-rule rounded-sm p-8 print:border-0 print:p-0">
      <div className="flex items-start justify-between border-b-2 border-ink pb-4 mb-6">
        <div>
          <p className="font-display text-xl text-ink">{schoolName}</p>
          <p className="font-mono text-xs uppercase tracking-widest text-brass mt-1">
            Session {sessionLabel}
          </p>
        </div>
        <div className="text-right">
          <h1 className="font-display text-2xl text-ink uppercase tracking-wide">Fee Voucher</h1>
          <p className="font-mono text-xs text-ink/50 mt-1">Period: {period}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-8 gap-y-3 mb-6 text-sm">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-ink/40">Student Name</p>
          <p className="text-ink font-medium">{studentName}</p>
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-ink/40">Roll Number</p>
          <p className="text-ink font-mono">{rollNumber}</p>
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-ink/40">Class / Section</p>
          <p className="text-ink">{className} · {sectionName}</p>
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-ink/40">Issue Date</p>
          <p className="text-ink font-mono">{formatDate(issueDate)}</p>
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-ink/40">Due Date</p>
          <p className="text-ink font-mono">{formatDate(dueDate)}</p>
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-ink/40">Status</p>
          <p className={`font-mono font-medium ${fullyPaid ? "text-sage" : "text-red-700"}`}>
            {fullyPaid ? "PAID" : balance < totalDue ? "PARTIALLY PAID" : "UNPAID"}
          </p>
        </div>
      </div>

      <table className="w-full border border-ink/20 border-collapse mb-6">
        <thead>
          <tr className="bg-ink/5">
            <th className="border border-ink/20 px-4 py-2 font-mono text-xs uppercase tracking-widest text-ink/60 text-left">
              Fee Category
            </th>
            <th className="border border-ink/20 px-4 py-2 font-mono text-xs uppercase tracking-widest text-ink/60 text-right">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {lineItems.map((item) => (
            <tr key={item.id}>
              <td className="border border-ink/20 px-4 py-2.5 text-ink text-sm">{item.category}</td>
              <td className="border border-ink/20 px-4 py-2.5 text-ink text-sm text-right font-mono">
                {item.amountDue.toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td className="border border-ink/20 px-4 py-2.5 text-ink font-medium text-sm">Total Due</td>
            <td className="border border-ink/20 px-4 py-2.5 text-ink font-mono font-medium text-sm text-right">
              {totalDue.toLocaleString()}
            </td>
          </tr>
          <tr>
            <td className="border border-ink/20 px-4 py-2.5 text-ink/70 text-sm">Amount Paid</td>
            <td className="border border-ink/20 px-4 py-2.5 text-ink/70 font-mono text-sm text-right">
              {totalPaid.toLocaleString()}
            </td>
          </tr>
          <tr>
            <td className="border border-ink/20 px-4 py-2.5 text-ink font-semibold text-sm">Balance</td>
            <td className={`border border-ink/20 px-4 py-2.5 font-mono font-semibold text-sm text-right ${balance > 0 ? "text-red-700" : "text-sage"}`}>
              {balance.toLocaleString()}
            </td>
          </tr>
        </tfoot>
      </table>

      <div className="text-xs text-ink/50 space-y-1 border-t border-rule pt-4">
        <p>Please pay by the due date to avoid a late fee. Retain this voucher for your records.</p>
        <p>Payments can be made at the school office or via the bank details provided separately.</p>
      </div>
    </div>
  );
}
