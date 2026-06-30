export interface StickyColor {
  id: string;
  name: string;
  bgClass: string;
  hex: string;
  borderClass: string;
  textClass: string;
  badgeClass: string;
}

export const STICKY_COLORS: StickyColor[] = [
  {
    id: "yellow",
    name: "카나리아 옐로우",
    bgClass: "bg-yellow-100",
    hex: "#fef08a",
    borderClass: "border-yellow-200",
    textClass: "text-yellow-900",
    badgeClass: "bg-yellow-200 text-yellow-800",
  },
  {
    id: "pink",
    name: "파스텔 핑크",
    bgClass: "bg-pink-100",
    hex: "#fbcfe8",
    borderClass: "border-pink-200",
    textClass: "text-pink-900",
    badgeClass: "bg-pink-200 text-pink-800",
  },
  {
    id: "blue",
    name: "스카이 블루",
    bgClass: "bg-sky-100",
    hex: "#bae6fd",
    borderClass: "border-sky-200",
    textClass: "text-sky-900",
    badgeClass: "bg-sky-200 text-sky-800",
  },
  {
    id: "green",
    name: "민트 그린",
    bgClass: "bg-emerald-100",
    hex: "#bbf7d0",
    borderClass: "border-emerald-200",
    textClass: "text-emerald-900",
    badgeClass: "bg-emerald-200 text-emerald-800",
  },
];
