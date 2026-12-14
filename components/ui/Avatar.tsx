const AVATAR_COLORS = [
  "bg-[#dbeafe] text-[#1d4ed8]",
  "bg-[#dcfce7] text-[#15803d]",
  "bg-[#fef3c7] text-[#b45309]",
  "bg-[#fce7f3] text-[#be185d]",
  "bg-[#ede9fe] text-[#6d28d9]",
  "bg-[#cffafe] text-[#0e7490]",
];

export function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "md" }) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const color = AVATAR_COLORS[hash % AVATAR_COLORS.length];
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-bold ${color} ${
        size === "sm" ? "size-8 text-[13px]" : "size-10 text-[15px]"
      }`}
      aria-hidden
    >
      {name.slice(0, 1)}
    </span>
  );
}
