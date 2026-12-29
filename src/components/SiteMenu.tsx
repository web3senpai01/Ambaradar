"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SITE_SECTIONS } from "@/data/sections";

function focusable(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")].filter(
    (node) => !node.hasAttribute("disabled") && node.tabIndex !== -1,
  );
}

export function SiteMenu() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    const menuButton = buttonRef.current;
    document.body.style.overflow = "hidden";
    const drawer = drawerRef.current;
    const closeButton = drawer?.querySelector<HTMLElement>("[data-menu-close]");
    closeButton?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== "Tab" || !drawer) return;
      const items = focusable(drawer);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      menuButton?.focus();
    };
  }, [open]);

  const drawer = (
    <div className="site-menu-root" data-open={open} inert={!open}>
      <button
        type="button"
        className="site-menu-backdrop"
        aria-label="Close menu"
        tabIndex={-1}
        onClick={() => setOpen(false)}
      />
      <div
        ref={drawerRef}
        id="site-menu"
        className="site-menu-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="font-[family-name:var(--font-syne)] text-lg">
            Sections
          </h2>
          <button
            type="button"
            data-menu-close
            className="rounded-full border border-[#243038] px-3 py-1.5 text-sm text-[#e8eef2] hover:border-[#10E86B]/60"
            onClick={() => setOpen(false)}
          >
            Close
          </button>
        </div>
        <nav className="mt-5 space-y-2" aria-label="Site sections">
          {SITE_SECTIONS.map((section) => {
            const current = pathname === section.href;
            return (
              <Link
                key={section.href}
                href={section.href}
                aria-current={current ? "page" : undefined}
                className="site-menu-link"
                data-active={current}
                onClick={() => setOpen(false)}
              >
                <span className="block text-sm font-medium">{section.label}</span>
                <span className="mt-1 block text-xs leading-5 text-[#8b98a5]">{section.description}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="menu-button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={() => setOpen((value) => !value)}
      >
        <span />
        <span />
        <span />
      </button>
      {mounted ? createPortal(drawer, document.body) : null}
    </>
  );
}
