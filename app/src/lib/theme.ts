// Calm warm-neutral surfaces and charcoal text. Logo orange is kept for actions and small accents only.
export const colors = {
  // Action orange. White text on it is 5.2:1 and it reads 4.8:1 as text on the page, so it passes WCAG AA.
  brand: "#C2410C",
  brandDark: "#9A3412",
  brandSoft: "#FFF4ED",
  brandLine: "#F5D5C0",
  // The logo's own orange. Only for the logo, splash and decoration, never for text or buttons.
  logo: "#DF4D03",
  cream: "#FAFAF9",
  card: "#FFFFFF",
  ink: "#1C1917",
  muted: "#57534E",
  placeholder: "#7D746D",
  line: "#E7E5E4",
  dark: "#1C1917",
  success: "#166534",
  successSoft: "#DCFCE7",
  danger: "#B91C1C",
  dangerSoft: "#FEE2E2",
  info: "#075985",
  infoSoft: "#E0F2FE",
  warn: "#92400E",
  warnSoft: "#FEF3C7",
  violet: "#5B21B6",
  violetSoft: "#EDE9FE",
};

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

export const statusStyle: Record<string, { label: string; bg: string; fg: string }> = {
  new: { label: "New", bg: colors.warnSoft, fg: colors.warn },
  accepted: { label: "Accepted", bg: colors.infoSoft, fg: colors.info },
  preparing: { label: "Preparing", bg: colors.violetSoft, fg: colors.violet },
  served: { label: "Delivered", bg: colors.successSoft, fg: colors.success },
  cancelled: { label: "Cancelled", bg: colors.dangerSoft, fg: colors.danger },
};
