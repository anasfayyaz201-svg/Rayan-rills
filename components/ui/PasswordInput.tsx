"use client";

import { useState, InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

export function PasswordInput({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);

  return (
    <div className={`flex items-center gap-2 border-b border-rule focus-within:border-brass transition-colors ${className ?? ""}`}>
      <input
        {...props}
        type={visible ? "text" : "password"}
        className="w-full bg-transparent text-ink outline-none py-2"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        tabIndex={-1}
        className="text-ink/35 hover:text-ink/60 shrink-0"
        aria-label={visible ? "Hide password" : "Show password"}
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}
