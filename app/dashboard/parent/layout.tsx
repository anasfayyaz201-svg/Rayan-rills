import { ChildSwitcherProvider } from "@/components/parent/ChildSwitcher";

export default function ParentLayout({ children }: { children: React.ReactNode }) {
  return <ChildSwitcherProvider>{children}</ChildSwitcherProvider>;
}
