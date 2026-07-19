"use client";

import { amountToWords as toWords } from "@/lib/numberToWords";

type LineItem = {
  id: string;
  category: string;
  amountDue: number;
  amountPaid: number;
  status: string;
};

type SchoolSettings = {
  schoolName: string;
  address?: string | null;
  phone?: string | null;
  bankName?: string | null;
  bankAccountTitle?: string | null;
  bankAccountNumber?: string | null;
};

function formatDate(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

function Copy({
  label,
  school,
  voucherNumber,
  rollNumber,
  studentName,
  program,
  batch,
  period,
  dueDate,
  lineItems,
}: {
  label: string;
  school: SchoolSettings;
  voucherNumber: number;
  rollNumber: string;
  studentName: string;
  program: string;
  batch: string;
  period: string;
  dueDate: string;
  lineItems: LineItem[];
}) {
  const totalDue = lineItems.reduce((sum, l) => sum + l.amountDue, 0);
  const totalPaid = lineItems.reduce((sum, l) => sum + l.amountPaid, 0);
  const balance = totalDue - totalPaid;

  return (
    <div className="border border-ink/30 p-4 text-[11px] leading-snug flex-1 min-w-0">
      <div className="text-center border-b border-ink/20 pb-2 mb-2">
        <p className="font-mono text-[9px] uppercase tracking-widest text-ink/50">{label}</p>
        <p className="font-display text-sm text-ink font-semibold mt-1">{school.schoolName}</p>
        {school.address && <p className="text-ink/60 text-[10px] mt-0.5">{school.address}</p>}
        <p className="font-display text-xs text-ink mt-1.5">Student Fee Voucher</p>
      </div>

      {school.bankName && (
        <div className="text-center border-b border-ink/20 pb-2 mb-2 text-[10px]">
          <p className="font-medium text-ink">{school.bankName}</p>
          {school.bankAccountTitle && <p className="text-ink/60">A/c Title: {school.bankAccountTitle}</p>}
          {school.bankAccountNumber && <p className="text-ink/60">A/c No: {school.bankAccountNumber}</p>}
          <p className="text-ink font-medium mt-0.5">Due Date: {formatDate(dueDate)}</p>
        </div>
      )}

      <div className="flex justify-between mb-1">
        <span className="text-ink"><span className="text-ink/50">Student ID:</span> {rollNumber}</span>
        <span className="text-ink"><span className="text-ink/50">Voucher No.</span> {voucherNumber}</span>
      </div>
      <p className="text-ink mb-1"><span className="text-ink/50">Name:</span> {studentName}</p>
      <div className="flex justify-between mb-2">
        <span className="text-ink"><span className="text-ink/50">Class:</span> {program}</span>
        <span className="text-ink"><span className="text-ink/50">Session:</span> {batch}</span>
      </div>

      <table className="w-full border border-ink/20 border-collapse mb-2">
        <thead>
          <tr className="bg-ink/5">
            <th className="border border-ink/20 px-2 py-1 text-left w-6">#</th>
            <th className="border border-ink/20 px-2 py-1 text-left">Particulars</th>
            <th className="border border-ink/20 px-2 py-1 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {lineItems.map((item, i) => (
            <tr key={item.id}>
              <td className="border border-ink/20 px-2 py-1">{i + 1}</td>
              <td className="border border-ink/20 px-2 py-1">{item.category} Fee: {period}</td>
              <td className="border border-ink/20 px-2 py-1 text-right font-mono">{item.amountDue.toLocaleString()}.00</td>
            </tr>
          ))}
          <tr>
            <td colSpan={2} className="border border-ink/20 px-2 py-1 font-semibold">Total</td>
            <td className="border border-ink/20 px-2 py-1 text-right font-mono font-semibold">Rs. {totalDue.toLocaleString()}.00</td>
          </tr>
        </tbody>
      </table>

      <p className="text-ink/70 mb-2">
        <span className="text-ink/50">Amount in Words:</span> {toWords(totalDue)}
      </p>

      {balance !== totalDue && (
        <p className="text-ink/70 mb-2">Paid: {totalPaid.toLocaleString()} · Balance: {balance.toLocaleString()}</p>
      )}

      <div className="flex justify-between border-t border-ink/20 pt-2 mb-2">
        <span className="text-ink/60">Issued By: School Office</span>
        <span className="text-ink/60">Bank Stamp / Sign</span>
      </div>

      <div className="border-t border-ink/20 pt-2 text-[9px] text-ink/50 space-y-0.5">
        <p className="font-medium text-ink/70">Note:</p>
        <p>• Please pay by the due date to avoid a late fee.</p>
        <p>• Keep this voucher safe and produce it at the office if required.</p>
        {school.bankName && <p>• Payable at any {school.bankName} branch nationwide.</p>}
      </div>
    </div>
  );
}

export function FeeVoucherDocument({
  school,
  voucherNumber,
  sessionLabel,
  studentName,
  rollNumber,
  className,
  sectionName,
  period,
  dueDate,
  lineItems,
}: {
  school: SchoolSettings;
  voucherNumber: number;
  sessionLabel: string;
  studentName: string;
  rollNumber: string;
  className: string;
  sectionName: string;
  period: string;
  dueDate: string;
  lineItems: LineItem[];
}) {
  const program = `${className} · ${sectionName}`;
  const sharedProps = {
    school,
    voucherNumber,
    rollNumber,
    studentName,
    program,
    batch: sessionLabel,
    period,
    dueDate,
    lineItems,
  };

  return (
    <div className="bg-white p-3 print:p-0">
      <div className="flex gap-2">
        <Copy label="Bank Copy" {...sharedProps} />
        <Copy label="School Copy" {...sharedProps} />
        <Copy label="Student Copy" {...sharedProps} />
      </div>
    </div>
  );
}
