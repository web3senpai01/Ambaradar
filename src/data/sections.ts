export type SiteSection = {
  href: string;
  label: string;
  description: string;
};

/** Built pages only. Add a section here after its page exists. */
export const SITE_SECTIONS: SiteSection[] = [
  {
    href: "/",
    label: "Programs",
    description: "Browse the live AmbaRadar directory of ambassador and creator programs.",
  },
  {
    href: "/profile-audit",
    label: "X Profile Audit",
    description: "Score an X profile and bio from what hiring posts on X recommend.",
  },
];
